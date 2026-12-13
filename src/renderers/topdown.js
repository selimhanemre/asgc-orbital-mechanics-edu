import { GEO_ALT_KM, LAUNCH_SITES, R_EARTH } from '../constants.js';
import {
  circularSpeed,
  computeEquatorialLaunchOutcome,
  computeMissionBudget,
  coverageFootprint,
  isGeoLockedOrbit,
  orbitFromState2D,
  sampleOrbitPoints2D,
  signedAngleDiffDeg,
  stateFromElements2D,
} from '../physics.js';
import {
  drawArrow,
  drawCanvasLabel,
  drawEarthDisc,
  drawOrbitPath2D,
  drawSatelliteMarker,
  drawStarfield,
  formatScaleText,
  worldToScreen2D,
} from './common.js';

export function renderTopDown(ctx, w, h, sim, lesson) {
  drawStarfield(ctx, w, h);
  const cx = w * 0.5;
  const cy = h * 0.5;
  const minDim = Math.min(w, h);

  let viewRadiusKm = 15000;
  if (lesson.id === 1) {
    const c = sim.cannon;
    const rSat = c.launched ? Math.hypot(c.pos[0], c.pos[1]) : R_EARTH + 2000;
    viewRadiusKm = Math.max(15500, Math.min(34000, rSat * 1.35));
  } else if (lesson.id === 2 || lesson.id === 3) {
    viewRadiusKm = Math.max(11500, (R_EARTH + sim.params.altitude) * 1.28);
  } else if (lesson.id === 4) {
    const rp = R_EARTH + 345;
    const orbit = orbitFromState2D([rp, 0], [0, sim.params.perigeeSpeed]);
    const maxR = Number.isFinite(orbit.ra) ? orbit.ra : 32000;
    viewRadiusKm = Math.max(12000, Math.min(48000, maxR * 1.22));
  } else if (lesson.id === 5) {
    viewRadiusKm = 18500;
  } else if (lesson.id === 6) {
    viewRadiusKm = (R_EARTH + GEO_ALT_KM) * 1.18;
  } else if (lesson.id === 10) {
    viewRadiusKm = 9400;
  }

  const kmPerPx = viewRadiusKm / (minDim * 0.44);
  const earthPx = R_EARTH / kmPerPx;

  // Lesson 3: subtle reference rings for LEO, MEO, GEO
  if (lesson.id === 3) {
    for (const [alt, lbl] of [
      [400, 'LEO'],
      [20200, 'MEO'],
      [GEO_ALT_KM, 'GEO'],
    ]) {
      const rPx = (R_EARTH + alt) / kmPerPx;
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      if (rPx < minDim * 0.47) {
        drawCanvasLabel(ctx, lbl, cx + rPx + 4, cy - 4, 'rgba(148, 163, 184, 0.7)');
      }
    }
  }

  // Lesson 10: atmosphere haze ring + 400 km target ring
  if (lesson.id === 10) {
    const atmPx = (R_EARTH + 100) / kmPerPx;
    ctx.save();
    ctx.strokeStyle = 'rgba(96, 165, 250, 0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, atmPx, 0, Math.PI * 2);
    ctx.stroke();

    const targetPx = (R_EARTH + 400) / kmPerPx;
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy, targetPx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    drawCanvasLabel(ctx, '400 km Target LEO', cx + targetPx + 6, cy - 6, '#86efac');
  }

  drawEarthDisc(ctx, cx, cy, earthPx, sim.earthAngle, false);

  if (lesson.id === 1) {
    renderLesson1(ctx, cx, cy, kmPerPx, sim);
  } else if (lesson.id === 2) {
    renderLesson2(ctx, cx, cy, kmPerPx, sim);
  } else if (lesson.id === 3) {
    renderLesson3(ctx, cx, cy, kmPerPx, sim);
  } else if (lesson.id === 4) {
    renderLesson4(ctx, cx, cy, kmPerPx, sim);
  } else if (lesson.id === 5 || lesson.id === 6) {
    renderLesson5And6(ctx, w, cx, cy, kmPerPx, sim, lesson);
  } else if (lesson.id === 10) {
    renderLesson10(ctx, cx, cy, kmPerPx, sim);
  }

  return formatScaleText(kmPerPx);
}

