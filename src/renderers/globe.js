import { CAPSTONE_BRIEFS, LAUNCH_SITES, R_EARTH } from '../constants.js';
import {
  DEG2RAD,
  RAD2DEG,
  clamp,
  combinedBurnDeltaV,
  launchInclinationDeg,
  launchPlaneErrorDeg,
  orbitFromState2D,
} from '../physics.js';
import {
  drawArrow,
  drawCanvasLabel,
  drawSatelliteMarker,
  drawStarfield,
} from './common.js';

// Simplified recognizable world landmass polygons [lon, lat] for pure 2D globe & ground track
const LAND_POLYGONS = [
  // North America
  [[-168, 65], [-140, 70], [-95, 72], [-78, 52], [-64, 46], [-80, 25], [-98, 20], [-105, 20], [-124, 40], [-135, 58]],
  // South America
  [[-80, 10], [-60, 10], [-36, -6], [-40, -22], [-56, -35], [-68, -54], [-74, -44], [-76, -12]],
  // Africa
  [[-16, 16], [-6, 36], [12, 37], [32, 31], [43, 12], [51, 12], [40, -10], [28, -33], [18, -34], [12, -16], [8, 4], [-10, 5]],
  // Eurasia
  [[-10, 36], [-8, 44], [2, 51], [10, 56], [28, 70], [75, 73], [135, 71], [170, 66], [142, 46], [122, 36], [108, 18], [98, 14], [78, 8], [66, 24], [48, 28], [34, 34], [24, 36], [12, 44]],
  // Australia
  [[114, -22], [130, -12], [142, -11], [153, -26], [148, -38], [135, -34], [116, -34]],
];

function projectOrtho(latDeg, lonDeg, altScale, centerLonDeg, tiltDeg, globeR, cx, cy) {
  const lat = latDeg * DEG2RAD;
  const dLon = (lonDeg - centerLonDeg) * DEG2RAD;
  const tilt = tiltDeg * DEG2RAD;

  const x0 = Math.cos(lat) * Math.sin(dLon);
  const y0 = Math.sin(lat);
  const z0 = Math.cos(lat) * Math.cos(dLon);

  const y1 = y0 * Math.cos(tilt) - z0 * Math.sin(tilt);
  const z1 = y0 * Math.sin(tilt) + z0 * Math.cos(tilt);

  return {
    x: cx + x0 * globeR * altScale,
    y: cy - y1 * globeR * altScale,
    z: z1,
  };
}

function projectEciOrtho(vec, centerLonDeg, tiltDeg, globeR, cx, cy) {
  const [vx, vy, vz] = vec;
  const rot = centerLonDeg * DEG2RAD;
  // Rotate around Z so centerLonDeg faces +X (view direction +Z after swapping axes)
  // Using ECI -> view frame: lon=0 faces camera when centerLon=0
  const x0 = -vx * Math.sin(rot) + vy * Math.cos(rot);
  const z0 = vx * Math.cos(rot) + vy * Math.sin(rot);
  const y0 = vz;

  const tilt = tiltDeg * DEG2RAD;
  const y1 = y0 * Math.cos(tilt) - z0 * Math.sin(tilt);
  const z1 = y0 * Math.sin(tilt) + z0 * Math.cos(tilt);

  return {
    x: cx + x0 * globeR,
    y: cy - y1 * globeR,
    z: z1,
  };
}

function orbitPointEci(nuRad, incDeg, raanDeg, altScale) {
  const inc = incDeg * DEG2RAD;
  const raan = raanDeg * DEG2RAD;
  const cosO = Math.cos(raan);
  const sinO = Math.sin(raan);
  const cosI = Math.cos(inc);
  const sinI = Math.sin(inc);
  const cosU = Math.cos(nuRad);
  const sinU = Math.sin(nuRad);

  return [
    altScale * (cosO * cosU - sinO * sinU * cosI),
    altScale * (sinO * cosU + cosO * sinU * cosI),
    altScale * (sinU * sinI),
  ];
}

