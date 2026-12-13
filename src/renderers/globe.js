import { evaluateMissionChecks } from '../challenges.js';
import { LAUNCH_SITES, MISSION_BRIEFS, R_EARTH, T_SIDEREAL } from '../constants.js';
import {
  DEG2RAD,
  RAD2DEG,
  clamp,
  combinedBurnDeltaV,
  computeAscNodeFromLaunch,
  isGeoGulfAligned,
  isGeoLockedOrbit,
  isMolniyaUsRussiaAligned,
  launchInclinationDeg,
  launchPlaneErrorDeg,
  meanAnomalyFromTrue,
  orbitFromState2D,
  orbitalPeriod,
  orbitalToEci,
  predictApogeeSubpoints,
  trueAnomalyFromMean,
} from '../physics.js';
import {
  drawArrow,
  drawCanvasLabel,
  drawSatelliteMarker,
  drawStarfield,
} from './common.js';

// Higher-resolution continent & major island outlines [lonDeg, latDeg]
const LAND_POLYGONS = [
  // North & Central America
  [
    [-168, 65], [-162, 70], [-142, 70], [-126, 71], [-110, 74], [-92, 74], [-80, 68],
    [-82, 62], [-94, 58], [-82, 52], [-66, 51], [-55, 52], [-60, 46], [-70, 42],
    [-76, 35], [-81, 30], [-81, 25], [-83, 29], [-90, 29], [-97, 26], [-96, 19],
    [-88, 21], [-84, 11], [-78, 8], [-85, 11], [-94, 15], [-105, 20], [-112, 24],
    [-110, 29], [-115, 31], [-118, 34], [-124, 41], [-125, 49], [-134, 57], [-148, 60], [-160, 56], [-166, 61],
  ],
  // Greenland
  [[-54, 68], [-48, 76], [-34, 83], [-18, 81], [-22, 70], [-36, 65], [-44, 60], [-52, 63]],
  // South America
  [
    [-78, 9], [-72, 12], [-62, 10], [-50, 1], [-35, -6], [-38, -14], [-41, -22],
    [-48, -26], [-54, -34], [-62, -41], [-66, -50], [-68, -55], [-74, -52], [-73, -40],
    [-71, -30], [-70, -18], [-77, -12], [-81, -5], [-78, 3],
  ],
  // Africa
  [
    [-17, 15], [-16, 23], [-6, 36], [5, 37], [11, 37], [12, 33], [24, 32], [32, 31],
    [39, 20], [43, 12], [51, 12], [47, 4], [40, -5], [40, -16], [35, -25], [28, -33],
    [18, -34], [15, -26], [12, -16], [12, -6], [9, 4], [2, 6], [-8, 5], [-15, 10],
  ],
  // Madagascar
  [[44, -25], [47, -25], [50, -15], [49, -12], [44, -18]],
  // Europe & Eurasia
  [
    [-9, 37], [-9, 43], [-2, 43], [-4, 48], [2, 51], [8, 55], [10, 58], [5, 61],
    [14, 68], [26, 71], [42, 67], [58, 70], [74, 73], [104, 77], [138, 72], [176, 67],
    [168, 60], [160, 52], [142, 52], [136, 44], [128, 39], [128, 35], [122, 39],
    [118, 34], [122, 29], [114, 22], [108, 17], [109, 12], [102, 10], [104, 2],
    [99, 8], [95, 16], [90, 22], [80, 13], [77, 8], [72, 20], [66, 25], [57, 26],
    [49, 29], [56, 23], [60, 22], [54, 16], [44, 13], [36, 28], [35, 36], [27, 37],
    [26, 41], [22, 37], [19, 41], [14, 45], [16, 40], [12, 41], [9, 44], [4, 43], [-2, 37],
  ],
  // UK & Ireland
  [[-6, 50], [-5, 58], [-2, 58], [1, 52], [-2, 50]],
  [[-10, 52], [-9, 55], [-6, 54], [-7, 52]],
  // Japan
  [[130, 32], [135, 35], [141, 38], [144, 44], [140, 42], [136, 36]],
  // Indonesia / Borneo / Sumatra
  [[95, 5], [104, -5], [114, -8], [106, -6], [98, 2]],
  [[109, -3], [117, -3], [118, 5], [112, 3]],
  // Australia
  [[114, -22], [122, -17], [130, -12], [136, -12], [142, -11], [146, -18], [153, -27], [150, -37], [141, -38], [134, -34], [123, -34], [115, -34]],
  // New Zealand
  [[167, -46], [174, -41], [178, -37], [174, -36], [171, -43]],
];

function latLonToUnitVec(latDeg, lonDeg) {
  const lat = latDeg * DEG2RAD;
  const lon = lonDeg * DEG2RAD;
  return [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
}

function projectUnitVecOrtho(vec, centerLonDeg, tiltDeg, globeR, cx, cy) {
  const [vx, vy, vz] = vec;
  const rot = centerLonDeg * DEG2RAD;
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
    x0,
    y1,
  };
}