function renderLesson1(ctx, cx, cy, kmPerPx, sim) {
  const c = sim.cannon;
  const [tx, ty] = worldToScreen2D([R_EARTH + 2000, 0], cx, cy, kmPerPx);
  const [bx, by] = worldToScreen2D([R_EARTH, 0], cx, cy, kmPerPx);

  ctx.save();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.restore();
  drawCanvasLabel(ctx, '2,000 km Tower', tx + 6, ty + 14, '#94a3b8');

  for (const trail of c.pastTrails) {
    drawOrbitPath2D(ctx, trail, cx, cy, kmPerPx, {
      color: 'rgba(148, 163, 184, 0.35)',
      width: 1.5,
      closed: false,
    });
  }

  if (c.trail.length > 1) {
    drawOrbitPath2D(ctx, c.trail, cx, cy, kmPerPx, {
      color: c.impacted ? '#f87171' : c.escaped ? '#fbbf24' : '#38bdf8',
      width: 2.4,
      closed: false,
    });
  }

  if (!c.launched) {
    drawArrow(ctx, tx, ty, tx, ty - sim.params.launchSpeed * 7.5, '#fbbf24', 2.4);
    drawArrow(ctx, tx, ty, tx - 32, ty, '#f87171', 2);
    drawSatelliteMarker(ctx, tx, ty, 'Probe');
  } else {
    const [sx, sy] = worldToScreen2D(c.pos, cx, cy, kmPerPx);
    const r = Math.hypot(c.pos[0], c.pos[1]);
    drawArrow(ctx, sx, sy, sx - (c.pos[0] / r) * 28, sy + (c.pos[1] / r) * 28, '#f87171', 1.9);
    drawArrow(ctx, sx, sy, sx + c.vel[0] * 5.5, sy - c.vel[1] * 5.5, '#fbbf24', 2.1);
    drawSatelliteMarker(ctx, sx, sy, c.impacted ? 'Impacted' : '');
  }
}

function renderLesson2(ctx, cx, cy, kmPerPx, sim) {
  const rKm = R_EARTH + sim.params.altitude;
  const rPx = rKm / kmPerPx;

  ctx.save();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
  ctx.stroke();

  // Diameter D measurement bar
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.7)';
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - rPx, cy);
  ctx.lineTo(cx + rPx, cy);
  ctx.stroke();

  // Swept lap arc starting at satellite's current angle when entering target band
  if (sim.angleSwept > 0.005) {
    const startAng = -(sim.sweepStartTheta || 0);
    const sweepAng = Math.min(sim.angleSwept, Math.PI * 2);
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.65)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, rPx, startAng, startAng - sweepAng, true);
    ctx.stroke();
  }
  ctx.restore();

  drawCanvasLabel(
    ctx,
    `D = ${Math.round(2 * rKm).toLocaleString()} km`,
    cx + rPx * 0.32,
    cy - 8,
    '#fde68a'
  );

  if (sim.params.showPaceLeo) {
    const rLeoPx = (R_EARTH + 400) / kmPerPx;
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, rLeoPx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    const rx = cx + Math.cos(sim.refTheta) * rLeoPx;
    const ry = cy - Math.sin(sim.refTheta) * rLeoPx;
    ctx.save();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(rx, ry, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawCanvasLabel(ctx, '400 km Pace (7.67 km/s)', rx + 6, ry - 6, '#cbd5e1');
  }

  const sx = cx + Math.cos(sim.theta) * rPx;
  const sy = cy - Math.sin(sim.theta) * rPx;
  const v = circularSpeed(rKm);
  drawArrow(ctx, sx, sy, sx - Math.sin(sim.theta) * v * 5.2, sy - Math.cos(sim.theta) * v * 5.2, '#fbbf24', 2);
  drawSatelliteMarker(ctx, sx, sy, `${v.toFixed(2)} km/s`);
}

