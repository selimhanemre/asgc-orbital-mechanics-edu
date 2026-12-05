import {
  G0_M_S2,
  H_ATMOS,
  J2_EARTH,
  LAUNCH_LOSS_DV,
  MU_EARTH,
  OMEGA_EARTH,
  R_EARTH,
  R_EARTH_EQ,
  SPEED_OF_LIGHT_KM_S,
  T_SIDEREAL,
  V_EQ_SPIN,
} from './constants.js';

export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function circularSpeed(rKm) {
  return Math.sqrt(MU_EARTH / Math.max(rKm, 1));
}

export function escapeSpeed(rKm) {
  return Math.sqrt((2 * MU_EARTH) / Math.max(rKm, 1));
}

export function orbitalPeriod(aKm) {
  if (!Number.isFinite(aKm) || aKm <= 0) return Infinity;
  return 2 * Math.PI * Math.sqrt((aKm * aKm * aKm) / MU_EARTH);
}

export function visViva(rKm, aKm) {
  if (!Number.isFinite(aKm)) return escapeSpeed(rKm);
  const term = 2 / rKm - 1 / aKm;
  return term > 0 ? Math.sqrt(MU_EARTH * term) : 0;
}

export function gravityAccelMps2(rKm) {
  return (MU_EARTH / (rKm * rKm)) * 1000;
}

export function gravityFractionSurface(rKm) {
  return gravityAccelMps2(rKm) / G0_M_S2;
}

export function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return 'Escape';
  const totalMins = Math.round(seconds / 60);
  if (totalMins < 120) {
    const mins = seconds / 60;
    return `${mins.toFixed(1)} min`;
  }
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.round((seconds % 3600) / 60);
  if (mins === 60) return `${hrs + 1} h 00 m`;
  return `${hrs} h ${String(mins).padStart(2, '0')} m`;
}

/**
 * Compute 2D orbital elements from position [x, y] (km) and velocity [vx, vy] (km/s).
 */
export function orbitFromState2D(pos, vel) {
  const [x, y] = pos;
  const [vx, vy] = vel;
  const r = Math.hypot(x, y);
  const vSq = vx * vx + vy * vy;
  const v = Math.sqrt(vSq);
  const h = x * vy - y * vx; // z-component of specific angular momentum
  const rdotv = x * vx + y * vy;

  // Eccentricity vector: e = ((v^2 - mu/r)*r - (r.v)*v) / mu
  const ex = ((vSq - MU_EARTH / r) * x - rdotv * vx) / MU_EARTH;
  const ey = ((vSq - MU_EARTH / r) * y - rdotv * vy) / MU_EARTH;
  const e = Math.hypot(ex, ey);
  const energy = vSq / 2 - MU_EARTH / r;

  let a = Infinity;
  let rp = r;
  let ra = Infinity;
  let period = Infinity;
  let stateType = 'Escape (Hyperbolic)';

  const p = (h * h) / MU_EARTH;

  if (energy < -1e-6 && e < 0.9999) {
    a = -MU_EARTH / (2 * energy);
    rp = a * (1 - e);
    ra = a * (1 + e);
    period = orbitalPeriod(a);
    stateType = e < 0.02 ? 'Circular Orbit' : 'Elliptical Orbit';
  } else {
    rp = p / (1 + e);
    ra = Infinity;
  }

  const hp = rp - R_EARTH;
  const ha = Number.isFinite(ra) ? ra - R_EARTH : Infinity;
  if (hp <= 0) {
    stateType = 'Suborbital (Impact)';
  } else if (hp < H_ATMOS && energy < 0) {
    stateType = 'Atmospheric Re-entry';
  }

  // Argument of perigee in orbital plane
  const omega = e > 1e-6 ? Math.atan2(ey, ex) : Math.atan2(y, x);
  // True anomaly nu
  const theta = Math.atan2(y, x);
  let nu = theta - omega;
  while (nu > Math.PI) nu -= 2 * Math.PI;
  while (nu < -Math.PI) nu += 2 * Math.PI;

  return {
    r,
    v,
    h,
    a,
    e,
    p,
    rp,
    ra,
    hp,
    ha,
    omega,
    nu,
    period,
    energy,
    stateType,
    ex,
    ey,
  };
}

/**
 * Solve Kepler's equation M = E - e sin(E) using Newton-Raphson.
 */
