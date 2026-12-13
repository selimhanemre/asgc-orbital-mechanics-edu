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
  const h = x * vy - y * vx;
  const rdotv = x * vx + y * vy;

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

  const omega = e > 1e-6 ? Math.atan2(ey, ex) : Math.atan2(y, x);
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

export function launchInclinationDeg(latDeg, azDeg) {
  const cosI = clamp(Math.cos(latDeg * DEG2RAD) * Math.sin(azDeg * DEG2RAD), -1, 1);
  return Math.acos(cosI) * RAD2DEG;
}

export function launchSpinAssist(latDeg, azDeg) {
  return V_EQ_SPIN * Math.cos(latDeg * DEG2RAD) * Math.sin(azDeg * DEG2RAD);
}

export function computeAscNodeFromLaunch(latDeg, lonDeg, azDeg) {
  const phi = latDeg * DEG2RAD;
  const lam = lonDeg * DEG2RAD;
  const az = azDeg * DEG2RAD;

  const rx = Math.cos(phi) * Math.cos(lam);
  const ry = Math.cos(phi) * Math.sin(lam);
  const rz = Math.sin(phi);

  const ex = -Math.sin(lam);
  const ey = Math.cos(lam);
  const nx = -Math.sin(phi) * Math.cos(lam);
  const ny = -Math.sin(phi) * Math.sin(lam);
  const nz = Math.cos(phi);

  const ux = Math.cos(az) * nx + Math.sin(az) * ex;
  const uy = Math.cos(az) * ny + Math.sin(az) * ey;
  const uz = Math.cos(az) * nz;

  const hx = ry * uz - rz * uy;
  const hy = rz * ux - rx * uz;
  return Math.atan2(hx, -hy) * RAD2DEG;
}

export function launchPlaneErrorDeg(latDeg, lonDeg, azDeg, targetIncDeg, targetRaanDeg = 0) {
  const phi = latDeg * DEG2RAD;
  const lam = lonDeg * DEG2RAD;
  const az = azDeg * DEG2RAD;

  const rx = Math.cos(phi) * Math.cos(lam);
  const ry = Math.cos(phi) * Math.sin(lam);
  const rz = Math.sin(phi);

  const ex = -Math.sin(lam);
  const ey = Math.cos(lam);
  const ez = 0;

  const nx = -Math.sin(phi) * Math.cos(lam);
  const ny = -Math.sin(phi) * Math.sin(lam);
  const nz = Math.cos(phi);

  const ux = Math.cos(az) * nx + Math.sin(az) * ex;
  const uy = Math.cos(az) * ny + Math.sin(az) * ey;
  const uz = Math.cos(az) * nz + Math.sin(az) * ez;

  const hx = ry * uz - rz * uy;
  const hy = rz * ux - rx * uz;
  const hz = rx * uy - ry * ux;

  const ti = targetIncDeg * DEG2RAD;
  const tr = targetRaanDeg * DEG2RAD;
  const tx = Math.sin(ti) * Math.sin(tr);
  const ty = -Math.sin(ti) * Math.cos(tr);
  const tz = Math.cos(ti);

  const dot = clamp(hx * tx + hy * ty + hz * tz, -1, 1);
  return Math.acos(dot) * RAD2DEG;
}

export function planeAngleDiffDeg(inc1Deg, raan1Deg, inc2Deg, raan2Deg) {
  const i1 = inc1Deg * DEG2RAD;
  const r1 = raan1Deg * DEG2RAD;
  const i2 = inc2Deg * DEG2RAD;
  const r2 = raan2Deg * DEG2RAD;
  const n1 = [Math.sin(i1) * Math.sin(r1), -Math.sin(i1) * Math.cos(r1), Math.cos(i1)];
  const n2 = [Math.sin(i2) * Math.sin(r2), -Math.sin(i2) * Math.cos(r2), Math.cos(i2)];
  const dot = clamp(n1[0] * n2[0] + n1[1] * n2[1] + n1[2] * n2[2], -1, 1);
  return Math.acos(dot) * RAD2DEG;
}