function renderLesson3(ctx, cx, cy, kmPerPx, sim) {
  const alt = sim.params.altitude;
  const rKm = R_EARTH + alt;
  const rPx = rKm / kmPerPx;
  const earthPx = R_EARTH / kmPerPx;
  const geoPx = (R_EARTH + GEO_ALT_KM) / kmPerPx;

  // Highlighted ±45° GEO station corridor rotating with the red Ground Pin
  const lonDiff = Math.abs(signedAngleDiffDeg(sim.theta, sim.earthAngle));
  const aligned = lonDiff <= 45;
  const wedgeStart = -(sim.earthAngle + (45 * Math.PI) / 180);
  const wedgeEnd = -(sim.earthAngle - (45 * Math.PI) / 180);
  ctx.save();
  ctx.fillStyle = aligned ? 'rgba(34, 197, 94, 0.11)' : 'rgba(34, 197, 94, 0.06)';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, geoPx, wedgeStart, wedgeEnd, false);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = aligned ? 'rgba(34, 197, 94, 0.78)' : 'rgba(34, 197, 94, 0.45)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.arc(cx, cy, geoPx, wedgeStart, wedgeEnd, false);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Red Ground Station Pin rotating CCW with Earth
  const gx = cx + Math.cos(sim.earthAngle) * earthPx;
  const gy = cy - Math.sin(sim.earthAngle) * earthPx;
  ctx.save();
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(gx, gy, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  drawCanvasLabel(ctx, 'Ground Station', gx + 7, gy + 4, '#fca5a5');

  const sx = cx + Math.cos(sim.theta) * rPx;
  const sy = cy - Math.sin(sim.theta) * rPx;

  const cov = coverageFootprint(alt, 5);
  const halfAng = (cov.centralHalfAngleDeg * Math.PI) / 180;
  const limb1x = cx + Math.cos(sim.theta - halfAng) * earthPx;
  const limb1y = cy - Math.sin(sim.theta - halfAng) * earthPx;
  const limb2x = cx + Math.cos(sim.theta + halfAng) * earthPx;
  const limb2y = cy - Math.sin(sim.theta + halfAng) * earthPx;

  ctx.save();
  ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(limb1x, limb1y);
  ctx.lineTo(limb2x, limb2y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const atGeo = Math.abs(alt - GEO_ALT_KM) <= 400;
  const satLabel = atGeo
    ? aligned
      ? `${Math.round(alt).toLocaleString()} km (GEO Lock ✓)`
      : `${Math.round(alt).toLocaleString()} km (${Math.round(lonDiff)}° Off-Pin)`
    : `${Math.round(alt).toLocaleString()} km`;
  drawSatelliteMarker(ctx, sx, sy, satLabel);
}

function meanToTrue(M, e) {
  let E = M;
  for (let i = 0; i < 8; i += 1) {
    E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  }
  return Math.atan2(Math.sqrt(1 - e * e) * Math.sin(E), Math.cos(E) - e);
}

function renderLesson4(ctx, cx, cy, kmPerPx, sim) {
  const rp = R_EARTH + 345;
  const vp = sim.params.perigeeSpeed;
  const orbit = orbitFromState2D([rp, 0], [0, vp]);
  const { pts, closed } = sampleOrbitPoints2D(orbit, 200);

  if (sim.params.showSweeps && closed) {
    const numWedges = 12;
    ctx.save();
    for (let k = 0; k < numWedges; k += 2) {
      const mStart = (k / numWedges) * 2 * Math.PI;
      const mEnd = ((k + 1) / numWedges) * 2 * Math.PI;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s <= 8; s += 1) {
        const M = mStart + (s / 8) * (mEnd - mStart);
        const st = stateFromElements2D(orbit.a, orbit.e, orbit.omega, meanToTrue(M, orbit.e));
        const [wx, wy] = worldToScreen2D(st.pos, cx, cy, kmPerPx);
        ctx.lineTo(wx, wy);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawOrbitPath2D(ctx, pts, cx, cy, kmPerPx, { color: '#38bdf8', width: 2.2, closed });

  const [px, py] = worldToScreen2D([rp, 0], cx, cy, kmPerPx);
  drawCanvasLabel(ctx, 'P (345 km)', px + 6, py + 12, '#86efac');
  if (Number.isFinite(orbit.ra)) {
    const [ax, ay] = worldToScreen2D([-orbit.ra, 0], cx, cy, kmPerPx);
    drawCanvasLabel(ctx, `A (${Math.round(orbit.ha).toLocaleString()} km)`, ax - 6, ay - 8, '#fde68a', 'right');
  }

  const st = closed
    ? stateFromElements2D(orbit.a, orbit.e, orbit.omega, sim.ellip4Angle)
    : { pos: [rp, 0], vel: [0, vp], v: vp };
  sim.ellip4Speed = st.v;
  const [sx, sy] = worldToScreen2D(st.pos, cx, cy, kmPerPx);
  drawArrow(ctx, sx, sy, sx + st.vel[0] * 4.5, sy - st.vel[1] * 4.5, '#fbbf24', 2);
  drawSatelliteMarker(ctx, sx, sy, `${st.v.toFixed(2)} km/s`);
}

function renderLesson5And6(ctx, w, cx, cy, kmPerPx, sim, lesson) {
  const targetAlt = lesson.id === 5 ? 8000 : GEO_ALT_KM;
  const targetPx = (R_EARTH + targetAlt) / kmPerPx;
  ctx.save();
  ctx.strokeStyle = 'rgba(34, 197, 94, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(cx, cy, targetPx, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  drawCanvasLabel(
    ctx,
    lesson.id === 5 ? 'Target: 8,000 km Circular' : 'Target GEO (35,786 km)',
    cx,
    cy - targetPx - 6,
    '#86efac',
    'center'
  );

  const currentOrbit = orbitFromState2D(sim.sat.pos, sim.sat.vel);
  const currentSample = sampleOrbitPoints2D(currentOrbit, 200);
  drawOrbitPath2D(ctx, currentSample.pts, cx, cy, kmPerPx, {
    color: '#38bdf8',
    width: 2.2,
    closed: currentSample.closed,
  });

  const pPos = [currentOrbit.rp * Math.cos(currentOrbit.omega), currentOrbit.rp * Math.sin(currentOrbit.omega)];
  const [ppx, ppy] = worldToScreen2D(pPos, cx, cy, kmPerPx);
  drawCanvasLabel(ctx, 'P', ppx + 5, ppy + 4, '#38bdf8');
  if (Number.isFinite(currentOrbit.ra)) {
    const aPos = [-currentOrbit.ra * Math.cos(currentOrbit.omega), -currentOrbit.ra * Math.sin(currentOrbit.omega)];
    const [apx, apy] = worldToScreen2D(aPos, cx, cy, kmPerPx);
    drawCanvasLabel(ctx, 'A', apx + 5, apy + 4, '#38bdf8');
  }

  if (Math.abs(sim.params.plannedDv) > 0.01) {
    const vMag = Math.hypot(sim.sat.vel[0], sim.sat.vel[1]);
    const scale = Math.max(0.05, (vMag + sim.params.plannedDv) / vMag);
    const ghostVel = [sim.sat.vel[0] * scale, sim.sat.vel[1] * scale];
    const ghostOrbit = orbitFromState2D(sim.sat.pos, ghostVel);
    const ghostSample = sampleOrbitPoints2D(ghostOrbit, 200);
    drawOrbitPath2D(ctx, ghostSample.pts, cx, cy, kmPerPx, {
      color: '#fbbf24',
      width: 2.0,
      dashed: true,
      closed: ghostSample.closed,
    });
  }

  const [sx, sy] = worldToScreen2D(sim.sat.pos, cx, cy, kmPerPx);
  drawArrow(ctx, sx, sy, sx + sim.sat.vel[0] * 4.5, sy - sim.sat.vel[1] * 4.5, '#fb923c', 2);
  const geoLocked = lesson.id === 6 && isGeoLockedOrbit(currentOrbit, 0);
  drawSatelliteMarker(ctx, sx, sy, geoLocked ? 'GEO Locked ✓' : '');

  if (lesson.id === 6) {
    const remFrac = Math.max(0, (sim.dvBudget - sim.dvUsed) / sim.dvBudget);
    const bx = w - 210;
    const by = 66;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
    ctx.fillRect(bx, by, 190, 26);
    ctx.strokeRect(bx, by, 190, 26);
    ctx.fillStyle = remFrac > 0.15 ? '#22c55e' : '#f87171';
    ctx.fillRect(bx + 4, by + 16, 182 * remFrac, 6);
    ctx.restore();
    drawCanvasLabel(
      ctx,
      `Δv Left: ${Math.max(0, sim.dvBudget - sim.dvUsed).toFixed(2)} km/s`,
      bx + 6,
      by + 12,
      '#e2e8f0'
    );
  }
}

function renderLesson10(ctx, cx, cy, kmPerPx, sim) {
  const earthPx = R_EARTH / kmPerPx;
  const dir = sim.params.launchDir;
  const tiltPct = sim.params.tiltPct;
  const turnStartKm = sim.params.turnStartKm;
  const res = computeEquatorialLaunchOutcome(dir, tiltPct, turnStartKm);

  // Rotating launchpad anchored to Earth's CCW spin
  const padAngle = Math.PI / 2 + sim.earthAngle;
  const padX = cx + Math.cos(padAngle) * earthPx;
  const padY = cy - Math.sin(padAngle) * earthPx;

  // Tangent Earth spin momentum vector (+0.465 km/s CCW = Eastward)
  const spinDirX = -Math.sin(padAngle);
  const spinDirY = -Math.cos(padAngle);
  drawArrow(ctx, padX, padY, padX + spinDirX * 38, padY + spinDirY * 38, '#22c55e', 2.0);
  drawCanvasLabel(ctx, 'Spin +0.465 km/s', padX + spinDirX * 42, padY + spinDirY * 42 - 4, '#86efac');

  // Launchpad dot
  ctx.save();
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(padX, padY, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Heading / Tilt arrow angled from radial perpendicular by (tiltPct / 100) * 90 deg
  const tiltRad = (tiltPct / 100) * (Math.PI / 2);
  const arrowAngle = dir === 'east' ? padAngle + tiltRad : padAngle - tiltRad;
  const arrowLen = 48;
  drawArrow(
    ctx,
    padX,
    padY,
    padX + Math.cos(arrowAngle) * arrowLen,
    padY - Math.sin(arrowAngle) * arrowLen,
    '#fbbf24',
    2.6
  );

  // Draw animated ascent arc from the pad angle at launch
  const arcBaseAngle = sim.launchAnim.launched ? sim.launchAnim.startPadAngle : padAngle;
  const p = sim.launchAnim.launched ? sim.launchAnim.progress : 1;
  const ccwSign = dir === 'east' ? 1 : -1;
  const steps = 80;
  const totalArc = res.hp < 150 ? 0.55 : Math.PI * 1.65;

  ctx.save();
  ctx.strokeStyle = res.success ? '#22c55e' : '#fb923c';
  ctx.lineWidth = 2.4;
  if (!sim.launchAnim.launched) ctx.setLineDash([5, 5]);
  ctx.beginPath();

  let lastPt = [padX, padY];
  for (let i = 0; i <= Math.round(steps * p); i += 1) {
    const t = i / steps;
    // Slight sideways sweep controlled by tiltPct
    const sweepFactor = Math.max(0.15, tiltPct / 100);
    const ang = arcBaseAngle + ccwSign * t * totalArc * sweepFactor;
    let altKm;
    if (t < 0.25) {
      altKm = 400 * Math.sin((t / 0.25) * (Math.PI / 2));
    } else if (res.hp < 150) {
      altKm = 400 * Math.cos(((t - 0.25) / 0.75) * (Math.PI / 2));
    } else {
      const oppAlt = res.hp < 395 ? res.hp : res.ha;
      const blend = 0.5 - 0.5 * Math.cos((t - 0.25) * Math.PI * 1.4);
      altKm = 400 + (oppAlt - 400) * blend;
    }
    const rPx = Math.max(earthPx, (R_EARTH + altKm) / kmPerPx);
    const x = cx + Math.cos(ang) * rPx;
    const y = cy - Math.sin(ang) * rPx;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
    lastPt = [x, y];
  }
  ctx.stroke();
  if (sim.launchAnim.launched) {
    drawSatelliteMarker(ctx, lastPt[0], lastPt[1]);
  }
  ctx.restore();
}