export function renderGlobeView(ctx, w, h, sim, lesson) {
  drawStarfield(ctx, w, h);

  const splitX = w * 0.55;
  const globeCx = splitX * 0.5;
  const globeCy = h * 0.54;
  const globeR = Math.min(splitX * 0.36, h * 0.34);
  const tiltDeg = 20;

  const siteId = lesson.id === 12 ? 'kennedy' : sim.params.siteId || 'kennedy';
  const site = LAUNCH_SITES.find((s) => s.id === siteId) || LAUNCH_SITES[1];
  const earthRotDeg = (sim.earthAngle * RAD2DEG) % 360;
  const viewCenterLon = lesson.id === 11 ? site.lonDeg : -75;

  // 1. Orthographic Globe Sphere
  const ocean = ctx.createRadialGradient(
    globeCx - globeR * 0.3,
    globeCy - globeR * 0.3,
    globeR * 0.1,
    globeCx,
    globeCy,
    globeR
  );
  ocean.addColorStop(0, '#1d6fa5');
  ocean.addColorStop(0.7, '#0f4c81');
  ocean.addColorStop(1, '#082544');
  ctx.fillStyle = ocean;
  ctx.beginPath();
  ctx.arc(globeCx, globeCy, globeR, 0, Math.PI * 2);
  ctx.fill();

  // Graticule & Equator
  ctx.save();
  ctx.beginPath();
  ctx.arc(globeCx, globeCy, globeR, 0, Math.PI * 2);
  ctx.clip();

  for (const lat of [-60, -30, 0, 30, 60]) {
    ctx.strokeStyle = lat === 0 ? 'rgba(251, 191, 36, 0.45)' : 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = lat === 0 ? 1.4 : 0.9;
    ctx.beginPath();
    let started = false;
    for (let lon = -180; lon <= 180; lon += 6) {
      const p = projectOrtho(lat, lon, 1, viewCenterLon, tiltDeg, globeR, globeCx, globeCy);
      if (p.z >= 0) {
        if (!started) {
          ctx.moveTo(p.x, p.y);
          started = true;
        } else ctx.lineTo(p.x, p.y);
      } else {
        started = false;
      }
    }
    ctx.stroke();
  }

  // Continents on Globe
  ctx.fillStyle = 'rgba(74, 222, 128, 0.28)';
  ctx.strokeStyle = 'rgba(134, 239, 172, 0.5)';
  ctx.lineWidth = 1;
  for (const poly of LAND_POLYGONS) {
    let frontCount = 0;
    const pts = poly.map(([lon, lat]) => {
      const p = projectOrtho(lat, lon + (lesson.id === 11 ? 0 : earthRotDeg), 1, viewCenterLon, tiltDeg, globeR, globeCx, globeCy);
      if (p.z > -0.1) frontCount += 1;
      return p;
    });
    if (frontCount >= 2) {
      ctx.beginPath();
      pts.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();

  ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(globeCx, globeCy, globeR, 0, Math.PI * 2);
  ctx.stroke();

  // Compute active orbit inclination, RAAN, and visual altitude scale
  const activeAz = sim.params.azimuth ?? 90;
  const siteLonEci = lesson.id === 11 ? site.lonDeg : site.lonDeg + earthRotDeg;
  const predInc = launchInclinationDeg(site.latDeg, activeAz);
  const predRaan = computeAscNodeFromLaunch(site.latDeg, siteLonEci, activeAz);

  let orbitInc = predInc;
  let orbitRaan = predRaan;
  let orbitScale = 1.18;

  if (lesson.id === 12) {
    // Draw fixed green Target Plane (51.6 deg, RAAN 0)
    drawOrbitRing3D(ctx, 51.6, 0, 1.18, viewCenterLon, tiltDeg, globeR, globeCx, globeCy, '#22c55e', true);
  }
  if (lesson.id === 15 && sim.capstone.launched) {
    const capOrbit = orbitFromState2D(sim.capstone.sat.pos, sim.capstone.sat.vel);
    orbitInc = sim.capstone.incDeg;
    const avgR = Number.isFinite(capOrbit.a) ? capOrbit.a : R_EARTH + 400;
    orbitScale = clamp(1.12 + ((avgR - R_EARTH) / 36000) * 0.72, 1.12, 1.9);
  }

  // Draw active / preview orbital ring on globe
  drawOrbitRing3D(
    ctx,
    orbitInc,
    orbitRaan,
    orbitScale,
    viewCenterLon,
    tiltDeg,
    globeR,
    globeCx,
    globeCy,
    lesson.id === 12 && !sim.launchedOrbit ? '#fbbf24' : '#38bdf8',
    lesson.id !== 15 || !sim.capstone.launched ? false : false
  );

  // Moving satellite along the orbit ring
  const satPos3 = orbitPointEci(sim.theta, orbitInc, orbitRaan, orbitScale);
  const satScreen = projectEciOrtho(satPos3, viewCenterLon, tiltDeg, globeR, globeCx, globeCy);
  if (satScreen.z >= 0 || Math.hypot(satScreen.x - globeCx, satScreen.y - globeCy) > globeR) {
    drawSatelliteMarker(ctx, satScreen.x, satScreen.y);
  }

  // Launchpad pin & Compass Azimuth arrow on Globe
  const padLonScreen = lesson.id === 11 ? site.lonDeg : site.lonDeg + earthRotDeg;
  const padPt = projectOrtho(site.latDeg, padLonScreen, 1.01, viewCenterLon, tiltDeg, globeR, globeCx, globeCy);
  if (padPt.z >= -0.05) {
    ctx.save();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(padPt.x, padPt.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Azimuth arrow
    const azRad = activeAz * DEG2RAD;
    const tipLat = clamp(site.latDeg + Math.cos(azRad) * 18, -85, 85);
    const tipLon = padLonScreen + (Math.sin(azRad) * 18) / Math.max(0.25, Math.cos(site.latDeg * DEG2RAD));
    const tipPt = projectOrtho(tipLat, tipLon, 1.03, viewCenterLon, tiltDeg, globeR, globeCx, globeCy);
    drawArrow(ctx, padPt.x, padPt.y, tipPt.x, tipPt.y, '#fb923c', 2.2);
    drawCanvasLabel(ctx, site.shortName, padPt.x + 8, padPt.y - 6, '#fde68a');
  }

  // Launch window indicator for Lesson 12
  if (lesson.id === 12) {
    const err = launchPlaneErrorDeg(site.latDeg, siteLonEci, activeAz, 51.6, 0);
    drawCanvasLabel(
      ctx,
      err <= 2 ? 'LAUNCH WINDOW OPEN ✓' : `Align Pad to Green Plane (Δθ = ${err.toFixed(1)}°)`,
      globeCx,
      h - 24,
      err <= 2 ? '#86efac' : '#fde68a',
      'center'
    );
  }

  // 2. Right Panel: Synchronized 2D Mercator Ground Track
  const mapX = splitX + 12;
  const mapW = Math.max(180, w - mapX - 18);
  const mapH = lesson.id === 15 ? Math.min(185, h * 0.38) : Math.min(240, h * 0.52);
  const mapY = lesson.id === 15 ? 86 : Math.max(82, (h - mapH) * 0.54);

  drawMercatorMap(ctx, mapX, mapY, mapW, mapH, orbitInc, site, lesson.id === 11 ? 0 : earthRotDeg, orbitRaan, activeAz, sim.theta);

  // 3. Lesson 15 Capstone Verification Card below Mercator map
  if (lesson.id === 15) {
    drawCapstoneCard(ctx, mapX, mapY + mapH + 12, mapW, sim);
  }

  return '2D Globe + Ground Track';
}

function computeAscNodeFromLaunch(latDeg, lonDeg, azDeg) {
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
  // Ascending node n = k x h = [-hy, hx, 0]
  return Math.atan2(hx, -hy) * RAD2DEG;
}

function drawOrbitRing3D(ctx, incDeg, raanDeg, altScale, centerLon, tiltDeg, globeR, cx, cy, color, dashed) {
  ctx.save();
  for (let pass = 0; pass < 2; pass += 1) {
    // pass 0 = behind globe (faint dashed), pass 1 = front/outside globe (solid)
    ctx.strokeStyle = pass === 0 ? 'rgba(148, 163, 184, 0.25)' : color;
    ctx.lineWidth = pass === 0 ? 1.4 : 2.3;
    ctx.setLineDash(pass === 0 || dashed ? [5, 4] : []);
    ctx.beginPath();
    let drawing = false;
    for (let k = 0; k <= 120; k += 1) {
      const nu = (k / 120) * 2 * Math.PI;
      const pt3 = orbitPointEci(nu, incDeg, raanDeg, altScale);
      const p = projectEciOrtho(pt3, centerLon, tiltDeg, globeR, cx, cy);
      const behind = p.z < 0 && Math.hypot(p.x - cx, p.y - cy) < globeR;
      const match = pass === 0 ? behind : !behind;
      if (match) {
        if (!drawing) {
          ctx.moveTo(p.x, p.y);
          drawing = true;
        } else ctx.lineTo(p.x, p.y);
      } else {
        drawing = false;
      }
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawMercatorMap(ctx, x, y, w, h, incDeg, site, earthRotDeg, raanDeg, azDeg, satTheta) {
  ctx.save();
  ctx.fillStyle = '#0a162b';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);

  const toXY = (lon, lat) => {
    const lonWrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
    return [x + ((lonWrapped + 180) / 360) * w, y + ((90 - lat) / 180) * h];
  };

  // Equator line
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.32)';
  ctx.beginPath();
  ctx.moveTo(x, y + h / 2);
  ctx.lineTo(x + w, y + h / 2);
  ctx.stroke();

  // Land polygons
  ctx.fillStyle = 'rgba(74, 222, 128, 0.22)';
  for (const poly of LAND_POLYGONS) {
    ctx.beginPath();
    poly.forEach(([lon, lat], idx) => {
      const [px, py] = toXY(lon, lat);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
  }

  // Ground track over 1.5 orbits
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  let prevPx = null;
  for (let k = 0; k <= 180; k += 1) {
    const u = (k / 180) * 3 * Math.PI;
    const pt = orbitPointEci(u, incDeg, raanDeg, 1);
    const lat = Math.asin(clamp(pt[2], -1, 1)) * RAD2DEG;
    const lonEci = Math.atan2(pt[1], pt[0]) * RAD2DEG;
    // Account for Earth rotation during ~95 min orbit (~24 deg/orbit)
    const lon = lonEci - earthRotDeg - (u / (2 * Math.PI)) * 24;
    const [px, py] = toXY(lon, lat);
    if (prevPx !== null && Math.abs(px - prevPx) < w * 0.45) {
      ctx.lineTo(px, py);
    } else {
      ctx.moveTo(px, py);
    }
    prevPx = px;
  }
  ctx.stroke();

  // Site marker on Mercator map
  const [sx, sy] = toXY(site.lonDeg, site.latDeg);
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(sx, sy, 4, 0, Math.PI * 2);
  ctx.fill();

  // Live satellite dot on ground track
  const sPt = orbitPointEci(satTheta, incDeg, raanDeg, 1);
  const sLat = Math.asin(clamp(sPt[2], -1, 1)) * RAD2DEG;
  const sLon = Math.atan2(sPt[1], sPt[0]) * RAD2DEG - earthRotDeg - (satTheta / (2 * Math.PI)) * 24;
  const [msx, msy] = toXY(sLon, sLat);
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(msx, msy, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawCanvasLabel(ctx, `Ground Track (i = ${incDeg.toFixed(1)}°, β = ${azDeg.toFixed(0)}°)`, x + 8, y - 6, '#cbd5e1');
}

function drawCapstoneCard(ctx, x, y, w, sim) {
  const brief = CAPSTONE_BRIEFS.find((b) => b.id === sim.params.briefId) || CAPSTONE_BRIEFS[0];
  const cap = sim.capstone;
  ctx.save();
  ctx.fillStyle = 'rgba(13, 19, 36, 0.9)';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
  ctx.fillRect(x, y, w, 108);
  ctx.strokeRect(x, y, w, 108);
  ctx.restore();

  drawCanvasLabel(ctx, `CAPSTONE CHECKLIST: ${brief.shortTitle}`, x + 10, y + 18, '#38bdf8');
  if (!cap.launched) {
    drawCanvasLabel(ctx, '1. Choose Site, Azimuth & Parking Alt', x + 10, y + 42, '#cbd5e1');
    drawCanvasLabel(ctx, '2. Click Launch Rocket to enter orbit', x + 10, y + 62, '#cbd5e1');
    drawCanvasLabel(ctx, '3. Execute transfer & plane burns', x + 10, y + 82, '#cbd5e1');
    return;
  }

  const orbit = orbitFromState2D(cap.sat.pos, cap.sat.vel);
  const altOk =
    brief.mode === 'elliptical'
      ? orbit.hp >= brief.targetHpMin && Number.isFinite(orbit.ha) && orbit.ha >= brief.targetHaMin
      : orbit.hp >= brief.targetAltMin && orbit.hp <= brief.targetAltMax && Number.isFinite(orbit.ha) && orbit.ha >= brief.targetAltMin && orbit.ha <= brief.targetAltMax;
  const eccOk = brief.mode === 'elliptical' ? orbit.e >= brief.minEcc && orbit.e < 1 : orbit.e <= brief.maxEcc;
  const incOk = cap.incDeg >= brief.targetIncMin && cap.incDeg <= brief.targetIncMax;
  const dvOk = cap.totalDv <= brief.maxTotalDv;

  const items = [
    [`Apses (${Math.round(orbit.hp)}×${Number.isFinite(orbit.ha) ? Math.round(orbit.ha) : '∞'} km)`, altOk],
    [`Eccentricity (e = ${orbit.e.toFixed(2)})`, eccOk],
    [`Inclination (i = ${cap.incDeg.toFixed(1)}°)`, incOk],
    [`Total Δv (${cap.totalDv.toFixed(2)} / ${brief.maxTotalDv.toFixed(2)})`, dvOk],
  ];
  items.forEach(([txt, ok], idx) => {
    drawCanvasLabel(ctx, `${ok ? '✓' : '○'} ${txt}`, x + 10, y + 36 + idx * 16, ok ? '#86efac' : '#fde68a');
  });

  const dvSpeed = sim.params.plannedDv || 0;
  const dInc = sim.params.deltaInc || 0;
  if (Math.abs(dvSpeed) > 0.005 || Math.abs(dInc) > 0.05) {
    const vOld = Math.hypot(cap.sat.vel[0], cap.sat.vel[1]);
    const vNew = Math.max(0.1, vOld + dvSpeed);
    const scale = vNew / Math.max(0.001, vOld);
    const gOrbit = orbitFromState2D(cap.sat.pos, [cap.sat.vel[0] * scale, cap.sat.vel[1] * scale]);
    const burnCost = combinedBurnDeltaV(vOld, vNew, dInc);
    const newInc = clamp(cap.incDeg + dInc, 0, 180);
    drawCanvasLabel(
      ctx,
      `Next Burn → ${Math.round(gOrbit.hp)}×${Number.isFinite(gOrbit.ha) ? Math.round(gOrbit.ha) : '∞'} km, i=${newInc.toFixed(1)}°, Burn=${burnCost.toFixed(2)} km/s`,
      x + 10,
      y + 101,
      '#fbbf24'
    );
  }
}