function projectOrtho(latDeg, lonDeg, altScale, centerLonDeg, tiltDeg, globeR, cx, cy) {
  const v = latLonToUnitVec(latDeg, lonDeg);
  return projectUnitVecOrtho([v[0] * altScale, v[1] * altScale, v[2] * altScale], centerLonDeg, tiltDeg, globeR, cx, cy);
}

const orbitalToEciKm = orbitalToEci;

function orbitPointEciScaled(nuRad, incDeg, raanDeg, scaleFactor) {
  const xOrb = Math.cos(nuRad) * scaleFactor;
  const yOrb = Math.sin(nuRad) * scaleFactor;
  return orbitalToEciKm(xOrb, yOrb, incDeg, raanDeg);
}

/**
 * Radial scaling from physical km to globe-relative radii:
 * Earth shrinks cleanly as orbits expand from LEO -> MEO -> GEO/Molniya,
 * keeping true apogee/perigee proportions while preventing low perigees from hugging the limb.
 */
function scaleRadiusKmToGlobeRel(rKm, maxOrbitRKm, globeR) {
  if (maxOrbitRKm <= R_EARTH + 1500) {
    const maxAlt = Math.max(800, maxOrbitRKm - R_EARTH);
    return 1 + clamp((rKm - R_EARTH) / maxAlt, 0, 1.5) * 0.25;
  }
  const trueRel = rKm / R_EARTH;
  const minSafeRel = rKm >= R_EARTH + 150 ? 1 + 3.5 / Math.max(18, globeR) : 1;
  return Math.max(minSafeRel, trueRel);
}

