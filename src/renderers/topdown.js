import { GEO_ALT_KM, LAUNCH_SITES, R_EARTH } from '../constants.js';
import {
  circularSpeed,
  computeEquatorialLaunchOutcome,
  computeMissionBudget,
  coverageFootprint,
  orbitFromState2D,
  sampleOrbitPoints2D,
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

  // Determine physical viewport radius in km
  let viewRadiusKm = 15000;
  if (lesson.id === 1) {
    const c = sim.cannon;
    const rSat = c.launched ? Math.hypot(c.pos[0], c.pos[1]) : R_EARTH + 2000;
    viewRadiusKm = Math.max(15500, Math.min(34000, rSat * 1.35));
  } else if (lesson.id === 2 || lesson.id === 3 || lesson.id === 8) {
    viewRadiusKm = Math.max(11500, (R_EARTH + sim.params.altitude) * 1.28);
  } else if (lesson.id === 4) {
    const rp = R_EARTH + 400;
    const orbit = orbitFromState2D([rp, 0], [0, sim.params.perigeeSpeed]);
    const maxR = Number.isFinite(orbit.ra) ? orbit.ra : 32000;
    viewRadiusKm = Math.max(12000, Math.min(48000, maxR * 1.22));
  } else if (lesson.id === 5) {
    viewRadiusKm = 18500;
  } else if (lesson.id === 6 || lesson.id === 14) {
    viewRadiusKm = (R_EARTH + GEO_ALT_KM) * 1.18;
  } else if (lesson.id === 10) {
    viewRadiusKm = 9400;
  }

  const kmPerPx = viewRadiusKm / (minDim * 0.44);
  const earthPx = R_EARTH / kmPerPx;

  // Lesson 8: draw subtle reference rings for LEO, MEO, GEO
  if (lesson.id === 8) {
    for (const [alt, lbl] of [
      [400, 'LEO'],
      [20200, 'MEO'],
      [GEO_ALT_KM, 'GEO'],
    ]) {
      const rPx = (R_EARTH + alt) / kmPerPx;
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      if (rPx < minDim * 0.47) {
        drawCanvasLabel(ctx, lbl, cx + rPx + 4, cy - 4, 'rgba(148, 163, 184, 0.65)');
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
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.7)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy, targetPx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    drawCanvasLabel(ctx, '400 km Target LEO', cx + targetPx + 6, cy - 6, '#86efac');
  }

  drawEarthDisc(ctx, cx, cy, earthPx, sim.earthAngle, false);

  // Dispatch specific top-down overlays
  if (lesson.id === 1) {
    renderLesson1(ctx, cx, cy, kmPerPx, sim);
  } else if (lesson.id === 2 || lesson.id === 3) {
    renderLesson2And3(ctx, cx, cy, kmPerPx, sim, lesson);
  } else if (lesson.id === 4) {
    renderLesson4(ctx, cx, cy, kmPerPx, sim);
  } else if (lesson.id === 5 || lesson.id === 6) {
    renderLesson5And6(ctx, w, cx, cy, kmPerPx, sim, lesson);
  } else if (lesson.id === 8) {
    renderLesson8(ctx, cx, cy, kmPerPx, sim);
  } else if (lesson.id === 10) {
    renderLesson10(ctx, cx, cy, kmPerPx, sim);
  } else if (lesson.id === 14) {
    renderLesson14(ctx, w, h, cx, cy, kmPerPx, sim);
  }

  return formatScaleText(kmPerPx);
}

function renderLesson1(ctx, cx, cy, kmPerPx, sim) {
  const c = sim.cannon;
  const towerTopKm = [R_EARTH + 2000, 0];
  const [tx, ty] = worldToScreen2D(towerTopKm, cx, cy, kmPerPx);
  const [bx, by] = worldToScreen2D([R_EARTH, 0], cx, cy, kmPerPx);

  // Tower line
  ctx.save();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.restore();
  drawCanvasLabel(ctx, '2,000 km Tower', tx + 6, ty + 14, '#94a3b8');

  // Past launch trails
  for (const trail of c.pastTrails) {
    drawOrbitPath2D(ctx, trail, cx, cy, kmPerPx, {
      color: 'rgba(148, 163, 184, 0.32)',
      width: 1.5,
      closed: false,
    });
  }

  // Active trail
  if (c.trail.length > 1) {
    drawOrbitPath2D(ctx, c.trail, cx, cy, kmPerPx, {
      color: c.impacted ? '#f87171' : c.escaped ? '#fbbf24' : '#38bdf8',
      width: 2.4,
      closed: false,
    });
  }

  // Vectors & probe
  if (!c.launched) {
    drawArrow(ctx, tx, ty, tx, ty - sim.params.launchSpeed * 7.5, '#fbbf24', 2.4);
    drawArrow(ctx, tx, ty, tx - 32, ty, '#f87171', 2);
    drawSatelliteMarker(ctx, tx, ty, 'Probe');
  } else {
    const [sx, sy] = worldToScreen2D(c.pos, cx, cy, kmPerPx);
    const r = Math.hypot(c.pos[0], c.pos[1]);
    // Gravity pull arrow toward Earth
    drawArrow(ctx, sx, sy, sx - (c.pos[0] / r) * 28, sy + (c.pos[1] / r) * 28, '#f87171', 1.8);
    // Velocity arrow
    drawArrow(ctx, sx, sy, sx + c.vel[0] * 5.5, sy - c.vel[1] * 5.5, '#fbbf24', 2);
    drawSatelliteMarker(ctx, sx, sy, c.impacted ? 'Impacted' : '');
  }
}

function renderLesson2And3(ctx, cx, cy, kmPerPx, sim, lesson) {
  const rKm = R_EARTH + sim.params.altitude;
  const rPx = rKm / kmPerPx;

  // Main circular orbit
  ctx.save();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Lesson 2: Orbit Diameter measurement bar
  if (lesson.id === 2) {
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.7)';
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - rPx, cy);
    ctx.lineTo(cx + rPx, cy);
    ctx.stroke();
    ctx.restore();
    drawCanvasLabel(
      ctx,
      `D = ${Math.round(2 * rKm).toLocaleString()} km`,
      cx + rPx * 0.35,
      cy - 8,
      '#fde68a'
    );
  }

  // Lesson 3: Swept lap progress arc
  if (lesson.id === 3) {
    ctx.save();
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.6)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, rPx, 0, -Math.min(sim.angleSwept, Math.PI * 2), true);
    ctx.stroke();
    ctx.restore();
  }

  // Reference 400 km LEO satellite
  const showRef = lesson.id === 2 ? sim.params.showRefLeo : sim.params.showPaceLeo;
  if (showRef) {
    const rLeo = R_EARTH + 400;
    const rLeoPx = rLeo / kmPerPx;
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
    drawCanvasLabel(ctx, 'LEO Ref (7.67 km/s)', rx + 6, ry - 6, '#cbd5e1');
  }

  // Active satellite + velocity arrow
  const sx = cx + Math.cos(sim.theta) * rPx;
  const sy = cy - Math.sin(sim.theta) * rPx;
  const v = circularSpeed(rKm);
  const arrowLen = v * 5.2;
  const vxDir = -Math.sin(sim.theta);
  const vyDir = -Math.cos(sim.theta);
  drawArrow(ctx, sx, sy, sx + vxDir * arrowLen, sy + vyDir * arrowLen, '#fbbf24', 2);
  drawSatelliteMarker(ctx, sx, sy, `${v.toFixed(2)} km/s`);
}