export function j2NodalDriftDegPerDay(altKm, e, incDeg) {
  const a = R_EARTH + altKm;
  const n = Math.sqrt(MU_EARTH / (a * a * a));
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

export function molniyaNorthernDwellPct(hpKm, haKm, incDeg, minLatDeg = 45, argPerigeeDeg = 270) {
  const rp = R_EARTH + hpKm;
  const ra = R_EARTH + haKm;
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
 * Conceptual equatorial ascent model for Lesson 10 (target 400 km circular LEO).
 * Incorporates East/West spin direction, Sideways Tilt (0-100%), and Turn Start Altitude (10-200 km).
 */
export function computeEquatorialLaunchOutcome(direction, tiltPct, turnStartKm = 70) {
  const targetAltKm = 400;
  const targetR = R_EARTH + targetAltKm;
  const vCirc = circularSpeed(targetR);
  const dvCap = 9.0;

  const spinAssist = direction === 'east' ? V_EQ_SPIN : -V_EQ_SPIN;
  const eff = clamp(tiltPct / 100, 0, 1);

  // Drag penalty below 45 km; vertical gravity penalty above 130 km
  let turnLoss = 0;
  if (turnStartKm < 45) {
    turnLoss = ((45 - turnStartKm) / 35) * 0.95;
  } else if (turnStartKm > 130) {
    turnLoss = ((turnStartKm - 130) / 70) * 0.65;
  }

  const pitchPenalty = eff >= 0.75 ? (1 - eff) * 0.9 : (0.75 - eff) * 2.8 + 0.225;
  const extraLoss = turnLoss + pitchPenalty;
  const dvNeededForCirc = vCirc + LAUNCH_LOSS_DV + extraLoss - spinAssist;

  const horizFrac =
    eff >= 0.75
      ? 0.9982 + ((eff - 0.75) / 0.25) * 0.0018
      : 0.12 + (eff / 0.75) * 0.8782;

  const maxAvailableOrbitalSpeed = Math.min(vCirc, dvCap - LAUNCH_LOSS_DV - extraLoss + spinAssist);
  const achievedHorizSpeed = Math.max(0.4, maxAvailableOrbitalSpeed * horizFrac);

  const ratioSq = (achievedHorizSpeed / vCirc) ** 2;
  const oppR = targetR * (ratioSq / Math.max(0.05, 2 - ratioSq));
  const rp = Math.min(targetR, oppR);
  const ra = Math.max(targetR, oppR);
  const hp = rp - R_EARTH;
  const ha = ra - R_EARTH;
  const e = (ra - rp) / (ra + rp);
  const dvSpent = Math.min(dvCap + 1.1, dvNeededForCirc);

  const success =
    direction === 'east' &&
    tiltPct >= 75 &&
    turnStartKm >= 45 &&
    turnStartKm <= 130 &&
    hp >= 350 &&
    ha <= 450 &&
    e <= 0.03 &&
    dvSpent <= dvCap;

  let outcome = 'Stable Circular 400 km LEO';
  if (hp < 150) outcome = 'Suborbital Impact (Insufficient Horizontal Speed)';
  else if (dvSpent > dvCap) outcome = 'Out of Fuel Before Circularizing';
  else if (turnStartKm < 45) outcome = 'Excess Air Drag (Turn Started Too Low)';
  else if (!success) outcome = 'Incomplete Turn / High Gravity Loss';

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
    turnLoss,
    direction,
    targetR,
  };
}

/**
 * Compute surface-to-target mission Δv breakdown with continuous apogeeSharePct (0-100%).
 */
export function computeMissionBudget({
  siteLatDeg,
  azDeg = 90,
  parkingAltKm = 200,
  targetHpKm,
  targetHaKm,
  targetIncDeg,
  apogeeSharePct = 100, // 0 = fix all tilt in LEO, 100 = fix all tilt at apogee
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

  const totalDeltaInc = Math.abs(initialIncDeg - targetIncDeg);
  const apogeeFrac = clamp(apogeeSharePct / 100, 0, 1);
  const leoDeltaI = totalDeltaInc * (1 - apogeeFrac);
  const apogeeDeltaI = totalDeltaInc * apogeeFrac;

  const leoPlaneDv = planeChangeDeltaV(vPark, leoDeltaI);
  const burn1Dv = Math.abs(vTxPerigee - vPark);
  const burn2Dv = combinedBurnDeltaV(vTxApogee, vFinalApogee, apogeeDeltaI);
  const totalDv = launchDv + leoPlaneDv + burn1Dv + burn2Dv;

  return {
    initialIncDeg,
    deltaIncDeg: totalDeltaInc,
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

export function isGeoLockedOrbit(orbit, incDeg = 0) {
  return (
    Math.abs(orbit.hp - 35786) <= 450 &&
    Number.isFinite(orbit.ha) &&
    Math.abs(orbit.ha - 35786) <= 450 &&
    orbit.e <= 0.03 &&
    incDeg <= 2.5
  );
}

export function getSiderealDaySec() {
  return T_SIDEREAL;
}

export function getEarthOmega() {
  return OMEGA_EARTH;
}

export function wrapLongitudeDeg(lonDeg) {
  return ((((lonDeg + 180) % 360) + 360) % 360) - 180;
}

export function formatLatDeg(latDeg, decimals = 0) {
  return `${Math.abs(latDeg).toFixed(decimals)}°${latDeg >= 0 ? 'N' : 'S'}`;
}

export function signedAngleDiffDeg(aRad, bRad) {
  let diff = aRad - bRad;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  return diff * RAD2DEG;
}

export function orbitalToEci(xOrb, yOrb, incDeg, raanDeg) {
  const inc = incDeg * DEG2RAD;
  const raan = raanDeg * DEG2RAD;
  const cosO = Math.cos(raan);
  const sinO = Math.sin(raan);
  const cosI = Math.cos(inc);
  const sinI = Math.sin(inc);
  return [
    xOrb * cosO - yOrb * sinO * cosI,
    xOrb * sinO + yOrb * cosO * cosI,
    yOrb * sinI,
  ];
}

/**
 * Exact argument u (radians) in the orbital plane for placing the satellite directly over launchpad (latDeg, lonEciDeg).
 */
export function computeLaunchArgInPlane(latDeg, lonEciDeg, incDeg, raanDeg) {
  const phi = latDeg * DEG2RAD;
  const lam = lonEciDeg * DEG2RAD;
  const rx = Math.cos(phi) * Math.cos(lam);
  const ry = Math.cos(phi) * Math.sin(lam);
  const rz = Math.sin(phi);

  const inc = incDeg * DEG2RAD;
  const raan = raanDeg * DEG2RAD;
  const cosO = Math.cos(raan);
  const sinO = Math.sin(raan);
  const cosI = Math.cos(inc);
  const sinI = Math.sin(inc);

  const dotN = rx * cosO + ry * sinO;
  const dotM = rx * (-sinO * cosI) + ry * (cosO * cosI) + rz * sinI;
  return Math.atan2(dotM, dotN);
}

export function subsatelliteLatLon(posKm, incDeg, raanDeg, earthRotDeg) {
  const r = Math.hypot(posKm[0], posKm[1]) || 1;
  const pt = orbitalToEci(posKm[0] / r, posKm[1] / r, incDeg, raanDeg);
  const latDeg = Math.asin(clamp(pt[2], -1, 1)) * RAD2DEG;
  const lonDeg = wrapLongitudeDeg(Math.atan2(pt[1], pt[0]) * RAD2DEG - earthRotDeg);
  return { latDeg, lonDeg };
}

export function predictApogeeSubpoints(posKm, velKms, incDeg, raanDeg, earthRotDeg) {
  const orbit = orbitFromState2D(posKm, velKms);
  if (!Number.isFinite(orbit.a) || orbit.e >= 0.995 || orbit.a <= 0 || !Number.isFinite(orbit.period)) {
    return null;
  }
  const uApogee = orbit.omega + Math.PI;
  const M0 = meanAnomalyFromTrue(orbit.nu, orbit.e);
  let dM = orbit.h >= 0 ? Math.PI - M0 : M0 - Math.PI;
  while (dM < 0) dM += 2 * Math.PI;
  while (dM >= 2 * Math.PI) dM -= 2 * Math.PI;
  if (Math.abs(Math.abs(orbit.nu) - Math.PI) < 0.015) dM = 0;

  const dtToApogeeSec = (dM / (2 * Math.PI)) * orbit.period;
  const ptA = orbitalToEci(Math.cos(uApogee), Math.sin(uApogee), incDeg, raanDeg);
  const apogeeLatDeg = Math.asin(clamp(ptA[2], -1, 1)) * RAD2DEG;
  const lonEciA = Math.atan2(ptA[1], ptA[0]) * RAD2DEG;
  const lon1Deg = wrapLongitudeDeg(lonEciA - earthRotDeg - (dtToApogeeSec / T_SIDEREAL) * 360);
  const lon2Deg = wrapLongitudeDeg(
    lonEciA - earthRotDeg - ((dtToApogeeSec + orbit.period) / T_SIDEREAL) * 360
  );

  return {
    orbit,
    apogeeLatDeg,
    lon1Deg,
    lon2Deg,
    dtToApogeeSec,
  };
}

export function isGeoGulfAligned(lonDeg) {
  const w = wrapLongitudeDeg(lonDeg);
  return w >= -105 && w <= -75;
}

export function isMolniyaUsRussiaAligned(apogeeInfo) {
  if (!apogeeInfo || apogeeInfo.apogeeLatDeg < 35) return false;
  const inUs = (lon) => lon >= -145 && lon <= -55;
  const inRussia = (lon) => lon >= 35 && lon <= 150;
  return (
    (inUs(apogeeInfo.lon1Deg) && inRussia(apogeeInfo.lon2Deg)) ||
    (inRussia(apogeeInfo.lon1Deg) && inUs(apogeeInfo.lon2Deg))
  );
}