export function renderGlobeView(ctx, w, h, sim, lesson) {
  drawStarfield(ctx, w, h);

  const splitX = w * 0.55;
  const globeCx = splitX * 0.5;
  const globeCy = h * 0.54;
  const tiltDeg = 20;

  const siteId = sim.params.siteId || 'kennedy';
  const site = LAUNCH_SITES.find((s) => s.id === siteId) || LAUNCH_SITES[1];
  const earthRotDeg = (sim.earthAngle * RAD2DEG) % 360;
  const viewCenterLon = lesson.id === 11 ? site.lonDeg : -75;

  // Compute orbit parameters (frozen inertial RAAN post-launch!) BEFORE computing dynamic globeR
  const activeAz = sim.params.azimuth ?? 90;
  const siteLonEci = lesson.id === 11 ? site.lonDeg : site.lonDeg + earthRotDeg;
  const predInc = launchInclinationDeg(site.latDeg, activeAz);
  const predRaan = computeAscNodeFromLaunch(site.latDeg, siteLonEci, activeAz);
  const brief = MISSION_BRIEFS[lesson.id];

  let orbitInc = predInc;
  let orbitRaan = predRaan;
  let orbitObj = null;
  let ghostOrbit = null;
  let ghostInc = orbitInc;
  let maxOrbitRKm = R_EARTH + (sim.params.parkingAlt || 400);

  if ((lesson.id === 11 || lesson.id === 12) && sim.launchedOrbit) {
    orbitInc = sim.launchedOrbit.incDeg;
    orbitRaan = sim.launchedOrbit.raanDeg;
  } else if (lesson.moduleId === 5 && sim.mission.launched) {
    orbitInc = sim.mission.incDeg;
    orbitRaan = sim.mission.raanDeg;
    orbitObj = orbitFromState2D(sim.mission.sat.pos, sim.mission.sat.vel);
    maxOrbitRKm = Number.isFinite(orbitObj.ra)
      ? Math.max(R_EARTH + 1200, orbitObj.ra)
      : R_EARTH + 46000;

    const ghostActive = Math.abs(sim.params.plannedDv || 0) > 0.005 || Math.abs(sim.params.deltaInc || 0) > 0.05;
    if (ghostActive) {
      const vOld = Math.hypot(sim.mission.sat.vel[0], sim.mission.sat.vel[1]);
      const vNew = Math.max(0.1, vOld + (sim.params.plannedDv || 0));
      const scale = vNew / Math.max(0.001, vOld);
      ghostOrbit = orbitFromState2D(sim.mission.sat.pos, [sim.mission.sat.vel[0] * scale, sim.mission.sat.vel[1] * scale]);
      ghostInc = clamp(orbitInc + (sim.params.deltaInc || 0), 0, 180);
      if (Number.isFinite(ghostOrbit.ra)) {
        maxOrbitRKm = Math.max(maxOrbitRKm, ghostOrbit.ra);
      } else {
        maxOrbitRKm = Math.max(maxOrbitRKm, R_EARTH + 46000);
      }
    }
  }

  // Dynamically shrink Earth radius as orbit expands (LEO -> MEO -> GEO / Molniya) so apogees never clip!
  const availR = Math.min(splitX * 0.43, (h - 110) * 0.44);
  let globeR;
  if (lesson.moduleId !== 5 || maxOrbitRKm <= R_EARTH + 1500) {
    globeR = Math.min(splitX * 0.32, (h - 104) * 0.32);
  } else {
    const viewMaxRKm = clamp(maxOrbitRKm * 1.07, R_EARTH + 2000, 62000);
    globeR = Math.max(20, availR * (R_EARTH / viewMaxRKm));
  }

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

  ctx.save();
  ctx.beginPath();
  ctx.arc(globeCx, globeCy, globeR, 0, Math.PI * 2);
  ctx.clip();

  // Graticule & Equator
  for (const lat of [-60, -30, 0, 30, 60]) {
    ctx.strokeStyle = lat === 0 ? 'rgba(251, 191, 36, 0.45)' : 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = lat === 0 ? 1.3 : 0.85;
    ctx.beginPath();
    let started = false;
    for (let lon = -180; lon <= 180; lon += 5) {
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

  // Higher-resolution continents with horizon limb clamping so back-facing edges hug Earth's curve
  ctx.fillStyle = 'rgba(74, 222, 128, 0.32)';
  ctx.strokeStyle = 'rgba(134, 239, 172, 0.55)';
  ctx.lineWidth = 0.9;
  const lonShift = lesson.id === 11 ? 0 : earthRotDeg;

  for (const poly of LAND_POLYGONS) {
    const projected = [];
    let frontCount = 0;
    for (let i = 0; i < poly.length; i += 1) {
      const [lon0, lat0] = poly[i];
      const [lon1, lat1] = poly[(i + 1) % poly.length];
      // Subdivide long spans for smooth spherical curvature
      const steps = Math.max(1, Math.ceil(Math.hypot(lon1 - lon0, lat1 - lat0) / 8));
      for (let s = 0; s < steps; s += 1) {
        const f = s / steps;
        const p = projectOrtho(
          lat0 + (lat1 - lat0) * f,
          lon0 + (lon1 - lon0) * f + lonShift,
          1,
          viewCenterLon,
          tiltDeg,
          globeR,
          globeCx,
          globeCy
        );
        if (p.z >= 0) {
          frontCount += 1;
          projected.push([p.x, p.y]);
        } else {
          // Project back-facing point cleanly onto the circular limb so polygon stays hugging Earth's rim
          const len = Math.max(0.001, Math.hypot(p.x0, p.y1));
          projected.push([globeCx + (p.x0 / len) * globeR, globeCy - (p.y1 / len) * globeR]);
        }
      }
    }
    if (frontCount >= 2 && projected.length >= 3) {
      ctx.beginPath();
      projected.forEach(([px, py], idx) => {
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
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

  // 1b. Clip orbits to the left globe panel so even extreme over-burn previews never bleed onto the map
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, splitX - 4, h);
  ctx.clip();

  // Target ISS hoop & Station Marker for L12 and launch-window mission (L15)
  const showIss = lesson.id === 12 || Boolean(brief?.requiresWindow);
  if (showIss) {
    const issScale = lesson.moduleId === 5 ? scaleRadiusKmToGlobeRel(R_EARTH + 400, maxOrbitRKm, globeR) : 1.18;
    drawCircularOrbit3D(ctx, 51.6, 0, issScale, viewCenterLon, tiltDeg, globeR, globeCx, globeCy, '#22c55e', true);

    if (lesson.moduleId === 5) {
      const issPt = orbitPointEciScaled(sim.issTheta, 51.6, 0, issScale);
      const issScreen = projectUnitVecOrtho(issPt, viewCenterLon, tiltDeg, globeR, globeCx, globeCy);
      if (issScreen.z >= 0 || Math.hypot(issScreen.x - globeCx, issScreen.y - globeCy) > globeR) {
        drawSatelliteMarker(ctx, issScreen.x, issScreen.y, 'ISS', '#22c55e');
      }
    }
  }

  // Draw active/preview orbit ring on 3D globe (with TRUE ECCENTRICITY & shrunk Earth in M5!)
  if (lesson.moduleId === 5 && sim.mission.launched && orbitObj) {
    drawKeplerOrbit3D(ctx, orbitObj, orbitInc, orbitRaan, maxOrbitRKm, viewCenterLon, tiltDeg, globeR, globeCx, globeCy, '#38bdf8', false);

    if (ghostOrbit) {
      drawKeplerOrbit3D(ctx, ghostOrbit, ghostInc, orbitRaan, maxOrbitRKm, viewCenterLon, tiltDeg, globeR, globeCx, globeCy, '#fbbf24', true);
    }

    // Satellite 3D marker at actual ECI position
    const rSat = Math.hypot(sim.mission.sat.pos[0], sim.mission.sat.pos[1]);
    const relR = scaleRadiusKmToGlobeRel(rSat, maxOrbitRKm, globeR);
    const satScale = relR / Math.max(1, rSat);
    const satEciScaled = orbitalToEciKm(sim.mission.sat.pos[0] * satScale, sim.mission.sat.pos[1] * satScale, orbitInc, orbitRaan);
    const satScreen = projectUnitVecOrtho(satEciScaled, viewCenterLon, tiltDeg, globeR, globeCx, globeCy);
    if (satScreen.z >= 0 || Math.hypot(satScreen.x - globeCx, satScreen.y - globeCy) > globeR) {
      drawSatelliteMarker(ctx, satScreen.x, satScreen.y);
    }
  } else {
    const circScale = lesson.moduleId === 5 ? scaleRadiusKmToGlobeRel(R_EARTH + (sim.params.parkingAlt || 400), maxOrbitRKm, globeR) : 1.18;
    const color = (lesson.id === 12 && !sim.launchedOrbit) || (brief?.requiresWindow && !sim.mission.launched) ? '#fbbf24' : '#38bdf8';
    drawCircularOrbit3D(ctx, orbitInc, orbitRaan, circScale, viewCenterLon, tiltDeg, globeR, globeCx, globeCy, color, false);
    const satPos3 = orbitPointEciScaled(sim.theta, orbitInc, orbitRaan, circScale);
    const satScreen = projectUnitVecOrtho(satPos3, viewCenterLon, tiltDeg, globeR, globeCx, globeCy);
    if (satScreen.z >= 0 || Math.hypot(satScreen.x - globeCx, satScreen.y - globeCy) > globeR) {
      drawSatelliteMarker(ctx, satScreen.x, satScreen.y);
    }
  }

  // Launchpad pin & Azimuth compass arrow
  const padLonScreen = lesson.id === 11 ? site.lonDeg : site.lonDeg + earthRotDeg;
  const padPt = projectOrtho(site.latDeg, padLonScreen, 1.01, viewCenterLon, tiltDeg, globeR, globeCx, globeCy);
  if (padPt.z >= -0.05) {
    ctx.save();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(padPt.x, padPt.y, Math.max(3, Math.min(4.5, globeR * 0.08)), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const azRad = activeAz * DEG2RAD;
    const tipLat = clamp(site.latDeg + Math.cos(azRad) * 18, -85, 85);
    const tipLon = padLonScreen + (Math.sin(azRad) * 18) / Math.max(0.25, Math.cos(site.latDeg * DEG2RAD));
    const tipPt = projectOrtho(tipLat, tipLon, 1.03, viewCenterLon, tiltDeg, globeR, globeCx, globeCy);
    drawArrow(ctx, padPt.x, padPt.y, tipPt.x, tipPt.y, '#fb923c', 2.0);
    if (globeR > 36) {
      drawCanvasLabel(ctx, site.shortName, padPt.x + 8, padPt.y - 6, '#fde68a');
    }
  }

  // Target Gulf of Mexico marker on the 3D globe for L16 GEO mission
  if (brief?.targetLonMin !== undefined) {
    const gulfPt = projectOrtho(25, -90 + earthRotDeg, 1.02, viewCenterLon, tiltDeg, globeR, globeCx, globeCy);
    if (gulfPt.z >= 0) {
      ctx.save();
      ctx.fillStyle = '#22c55e';
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(gulfPt.x, gulfPt.y, Math.max(3, Math.min(4.5, globeR * 0.08)), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      drawCanvasLabel(ctx, 'Gulf', gulfPt.x + 6, gulfPt.y - 4, '#86efac');
    }
  }
  ctx.restore();

  // Launch window indicator (L12 & ISS pre-launch)
  if (lesson.id === 12 || (brief?.requiresWindow && !sim.mission.launched)) {
    const err = launchPlaneErrorDeg(site.latDeg, siteLonEci, activeAz, 51.6, 0);
    const tol = brief?.maxPlaneErrorDeg || 2.0;
    drawCanvasLabel(
      ctx,
      Math.abs(site.latDeg) > 51.6
        ? `${site.shortName} (${site.latDeg}° N) cannot reach 51.6° directly!`
        : err <= tol
          ? 'LAUNCH WINDOW OPEN ✓'
          : `Align Pad to Green Plane (Δθ = ${err.toFixed(1)}°)`,
      globeCx,
      h - 48,
      Math.abs(site.latDeg) > 51.6 ? '#fca5a5' : err <= tol ? '#86efac' : '#fde68a',
      'center'
    );
  }

  // 2. Right Panel: Synchronized World Map + Ground Track
  const mapX = splitX + 12;
  const mapW = Math.max(180, w - mapX - 18);
  const mapH = lesson.moduleId === 5 || lesson.id === 11 ? Math.min(185, h * 0.38) : Math.min(240, h * 0.52);
  const mapY = lesson.moduleId === 5 || lesson.id === 11 ? 86 : Math.max(82, (h - mapH) * 0.54);

  drawGroundTrackMap(
    ctx,
    mapX,
    mapY,
    mapW,
    mapH,
    orbitInc,
    orbitRaan,
    orbitObj,
    ghostOrbit,
    ghostInc,
    maxOrbitRKm,
    site,
    lesson.id === 11 ? 0 : earthRotDeg,
    activeAz,
    sim,
    lesson
  );

  // 3. Bottom-Right Card: L11 Stacked Δv Budget Bar or M5 Mission Checklist
  if (lesson.id === 11) {
    drawL11BudgetCard(ctx, mapX, mapY + mapH + 14, mapW, sim);
  } else if (lesson.moduleId === 5) {
    drawMissionCard(ctx, mapX, mapY + mapH + 12, mapW, sim, lesson);
  }

  return '2D Globe + Ground Track';
}

function drawCircularOrbit3D(ctx, incDeg, raanDeg, altScale, centerLon, tiltDeg, globeR, cx, cy, color, dashed) {
  ctx.save();
  for (let pass = 0; pass < 2; pass += 1) {
    ctx.strokeStyle = pass === 0 ? 'rgba(148, 163, 184, 0.25)' : color;
    ctx.lineWidth = pass === 0 ? 1.4 : 2.3;
    ctx.setLineDash(pass === 0 || dashed ? [5, 4] : []);
    ctx.beginPath();
    let drawing = false;
    for (let k = 0; k <= 120; k += 1) {
      const nu = (k / 120) * 2 * Math.PI;
      const pt3 = orbitPointEciScaled(nu, incDeg, raanDeg, altScale);
      const p = projectUnitVecOrtho(pt3, centerLon, tiltDeg, globeR, cx, cy);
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

function drawKeplerOrbit3D(ctx, orbit, incDeg, raanDeg, maxRKm, centerLon, tiltDeg, globeR, cx, cy, color, dashed) {
  const closed = orbit.e < 0.995 && Number.isFinite(orbit.a) && orbit.a > 0;
  const maxNu = closed ? Math.PI : Math.acos(clamp(-1 / Math.max(orbit.e, 1.0001), -1, 1)) * 0.85;
  const startNu = closed ? 0 : -maxNu;
  const spanNu = closed ? 2 * Math.PI : 2 * maxNu;

  ctx.save();
  for (let pass = 0; pass < 2; pass += 1) {
    ctx.strokeStyle = pass === 0 ? 'rgba(148, 163, 184, 0.24)' : color;
    ctx.lineWidth = pass === 0 ? 1.4 : 2.3;
    ctx.setLineDash(pass === 0 || dashed ? [5, 4] : []);
    ctx.beginPath();
    let drawing = false;

    for (let k = 0; k <= 160; k += 1) {
      const nu = startNu + (k / 160) * spanNu;
      const denom = 1 + orbit.e * Math.cos(nu);
      if (denom <= 0.02) {
        drawing = false;
        continue;
      }
      const rKm = orbit.p / denom;
      if (rKm > 350000) {
        drawing = false;
        continue;
      }
      const relR = scaleRadiusKmToGlobeRel(rKm, maxRKm, globeR);
      const ang = orbit.omega + nu;
      const pt3 = orbitalToEciKm(relR * Math.cos(ang), relR * Math.sin(ang), incDeg, raanDeg);
      const p = projectUnitVecOrtho(pt3, centerLon, tiltDeg, globeR, cx, cy);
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

function drawTargetZoneBox(ctx, toXY, lonMin, lonMax, latMin, latMax, label) {
  const [x1, y1] = toXY(lonMin, latMax);
  const [x2, y2] = toXY(lonMax, latMin);
  ctx.save();
  ctx.fillStyle = 'rgba(34, 197, 94, 0.14)';
  ctx.strokeStyle = 'rgba(34, 197, 94, 0.78)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 3]);
  ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
  ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
  ctx.restore();
  drawCanvasLabel(ctx, label, x1 + 3, y1 + 11, '#86efac');
}

function drawReticle(ctx, x, y, color, label) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(x, y, 5.5, 0, Math.PI * 2);
  ctx.moveTo(x - 8, y);
  ctx.lineTo(x + 8, y);
  ctx.moveTo(x, y - 8);
  ctx.lineTo(x, y + 8);
  ctx.stroke();
  ctx.restore();
  drawCanvasLabel(ctx, label, x + 7, y - 5, color);
}

function drawGroundTrackMap(
  ctx,
  x,
  y,
  w,
  h,
  incDeg,
  raanDeg,
  orbitObj,
  ghostOrbit,
  ghostInc,
  maxOrbitRKm,
  site,
  earthRotDeg,
  azDeg,
  sim,
  lesson
) {
  ctx.save();
  ctx.fillStyle = '#0a162b';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);

  const toXY = (lon, lat) => {
    const lonWrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
    return [x + ((lonWrapped + 180) / 360) * w, y + ((90 - lat) / 180) * h];
  };

  ctx.strokeStyle = 'rgba(251, 191, 36, 0.32)';
  ctx.beginPath();
  ctx.moveTo(x, y + h / 2);
  ctx.lineTo(x + w, y + h / 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(74, 222, 128, 0.24)';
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

  const brief = MISSION_BRIEFS[lesson.id];

  // Mission target zone highlights (L16 Gulf GEO, L17 US & Russia Molniya)
  if (brief?.targetLonMin !== undefined) {
    drawTargetZoneBox(ctx, toXY, brief.targetLonMin, brief.targetLonMax, -22, 32, 'Gulf GEO');
  } else if (brief?.russiaLonRange) {
    drawTargetZoneBox(ctx, toXY, brief.usLonRange[0], brief.usLonRange[1], 40, 72, 'US / N.Am');
    drawTargetZoneBox(ctx, toXY, brief.russiaLonRange[0], brief.russiaLonRange[1], 40, 72, 'Russia');
  }

  // ISS target plane ground track + ISS dot on launch-window mission (L15)
  if (brief?.requiresWindow) {
    const tIss = orbitalPeriod(R_EARTH + 400);
    const issShiftPerOrbit = (tIss / T_SIDEREAL) * 360;
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.65)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    let prevX = null;
    for (let k = 0; k <= 120; k += 1) {
      const u = (k / 120) * 2 * Math.PI;
      const pt = orbitPointEciScaled(u, 51.6, 0, 1);
      const lat = Math.asin(clamp(pt[2], -1, 1)) * RAD2DEG;
      const lon = Math.atan2(pt[1], pt[0]) * RAD2DEG - earthRotDeg - (u / (2 * Math.PI)) * issShiftPerOrbit;
      const [px, py] = toXY(lon, lat);
      if (prevX !== null && Math.abs(px - prevX) < w * 0.45) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
      prevX = px;
    }
    ctx.stroke();
    ctx.setLineDash([]);

    const issPt = orbitPointEciScaled(sim.issTheta, 51.6, 0, 1);
    const issLat = Math.asin(clamp(issPt[2], -1, 1)) * RAD2DEG;
    const issLon = Math.atan2(issPt[1], issPt[0]) * RAD2DEG - earthRotDeg;
    const [ix, iy] = toXY(issLon, issLat);
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(ix, iy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Active satellite ground track TRAILING BEHIND the satellite dot
  const isM5Launched = lesson.moduleId === 5 && sim.mission.launched && orbitObj && Number.isFinite(orbitObj.period);
  const periodSec = isM5Launched ? orbitObj.period : orbitalPeriod(R_EARTH + 400);
  const e = isM5Launched ? orbitObj.e : 0;
  const omega = isM5Launched ? orbitObj.omega : 0;
  const currentNu = isM5Launched ? orbitObj.nu : sim.theta;
  const currentM = meanAnomalyFromTrue(currentNu, e);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  let prevPx = null;
  const numSamples = 180;
  const orbitSpan = periodSec > 40000 ? 1.0 : 1.25;

  for (let k = numSamples; k >= 0; k -= 1) {
    const backFrac = k / numSamples;
    const dtBack = backFrac * orbitSpan * periodSec;
    const M_past = currentM - backFrac * orbitSpan * 2 * Math.PI;
    const nu_past = e < 0.995 ? trueAnomalyFromMean(M_past, e) : M_past;
    const u = omega + nu_past;
    const pt = orbitPointEciScaled(u, incDeg, raanDeg, 1);
    const lat = Math.asin(clamp(pt[2], -1, 1)) * RAD2DEG;
    const lonEci = Math.atan2(pt[1], pt[0]) * RAD2DEG;
    // Past time means Earth rotated less eastward (-dtBack -> +earthSpinShift)
    const earthSpinPastDeg = (dtBack / T_SIDEREAL) * 360;
    const lon = lonEci - earthRotDeg + earthSpinPastDeg;

    const [px, py] = toXY(lon, lat);
    if (prevPx !== null && Math.abs(px - prevPx) < w * 0.45) {
      ctx.lineTo(px, py);
    } else {
      ctx.moveTo(px, py);
    }
    prevPx = px;
  }
  ctx.stroke();

  // Live Predicted Apogee Crosshairs (L16 GEO A* & L17 Molniya A1/A2)
  if (isM5Launched && (brief?.targetLonMin !== undefined || brief?.russiaLonRange)) {
    const dvSpeed = sim.params.plannedDv || 0;
    const dInc = sim.params.deltaInc || 0;
    const useGhost = ghostOrbit && (Math.abs(dvSpeed) > 0.05 || Math.abs(dInc) > 0.5);
    const vOld = Math.hypot(sim.mission.sat.vel[0], sim.mission.sat.vel[1]);
    const scale = Math.max(0.1, vOld + dvSpeed) / Math.max(0.001, vOld);
    const targetVel = useGhost ? [sim.mission.sat.vel[0] * scale, sim.mission.sat.vel[1] * scale] : sim.mission.sat.vel;
    const targetInc = useGhost ? ghostInc : incDeg;
    const targetOrb = useGhost ? ghostOrbit : orbitObj;

    const isTransferPreview =
      brief.targetLonMin !== undefined
        ? !isGeoLockedOrbit(orbitObj, incDeg) && Number.isFinite(targetOrb.ha) && targetOrb.ha > 18000 && targetOrb.e > 0.1
        : Number.isFinite(targetOrb.ha) && targetOrb.ha > 20000 && targetOrb.e >= 0.5;

    if (isTransferPreview) {
      const pred = predictApogeeSubpoints(sim.mission.sat.pos, targetVel, targetInc, raanDeg, earthRotDeg);
      if (pred) {
        if (brief.targetLonMin !== undefined) {
          const ok = isGeoGulfAligned(pred.lon1Deg);
          const [ax, ay] = toXY(pred.lon1Deg, pred.apogeeLatDeg);
          drawReticle(ctx, ax, ay, ok ? '#22c55e' : '#fbbf24', 'A*');
        } else if (brief.russiaLonRange) {
          const ok = isMolniyaUsRussiaAligned(pred);
          const color = ok ? '#22c55e' : '#fbbf24';
          const [ax1, ay1] = toXY(pred.lon1Deg, pred.apogeeLatDeg);
          const [ax2, ay2] = toXY(pred.lon2Deg, pred.apogeeLatDeg);
          drawReticle(ctx, ax1, ay1, color, 'A₁');
          drawReticle(ctx, ax2, ay2, color, 'A₂');
        }
      }
    }
  }

  // Site marker
  const [sx, sy] = toXY(site.lonDeg, site.latDeg);
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(sx, sy, 3.8, 0, Math.PI * 2);
  ctx.fill();

  // Live satellite dot on map (always leads the trailing cyan ground track)
  const liveU = isM5Launched ? omega + currentNu : sim.theta;
  const sPt = orbitPointEciScaled(liveU, incDeg, raanDeg, 1);
  const sLat = Math.asin(clamp(sPt[2], -1, 1)) * RAD2DEG;
  const sLon = Math.atan2(sPt[1], sPt[0]) * RAD2DEG - earthRotDeg;
  const [msx, msy] = toXY(sLon, sLat);
  ctx.fillStyle = '#38bdf8';
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(msx, msy, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  drawCanvasLabel(ctx, `Ground Track (i = ${incDeg.toFixed(1)}°, β = ${azDeg.toFixed(0)}°)`, x + 4, y - 6, '#cbd5e1');
}

function drawL11BudgetCard(ctx, x, y, w, sim) {
  const site = LAUNCH_SITES.find((s) => s.id === sim.params.siteId) || LAUNCH_SITES[4];
  const b = sim.missionAnim.budgetObj || {
    launchDv: 0,
    leoPlaneDv: 0,
    burn1Dv: 0,
    burn2Dv: 0,
    totalDv: 0,
  };
  // Use live preview from current controls
  const latRad = site.latDeg * DEG2RAD;
  const azRad = sim.params.azimuth * DEG2RAD;
  const i0 = Math.acos(clamp(Math.cos(latRad) * Math.sin(azRad), -1, 1)) * RAD2DEG;
  const vPark = 7.7886;
  const spin = 0.4651 * Math.cos(latRad) * Math.sin(azRad);
  const launchDv = vPark + 1.5 - spin;
  const apogeeFrac = clamp(sim.params.apogeeSharePct / 100, 0, 1);
  const leoPlaneDv = 2 * vPark * Math.sin((i0 * (1 - apogeeFrac) * DEG2RAD) / 2);
  const burn1Dv = 2.456;
  const burn2Dv = combinedBurnDeltaV(1.5966, 3.0747, i0 * apogeeFrac);
  const totalDv = launchDv + leoPlaneDv + burn1Dv + burn2Dv;
  const cap = 13.25;
  const scale = (w - 20) / 22.0;

  ctx.save();
  ctx.fillStyle = 'rgba(13, 19, 36, 0.9)';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
  ctx.fillRect(x, y, w, 78);
  ctx.strokeRect(x, y, w, 78);

  let xCursor = x + 10;
  for (const [val, color] of [
    [launchDv, '#38bdf8'],
    [leoPlaneDv, '#ef4444'],
    [burn1Dv, '#fbbf24'],
    [burn2Dv, '#22c55e'],
  ]) {
    const sw = Math.min(w - 20 - (xCursor - (x + 10)), val * scale);
    if (sw > 0.5) {
      ctx.fillStyle = color;
      ctx.fillRect(xCursor, y + 32, sw, 14);
      xCursor += sw;
    }
  }
  const capX = x + 10 + cap * scale;
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(capX, y + 27);
  ctx.lineTo(capX, y + 51);
  ctx.stroke();
  ctx.restore();

  drawCanvasLabel(
    ctx,
    `GEO Δv Budget: ${totalDv.toFixed(2)} / ${cap.toFixed(2)} km/s`,
    x + 10,
    y + 20,
    totalDv <= cap ? '#86efac' : '#fca5a5'
  );
  drawCanvasLabel(ctx, 'Blue: Launch · Red: LEO Plane · Amber/Green: GTO', x + 10, y + 66, '#94a3b8');
}

function drawMissionCard(ctx, x, y, w, sim, lesson) {
  const brief = MISSION_BRIEFS[lesson.id];
  const m = sim.mission;
  ctx.save();
  ctx.fillStyle = 'rgba(13, 19, 36, 0.9)';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
  ctx.fillRect(x, y, w, 114);
  ctx.strokeRect(x, y, w, 114);
  ctx.restore();

  drawCanvasLabel(ctx, `MISSION CHECKLIST: ${brief.shortTitle}`, x + 10, y + 18, '#38bdf8');
  if (!m.launched) {
    drawCanvasLabel(ctx, '1. Pick Launch Site, Azimuth & Parking Alt', x + 10, y + 42, '#cbd5e1');
    drawCanvasLabel(ctx, brief.requiresWindow ? '2. Scrub Window OPEN, then Launch Rocket' : '2. Click Launch Rocket to enter orbit', x + 10, y + 62, '#cbd5e1');
    drawCanvasLabel(ctx, '3. Use Δv & Δi burns if needed to hit targets', x + 10, y + 82, '#cbd5e1');
    return;
  }

  const status = evaluateMissionChecks(brief, sim);
  const { orbit, hpOk, haOk, eccOk, incOk, dvOk, locOk, locLabel } = status;
  const altOk = hpOk && haOk;

  const items = [
    [`Apses (${Math.round(orbit.hp)}×${Number.isFinite(orbit.ha) ? Math.round(orbit.ha) : '∞'} km)`, altOk],
    [`Ecc (e=${orbit.e.toFixed(2)}) · Inc (${m.incDeg.toFixed(1)}°)`, eccOk && incOk],
    [
      brief.requiresWindow
        ? `Window (${status.windowErr.toFixed(1)}°) · Δv (${m.totalDv.toFixed(2)}/${brief.maxTotalDv.toFixed(2)})`
        : locLabel
          ? `${locLabel} · Total Δv (${m.totalDv.toFixed(2)}/${brief.maxTotalDv.toFixed(2)})`
          : `Total Δv (${m.totalDv.toFixed(2)} / ${brief.maxTotalDv.toFixed(2)})`,
      brief.requiresWindow ? status.winOk && dvOk : locOk && dvOk,
    ],
  ];
  items.forEach(([txt, ok], idx) => {
    drawCanvasLabel(ctx, `${ok ? '✓' : '○'} ${txt}`, x + 10, y + 38 + idx * 18, ok ? '#86efac' : '#fde68a');
  });

  const dvSpeed = sim.params.plannedDv || 0;
  const dInc = sim.params.deltaInc || 0;
  if (Math.abs(dvSpeed) > 0.005 || Math.abs(dInc) > 0.05) {
    const vOld = Math.hypot(m.sat.vel[0], m.sat.vel[1]);
    const vNew = Math.max(0.1, vOld + dvSpeed);
    const scale = vNew / Math.max(0.001, vOld);
    const gOrbit = orbitFromState2D(m.sat.pos, [m.sat.vel[0] * scale, m.sat.vel[1] * scale]);
    const burnCost = combinedBurnDeltaV(vOld, vNew, dInc);
    const newInc = clamp(m.incDeg + dInc, 0, 180);
    drawCanvasLabel(
      ctx,
      `Ghost → ${Math.round(gOrbit.hp)}×${Number.isFinite(gOrbit.ha) ? Math.round(gOrbit.ha) : '∞'} km, i=${newInc.toFixed(1)}°, Burn=${burnCost.toFixed(2)} km/s`,
      x + 10,
      y + 105,
      '#fbbf24'
    );
  }
}