function renderLesson4(ctx, cx, cy, kmPerPx, sim) {
  const rp = R_EARTH + 400;
  const vp = sim.params.perigeeSpeed;
  const orbit = orbitFromState2D([rp, 0], [0, vp]);
  const { pts, closed } = sampleOrbitPoints2D(orbit, 200);

  // Kepler's 2nd Law equal-area wedges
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

  // Perigee & Apogee pins
  const [px, py] = worldToScreen2D([rp, 0], cx, cy, kmPerPx);
  drawCanvasLabel(ctx, 'P (Perigee)', px + 6, py + 12, '#86efac');
  if (Number.isFinite(orbit.ra)) {
    const [ax, ay] = worldToScreen2D([-orbit.ra, 0], cx, cy, kmPerPx);
    drawCanvasLabel(ctx, 'A (Apogee)', ax - 6, ay - 8, '#fde68a', 'right');
  }

  // Live satellite position along ellipse
  const st = closed
    ? stateFromElements2D(orbit.a, orbit.e, orbit.omega, sim.ellip4Angle)
    : { pos: [rp, 0], vel: [0, vp], v: vp };
  sim.ellip4Speed = st.v;
  const [sx, sy] = worldToScreen2D(st.pos, cx, cy, kmPerPx);
  drawArrow(ctx, sx, sy, sx + st.vel[0] * 4.5, sy - st.vel[1] * 4.5, '#fbbf24', 2);
  drawSatelliteMarker(ctx, sx, sy, `${st.v.toFixed(2)} km/s`);
}