export function solveEccentricAnomaly(M, e) {
  const mNorm = ((M % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  let E = e < 0.8 ? mNorm : Math.PI;
  for (let i = 0; i < 12; i += 1) {
    const f = E - e * Math.sin(E) - mNorm;
    const fp = 1 - e * Math.cos(E);
    const delta = f / fp;
    E -= delta;
    if (Math.abs(delta) < 1e-10) break;
  }
  return E;
}

export function trueAnomalyFromMean(M, e) {
  const E = solveEccentricAnomaly(M, e);
  const sinNu = (Math.sqrt(1 - e * e) * Math.sin(E)) / (1 - e * Math.cos(E));
  const cosNu = (Math.cos(E) - e) / (1 - e * Math.cos(E));
  return Math.atan2(sinNu, cosNu);
}

export function meanAnomalyFromTrue(nu, e) {
  if (e >= 1) return nu;
  const E = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(nu / 2), Math.sqrt(1 + e) * Math.cos(nu / 2));
  return E - e * Math.sin(E);
}

/**
 * Given orbital elements (a, e, omega) and true anomaly nu, return [x, y] (km) and [vx, vy] (km/s).
 */
export function stateFromElements2D(a, e, omega, nu, prograde = true) {
  const p = a * (1 - e * e);
  const r = p / (1 + e * Math.cos(nu));
  const dir = prograde ? 1 : -1;
  const xOrb = r * Math.cos(nu);
  const yOrb = r * Math.sin(nu);

  const factor = Math.sqrt(MU_EARTH / p);
  const vxOrb = -factor * Math.sin(nu);
  const vyOrb = dir * factor * (e + Math.cos(nu));

  const cosW = Math.cos(omega);
  const sinW = Math.sin(omega);

  return {
    pos: [xOrb * cosW - yOrb * sinW, xOrb * sinW + yOrb * cosW],
    vel: [vxOrb * cosW - vyOrb * sinW, vxOrb * sinW + vyOrb * cosW],
    r,
    v: Math.hypot(vxOrb, vyOrb),
  };
}

/**
 * Sample points along a 2D conic section (for rendering ellipses & ghost orbits).
 */
export function sampleOrbitPoints2D(orbit, segments = 180) {
  const pts = [];
  if (orbit.e < 0.995 && Number.isFinite(orbit.a) && orbit.a > 0) {
    for (let i = 0; i <= segments; i += 1) {
      const nu = (i / segments) * 2 * Math.PI;
      const r = orbit.p / (1 + orbit.e * Math.cos(nu));
      const ang = orbit.omega + nu;
      pts.push([r * Math.cos(ang), r * Math.sin(ang)]);
    }
    return { pts, closed: true };
  }
  // Hyperbolic / Parabolic escape branch within visible limit
  const maxNu = Math.acos(clamp(-1 / Math.max(orbit.e, 1.0001), -1, 1)) * 0.92;
  for (let i = 0; i <= segments; i += 1) {
    const nu = -maxNu + (i / segments) * (2 * maxNu);
    const denom = 1 + orbit.e * Math.cos(nu);
    if (denom <= 0.02) continue;
    const r = orbit.p / denom;
    if (r > 120000) continue;
    const ang = orbit.omega + nu;
    pts.push([r * Math.cos(ang), r * Math.sin(ang)]);
  }
  return { pts, closed: false };
}

/**
 * Symplectic Velocity-Verlet step for Newton's Cannonball (L1) so energy stays accurate.
 */
export function stepGravity2D(pos, vel, dtSeconds, subSteps = 8) {
  const h = dtSeconds / subSteps;
  let [x, y] = pos;
  let [vx, vy] = vel;

  for (let i = 0; i < subSteps; i += 1) {
    const r2 = x * x + y * y;
    const r = Math.sqrt(r2);
    if (r <= R_EARTH) {
      return { pos: [x, y], vel: [vx, vy], impacted: true };
    }
    const accelFactor = -MU_EARTH / (r2 * r);
    const ax1 = accelFactor * x;
    const ay1 = accelFactor * y;

    const nx = x + vx * h + 0.5 * ax1 * h * h;
    const ny = y + vy * h + 0.5 * ay1 * h * h;

    const nr2 = nx * nx + ny * ny;
    const nr = Math.sqrt(nr2);
    if (nr <= R_EARTH) {
      const scale = R_EARTH / nr;
      return { pos: [nx * scale, ny * scale], vel: [vx, vy], impacted: true };
    }
    const nAccelFactor = -MU_EARTH / (nr2 * nr);
    const ax2 = nAccelFactor * nx;
    const ay2 = nAccelFactor * ny;

    vx += 0.5 * (ax1 + ax2) * h;
    vy += 0.5 * (ay1 + ay2) * h;
    x = nx;
    y = ny;
  }
  return { pos: [x, y], vel: [vx, vy], impacted: false };
}

export function hohmannDeltaV(r1Km, r2Km) {
  const aTx = (r1Km + r2Km) / 2;
  const v1 = circularSpeed(r1Km);
  const vTx1 = visViva(r1Km, aTx);
  const v2 = circularSpeed(r2Km);
  const vTx2 = visViva(r2Km, aTx);
  const dv1 = vTx1 - v1;
  const dv2 = v2 - vTx2;
  return {
    dv1,
    dv2,
    totalDv: Math.abs(dv1) + Math.abs(dv2),
    transferTimeSec: Math.PI * Math.sqrt((aTx * aTx * aTx) / MU_EARTH),
  };
}

export function planeChangeDeltaV(speedKms, deltaIncDeg) {
  return 2 * speedKms * Math.sin((Math.abs(deltaIncDeg) * DEG2RAD) / 2);
}

export function combinedBurnDeltaV(v1Kms, v2Kms, deltaIncDeg) {
  const rad = Math.abs(deltaIncDeg) * DEG2RAD;
  return Math.sqrt(Math.max(0, v1Kms * v1Kms + v2Kms * v2Kms - 2 * v1Kms * v2Kms * Math.cos(rad)));
}

/**
 * Spherical launch geometry: cos(i) = cos(lat) * sin(azimuth)
 */
export function launchInclinationDeg(latDeg, azDeg) {
  const cosI = clamp(Math.cos(latDeg * DEG2RAD) * Math.sin(azDeg * DEG2RAD), -1, 1);
  return Math.acos(cosI) * RAD2DEG;
}

export function launchSpinAssist(latDeg, azDeg) {
  return V_EQ_SPIN * Math.cos(latDeg * DEG2RAD) * Math.sin(azDeg * DEG2RAD);
}

/**
 * Compute orbital unit normal vector from ECI launch site position (lat, lon) and azimuth (deg CW from North).
 * Then measure exact 3D angular separation against a target orbital plane (targetIncDeg, targetRaanDeg).
 */
export function launchPlaneErrorDeg(latDeg, lonDeg, azDeg, targetIncDeg, targetRaanDeg = 0) {
  const phi = latDeg * DEG2RAD;
  const lam = lonDeg * DEG2RAD;
  const az = azDeg * DEG2RAD;

  // Radial unit vector rHat at launch site
  const rx = Math.cos(phi) * Math.cos(lam);
  const ry = Math.cos(phi) * Math.sin(lam);
  const rz = Math.sin(phi);

  // Local East and North unit vectors
  const ex = -Math.sin(lam);
  const ey = Math.cos(lam);
  const ez = 0;

  const nx = -Math.sin(phi) * Math.cos(lam);
  const ny = -Math.sin(phi) * Math.sin(lam);
  const nz = Math.cos(phi);

  // Tangent launch direction u = cos(az)*N + sin(az)*E
  const ux = Math.cos(az) * nx + Math.sin(az) * ex;
  const uy = Math.cos(az) * ny + Math.sin(az) * ey;
  const uz = Math.cos(az) * nz + Math.sin(az) * ez;

  // Orbital angular momentum normal hHat = rHat x u
  const hx = ry * uz - rz * uy;
  const hy = rz * ux - rx * uz;
  const hz = rx * uy - ry * ux;

  // Target orbital plane normal nTarget = [sin(i)*sin(raan), -sin(i)*cos(raan), cos(i)]
  const ti = targetIncDeg * DEG2RAD;
  const tr = targetRaanDeg * DEG2RAD;
  const tx = Math.sin(ti) * Math.sin(tr);
  const ty = -Math.sin(ti) * Math.cos(tr);
  const tz = Math.cos(ti);

  const dot = clamp(hx * tx + hy * ty + hz * tz, -1, 1);
  return Math.acos(dot) * RAD2DEG;
}

/**
 * Sun-synchronous nodal precession rate (deg/day). Target is +0.9856 deg/day.
 */
export function j2NodalDriftDegPerDay(altKm, e, incDeg) {
  const a = R_EARTH + altKm;
  const n = Math.sqrt(MU_EARTH / (a * a * a)); // rad/s
  const p = a * (1 - e * e);
  const ratio = R_EARTH_EQ / p;
  const omegaDotRadS = -1.5 * n * J2_EARTH * ratio * ratio * Math.cos(incDeg * DEG2RAD);
  return omegaDotRadS * RAD2DEG * 86400;
}

export function ssoInclinationDeg(altKm, e = 0) {
  const targetRateRadS = (0.985647 * DEG2RAD) / 86400;
  const a = R_EARTH + altKm;
  const n = Math.sqrt(MU_EARTH / (a * a * a));
  const p = a * (1 - e * e);
  const ratio = R_EARTH_EQ / p;
  const cosI = clamp(-targetRateRadS / (1.5 * n * J2_EARTH * ratio * ratio), -1, 1);
  return Math.acos(cosI) * RAD2DEG;
}

/**
 * Compute % of orbital period spent at latitude >= minLatDeg for given apses & inclination.
 * Assumes apogee is over the Northern Hemisphere (argPerigee = 270 deg => perigee at South, apogee at +i).
 */
export function molniyaNorthernDwellPct(hpKm, haKm, incDeg, minLatDeg = 45, argPerigeeDeg = 270) {
  const rp = R_EARTH + hpKm;
  const ra = R_EARTH + haKm;
  const a = (rp + ra) / 2;
  const e = (ra - rp) / (ra + rp);
  const incRad = incDeg * DEG2RAD;
  const wRad = argPerigeeDeg * DEG2RAD;

  const samples = 720;
  let northernCount = 0;
  for (let k = 0; k < samples; k += 1) {
    const M = ((k + 0.5) / samples) * 2 * Math.PI;
    const nu = trueAnomalyFromMean(M, e);
    const latRad = Math.asin(clamp(Math.sin(incRad) * Math.sin(wRad + nu), -1, 1));
    if (latRad * RAD2DEG >= minLatDeg) {
      northernCount += 1;
    }
  }
  return (northernCount / samples) * 100;
}

/**
 * Coverage footprint & signal latency metrics for a given altitude (km).
 */
export function coverageFootprint(altKm, minElevDeg = 5) {
  const r = R_EARTH + altKm;
  const rho = Math.asin(clamp((R_EARTH * Math.cos(minElevDeg * DEG2RAD)) / r, 0, 1));
  const centralHalfAngleRad = Math.PI / 2 - minElevDeg * DEG2RAD - rho;
  const centralHalfAngleDeg = Math.max(0, centralHalfAngleRad * RAD2DEG);
  const earthSurfaceFrac = (1 - Math.cos(Math.max(0, centralHalfAngleRad))) / 2;
  const roundTripLatencyMs = ((2 * altKm) / SPEED_OF_LIGHT_KM_S) * 1000;
  return {
    centralHalfAngleDeg,
    earthCoveragePct: earthSurfaceFrac * 100,
    roundTripLatencyMs,
  };
}

/**
 * Conceptual equatorial ascent model for Lesson 10 (target 400 km circular orbit).
 */
export function computeEquatorialLaunchOutcome(direction, pitchPct) {
  const targetAltKm = 400;
  const targetR = R_EARTH + targetAltKm;
  const vCirc = circularSpeed(targetAltKm + R_EARTH);

  if (direction === 'vertical') {
    const peakAlt = 450 + pitchPct * 4;
    return {
      success: false,
      outcome: 'Suborbital (Falls straight back)',
      hp: -R_EARTH,
      ha: peakAlt,
      e: 1.0,
      spinAssist: 0,
      horizSpeed: 0.15,
      dvSpent: 4.8,
      dvCap: 9.0,
      trajectoryType: 'vertical',
    };
  }

  const spinAssist = direction === 'east' ? V_EQ_SPIN : -V_EQ_SPIN;
  const dvCap = 9.0;
  const eff = clamp(pitchPct / 100, 0, 1);
  // Efficient gravity turn (>= 75%) minimizes gravity loss and achieves circular horizontal speed
  const extraLoss = eff >= 0.75 ? (1 - eff) * 1.1 : (0.75 - eff) * 2.8 + 0.275;
  const dvNeededForCirc = vCirc + LAUNCH_LOSS_DV + extraLoss - spinAssist;

  // Horizontal speed fraction ramps up across pitchPct; >= 75% enters >= 99.65% of circular speed if fuel allows
  const horizFrac =
    eff >= 0.75
      ? 0.9965 + ((eff - 0.75) / 0.25) * 0.0035
      : 0.22 + (eff / 0.75) * 0.7765;
  const maxAvailableOrbitalSpeed = Math.min(vCirc, dvCap - LAUNCH_LOSS_DV - extraLoss + spinAssist);
  const achievedHorizSpeed = Math.max(0.5, maxAvailableOrbitalSpeed * horizFrac);

  // Orbit at apogee/insertion radius 400 km
  const ratioSq = (achievedHorizSpeed / vCirc) ** 2;
  if (ratioSq >= 1.98) {
    return {
      success: false,
      outcome: 'Escape',
      hp: targetAltKm,
      ha: Infinity,
      e: 1.0,
      spinAssist,
      horizSpeed: achievedHorizSpeed,
      dvSpent: dvNeededForCirc,
      dvCap,
      trajectoryType: 'escape',
    };
  }

  const oppR = targetR * (ratioSq / Math.max(0.05, 2 - ratioSq));
  const rp = Math.min(targetR, oppR);
  const ra = Math.max(targetR, oppR);
  const hp = rp - R_EARTH;
  const ha = ra - R_EARTH;
  const e = (ra - rp) / (ra + rp);
  const dvSpent = Math.min(dvCap + 0.8, dvNeededForCirc);

  const success =
    direction === 'east' &&
    pitchPct >= 75 &&
    hp >= 350 &&
    ha <= 460 &&
    e <= 0.03 &&
    dvSpent <= dvCap;

  let outcome = 'Stable Circular Orbit';
  if (hp < 150) outcome = 'Suborbital Impact (Insufficient Horizontal Speed)';
  else if (dvSpent > dvCap) outcome = 'Out of Fuel Before Circularizing';
  else if (!success) outcome = 'Eccentric / Incomplete Turn';

  return {
    success,
    outcome,
    hp,
    ha,
    e,
    spinAssist,
    horizSpeed: achievedHorizSpeed,
    dvSpent,
    dvCap,
    trajectoryType: direction,
    targetR,
  };
}

/**
 * Compute surface-to-target mission Δv breakdown for Lesson 14 & Lesson 15.
 */
export function computeMissionBudget({
  siteLatDeg,
  azDeg,
  parkingAltKm = 200,
  targetHpKm,
  targetHaKm,
  targetIncDeg,
  planeChangeStrategy = 'apogee', // 'leo' | 'apogee'
}) {
  const rPark = R_EARTH + parkingAltKm;
  const vPark = circularSpeed(rPark);
  const initialIncDeg = launchInclinationDeg(siteLatDeg, azDeg);
  const spinAssist = launchSpinAssist(siteLatDeg, azDeg);
  const launchDv = vPark + LAUNCH_LOSS_DV - spinAssist;

  const rpTarget = R_EARTH + targetHpKm;
  const raTarget = R_EARTH + targetHaKm;
  const aTx = (rPark + raTarget) / 2;
  const vTxPerigee = visViva(rPark, aTx);
  const vTxApogee = visViva(raTarget, aTx);

  const aFinal = (rpTarget + raTarget) / 2;
  const vFinalApogee = visViva(raTarget, aFinal);

  const deltaIncDeg = Math.abs(initialIncDeg - targetIncDeg);

  let leoPlaneDv = 0;
  let burn1Dv = Math.abs(vTxPerigee - vPark);
  let burn2Dv = 0;

  if (planeChangeStrategy === 'leo') {
    leoPlaneDv = planeChangeDeltaV(vPark, deltaIncDeg);
    burn2Dv = Math.abs(vFinalApogee - vTxApogee);
  } else {
    burn2Dv = combinedBurnDeltaV(vTxApogee, vFinalApogee, deltaIncDeg);
  }

  const totalDv = launchDv + leoPlaneDv + burn1Dv + burn2Dv;

  return {
    initialIncDeg,
    deltaIncDeg,
    spinAssist,
    launchDv,
    leoPlaneDv,
    burn1Dv,
    burn2Dv,
    transferAndPlaneDv: leoPlaneDv + burn1Dv + burn2Dv,
    totalDv,
    finalIncDeg: targetIncDeg,
    finalHpKm: targetHpKm,
    finalHaKm: targetHaKm,
    finalEcc: (raTarget - rpTarget) / (raTarget + rpTarget),
  };
}

export function classifyOrbitRegime(altKm) {
  if (altKm < 2000) return 'LEO (Low Earth Orbit)';
  if (altKm < 35000) return 'MEO (Medium Earth Orbit)';
  if (altKm <= 36500) return 'GEO (Geostationary Belt)';
  return 'HEO / Super-GEO';
}

export function classifyInclination(incDeg) {
  if (incDeg <= 3) return 'Equatorial';
  if (incDeg < 87) return 'Prograde Inclined';
  if (incDeg <= 93) return 'Polar';
  return 'Retrograde';
}

export function getSiderealDaySec() {
  return T_SIDEREAL;
}

export function getEarthOmega() {
  return OMEGA_EARTH;
}