function meanToTrue(M, e) {
  let E = M;
  for (let i = 0; i < 8; i += 1) {
    E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  }
  return Math.atan2(Math.sqrt(1 - e * e) * Math.sin(E), Math.cos(E) - e);
}

function renderLesson5And6(ctx, w, cx, cy, kmPerPx, sim, lesson) {
  // Target circular ring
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

  // Current satellite orbit
  const currentOrbit = orbitFromState2D(sim.sat.pos, sim.sat.vel);
  const currentSample = sampleOrbitPoints2D(currentOrbit, 200);
  drawOrbitPath2D(ctx, currentSample.pts, cx, cy, kmPerPx, {
    color: '#38bdf8',
    width: 2.2,
    closed: currentSample.closed,
  });

  // Mark Perigee & Apogee on current orbit
  const pPos = [currentOrbit.rp * Math.cos(currentOrbit.omega), currentOrbit.rp * Math.sin(currentOrbit.omega)];
  const [ppx, ppy] = worldToScreen2D(pPos, cx, cy, kmPerPx);
  drawCanvasLabel(ctx, 'P', ppx + 5, ppy + 4, '#38bdf8');
  if (Number.isFinite(currentOrbit.ra)) {
    const aPos = [-currentOrbit.ra * Math.cos(currentOrbit.omega), -currentOrbit.ra * Math.sin(currentOrbit.omega)];
    const [apx, apy] = worldToScreen2D(aPos, cx, cy, kmPerPx);
    drawCanvasLabel(ctx, 'A', apx + 5, apy + 4, '#38bdf8');
  }

  // Ghost orbit preview from Planned Δv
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

  // Satellite marker & velocity vector
  const [sx, sy] = worldToScreen2D(sim.sat.pos, cx, cy, kmPerPx);
  drawArrow(ctx, sx, sy, sx + sim.sat.vel[0] * 4.5, sy - sim.sat.vel[1] * 4.5, '#fb923c', 2);
  drawSatelliteMarker(ctx, sx, sy);

  // Budget bar in Lesson 6
  if (lesson.id === 6) {
    const remFrac = Math.max(0, (sim.dvBudget - sim.dvUsed) / sim.dvBudget);
    const bx = w - 210;
    const by = 62;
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

function renderLesson8(ctx, cx, cy, kmPerPx, sim) {
  const alt = sim.params.altitude;
  const rKm = R_EARTH + alt;
  const rPx = rKm / kmPerPx;
  const earthPx = R_EARTH / kmPerPx;

  // Orbit ring
  ctx.save();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Red ground station pin rotating on equator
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

  // Translucent comms footprint cone tangent to Earth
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

  drawSatelliteMarker(ctx, sx, sy, `${Math.round(alt).toLocaleString()} km`);
}

function renderLesson10(ctx, cx, cy, kmPerPx, sim) {
  const earthPx = R_EARTH / kmPerPx;
  const dir = sim.params.launchDir;
  const pitchPct = sim.params.pitchPct;
  const res = computeEquatorialLaunchOutcome(dir, pitchPct);

  // Launchpad at top of Earth (angle PI/2)
  const padX = cx;
  const padY = cy - earthPx;
  ctx.save();
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(padX, padY, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  drawCanvasLabel(ctx, 'Equator Pad (+0.465 km/s →)', padX + 8, padY + 4, '#fde68a');

  // Preview or launched trajectory
  const p = sim.launchAnim.launched ? sim.launchAnim.progress : 1;
  ctx.save();
  ctx.strokeStyle = res.success ? '#22c55e' : '#fb923c';
  ctx.lineWidth = 2.4;
  if (!sim.launchAnim.launched) ctx.setLineDash([5, 5]);
  ctx.beginPath();

  if (dir === 'vertical') {
    const peakPx = (R_EARTH + res.ha) / kmPerPx;
    ctx.moveTo(padX, padY);
    ctx.lineTo(padX, cy - (earthPx + (peakPx - earthPx) * Math.sin(p * Math.PI)));
    ctx.stroke();
    if (sim.launchAnim.launched) {
      drawSatelliteMarker(ctx, padX, cy - (earthPx + (peakPx - earthPx) * Math.sin(p * Math.PI)));
    }
  } else {
    // In top-down North-Pole view, Earth spins counter-clockwise, so East is CCW
    const ccwSign = dir === 'east' ? 1 : -1;
    const steps = 80;
    const totalArc = res.hp < 150 ? 0.65 : Math.PI * 1.65;
    let lastPt = [padX, padY];
    for (let i = 0; i <= Math.round(steps * p); i += 1) {
      const t = i / steps;
      const ang = Math.PI / 2 + ccwSign * t * totalArc;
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
  }
  ctx.restore();
}

function renderLesson14(ctx, w, h, cx, cy, kmPerPx, sim) {
  const site = LAUNCH_SITES.find((s) => s.id === sim.params.siteId) || LAUNCH_SITES[0];
  const b = computeMissionBudget({
    siteLatDeg: site.latDeg,
    azDeg: 90,
    parkingAltKm: 200,
    targetHpKm: GEO_ALT_KM,
    targetHaKm: GEO_ALT_KM,
    targetIncDeg: 0,
    planeChangeStrategy: sim.params.planeChangeStrategy,
  });

  // LEO parking ring, GTO transfer ellipse, and GEO ring
  const rLeo = R_EARTH + 200;
  const rGeo = R_EARTH + GEO_ALT_KM;
  const rLeoPx = rLeo / kmPerPx;
  const rGeoPx = rGeo / kmPerPx;

  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
  ctx.beginPath();
  ctx.arc(cx, cy, rLeoPx, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(34, 197, 94, 0.7)';
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(cx, cy, rGeoPx, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // GTO ellipse
  const gto = orbitFromState2D([rLeo, 0], [0, Math.sqrt(398600.4418 * (2 / rLeo - 1 / ((rLeo + rGeo) / 2)))]);
  const gtoPts = sampleOrbitPoints2D(gto, 180);
  drawOrbitPath2D(ctx, gtoPts.pts, cx, cy, kmPerPx, {
    color: '#fbbf24',
    width: 2,
    dashed: true,
    closed: true,
  });

  // Animated progress along GTO/GEO
  const prog = sim.missionAnim.launched ? sim.missionAnim.progress : 0;
  const ang = prog < 0.5 ? prog * 2 * Math.PI : Math.PI + (prog - 0.5) * 2 * Math.PI;
  const satPos =
    prog < 0.5
      ? stateFromElements2D(gto.a, gto.e, 0, ang).pos
      : [rGeo * Math.cos(ang), rGeo * Math.sin(ang)];
  const [sx, sy] = worldToScreen2D(satPos, cx, cy, kmPerPx);
  drawSatelliteMarker(ctx, sx, sy, prog < 0.5 ? 'GTO' : 'GEO');

  // Stacked Δv Budget Bar overlay (bottom-right of canvas)
  const barW = 240;
  const bx = w - barW - 18;
  const by = h - 78;
  const cap = 13.25;
  const scale = barW / 15.0;

  ctx.save();
  ctx.fillStyle = 'rgba(13, 19, 36, 0.9)';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.fillRect(bx - 10, by - 24, barW + 20, 62);
  ctx.strokeRect(bx - 10, by - 24, barW + 20, 62);

  // Segments: Launch (blue), LEO Plane (red), Burn 1 (amber), Burn 2 (green)
  let xCursor = bx;
  const segs = [
    [b.launchDv, '#38bdf8'],
    [b.leoPlaneDv, '#ef4444'],
    [b.burn1Dv, '#fbbf24'],
    [b.burn2Dv, '#22c55e'],
  ];
  for (const [val, color] of segs) {
    const segW = val * scale;
    if (segW > 0.5) {
      ctx.fillStyle = color;
      ctx.fillRect(xCursor, by, segW, 14);
      xCursor += segW;
    }
  }
  // 13.25 cap line
  const capX = bx + cap * scale;
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(capX, by - 4);
  ctx.lineTo(capX, by + 18);
  ctx.stroke();
  ctx.restore();

  drawCanvasLabel(
    ctx,
    `Total Δv: ${b.totalDv.toFixed(2)} / ${cap.toFixed(2)} km/s`,
    bx,
    by - 8,
    b.totalDv <= cap ? '#86efac' : '#fca5a5'
  );
  drawCanvasLabel(ctx, 'Launch | Plane | GTO1 | Apogee2', bx, by + 29, '#94a3b8');
}
