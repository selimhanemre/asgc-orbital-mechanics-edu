import { R_EARTH } from '../constants.js';
import {
  j2NodalDriftDegPerDay,
  molniyaNorthernDwellPct,
  stateFromElements2D,
} from '../physics.js';
import {
  drawCanvasLabel,
  drawEarthDisc,
  drawSatelliteMarker,
  drawStarfield,
  formatScaleText,
} from './common.js';

const DEG2RAD = Math.PI / 180;

export function renderSideView(ctx, w, h, sim, lesson) {
  drawStarfield(ctx, w, h);

  if (lesson.id === 7) {
    return renderLesson7(ctx, w, h, sim);
  }
  if (lesson.id === 8) {
    return renderLesson8(ctx, w, h, sim);
  }
  return renderLesson9(ctx, w, h, sim);
}

function renderLesson7(ctx, w, h, sim) {
  const cx = w * 0.5;
  const cy = h * 0.52;
  const rOrbitKm = R_EARTH + sim.params.altitude;
  // Keep Earth comfortably sized (≥ ~48px radius even at 25,000 km)
  const viewKm = Math.max(13000, R_EARTH + sim.params.altitude * 1.15);
  const kmPerPx = viewKm / (Math.min(w, h) * 0.44);
  const earthPx = R_EARTH / kmPerPx;
  const orbitPx = rOrbitKm / kmPerPx;
  const incRad = sim.params.inclination * DEG2RAD;
  const maxLatRad = Math.min(incRad, Math.PI - incRad);

  if (sim.params.showLatBand && maxLatRad > 0.01) {
    ctx.save();
    ctx.fillStyle = 'rgba(34, 197, 94, 0.22)';
    const bandTop = cy - Math.sin(maxLatRad) * earthPx;
    const bandBot = cy + Math.sin(maxLatRad) * earthPx;
    ctx.beginPath();
    ctx.arc(cx, cy, earthPx, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillRect(cx - earthPx, bandTop, earthPx * 2, bandBot - bandTop);
    ctx.restore();
  }

  drawEarthDisc(ctx, cx, cy, earthPx, sim.earthAngle, true);

  ctx.save();
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.45)';
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(cx, cy - earthPx * 1.45);
  ctx.lineTo(cx, cy + earthPx * 1.45);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(cx - Math.max(orbitPx, earthPx * 1.6) * 1.08, cy);
  ctx.lineTo(cx + Math.max(orbitPx, earthPx * 1.6) * 1.08, cy);
  ctx.stroke();
  ctx.restore();

  drawCanvasLabel(ctx, 'N Pole (+90°)', cx + 6, cy - earthPx * 1.38, '#cbd5e1');
  drawCanvasLabel(ctx, 'S Pole (-90°)', cx + 6, cy + earthPx * 1.42, '#cbd5e1');

  if (sim.params.inclination > 2) {
    ctx.save();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, earthPx * 1.24, 0, -incRad, true);
    ctx.stroke();
    ctx.restore();
    drawCanvasLabel(
      ctx,
      `i = ${sim.params.inclination.toFixed(0)}°`,
      cx + earthPx * 1.28,
      cy - earthPx * 0.35,
      '#fde68a'
    );
  }

  // Tilted 3D perspective orbital ring
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-incRad);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, orbitPx, orbitPx * 0.18, 0, 0, Math.PI * 2);
  ctx.stroke();
  const sx = Math.cos(sim.theta) * orbitPx;
  const sy = Math.sin(sim.theta) * orbitPx * 0.18;
  ctx.restore();

  const cosI = Math.cos(-incRad);
  const sinI = Math.sin(-incRad);
  drawSatelliteMarker(ctx, cx + sx * cosI - sy * sinI, cy + sx * sinI + sy * cosI);

  return formatScaleText(kmPerPx);
}

function renderLesson8(ctx, w, h, sim) {
  const cx = w * 0.52;
  const cy = h * 0.52;
  const kmPerPx = 10800 / (Math.min(w, h) * 0.42);
  const earthPx = R_EARTH / kmPerPx;
  const orbitPx = (R_EARTH + sim.params.altitude) / kmPerPx;

  // Sunlight arrows from the left
  for (let k = -2; k <= 2; k += 1) {
    const y = cy + k * 34;
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(46, y);
    ctx.lineTo(cx - earthPx * 1.35, y);
    ctx.stroke();
    ctx.restore();
  }
  drawCanvasLabel(ctx, 'Sunlight →', 48, cy - 86, '#fde68a');

  drawEarthDisc(ctx, cx, cy, earthPx, sim.earthAngle, true);

  // Night shadow right hemisphere
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, earthPx, -Math.PI / 2, Math.PI / 2);
  ctx.fillStyle = 'rgba(2, 6, 23, 0.5)';
  ctx.fill();
  ctx.restore();

  // Equator & N/S axis
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(cx - orbitPx * 1.25, cy);
  ctx.lineTo(cx + orbitPx * 1.25, cy);
  ctx.stroke();
  ctx.restore();

  const incRad = sim.params.inclination * DEG2RAD;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-incRad);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, orbitPx, orbitPx * 0.24, 0, 0, Math.PI * 2);
  ctx.stroke();
  const sx = Math.cos(sim.theta) * orbitPx;
  const sy = Math.sin(sim.theta) * orbitPx * 0.24;
  ctx.restore();

  const cosI = Math.cos(-incRad);
  const sinI = Math.sin(-incRad);
  drawSatelliteMarker(ctx, cx + sx * cosI - sy * sinI, cy + sx * sinI + sy * cosI, 'SSO');

  const drift = j2NodalDriftDegPerDay(sim.params.altitude, 0, sim.params.inclination);
  drawCanvasLabel(
    ctx,
    `J₂ Nodal Drift: ${drift >= 0 ? '+' : ''}${drift.toFixed(2)}°/day (Target: +0.99°/day)`,
    cx,
    cy + earthPx * 1.56,
    Math.abs(drift - 0.9856) <= 0.05 ? '#86efac' : '#fde68a',
    'center'
  );
  return formatScaleText(kmPerPx);
}

/**
 * Lesson 9: Molniya Orbit rendered in Lesson 7's tilted 3D-side ring style with real eccentricity!
 */
function renderLesson9(ctx, w, h, sim) {
  const hp = 600;
  const e = sim.params.eccentricity;
  const rp = R_EARTH + hp;
  const ra = rp * ((1 + e) / (1 - e));
  const ha = ra - R_EARTH;
  const a = (rp + ra) / 2;

  // Dynamic center shift so high apogees fit cleanly while Earth stays large
  const cx = w * 0.5;
  const cy = h * (0.52 + e * 0.28);
  const topSpaceKm = ra * Math.sin(Math.max(0.25, sim.params.inclination * DEG2RAD)) + 3000;
  const maxSpanKm = Math.max(13000, topSpaceKm);
  const kmPerPx = maxSpanKm / Math.max(140, cy - 52);
  const earthPx = Math.max(32, R_EARTH / kmPerPx);

  drawEarthDisc(ctx, cx, cy, earthPx, sim.earthAngle, true);

  // Equatorial reference & North-South spin axis
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(cx - earthPx * 2.1, cy);
  ctx.lineTo(cx + earthPx * 2.1, cy);
  ctx.moveTo(cx, cy - earthPx * 1.45);
  ctx.lineTo(cx, cy + earthPx * 1.45);
  ctx.stroke();

  // Arctic >45° N latitude band on Earth
  ctx.strokeStyle = 'rgba(34, 197, 94, 0.65)';
  const y45 = cy - Math.sin(45 * DEG2RAD) * earthPx;
  ctx.beginPath();
  ctx.moveTo(cx - earthPx * 1.3, y45);
  ctx.lineTo(cx + earthPx * 1.3, y45);
  ctx.stroke();
  ctx.restore();
  drawCanvasLabel(ctx, 'Arctic >45° N', cx + earthPx * 1.35, y45 + 4, '#86efac');

  // Project eccentric Molniya ellipse in L7's tilted 3D-side style
  const incRad = sim.params.inclination * DEG2RAD;
  const yawRad = 18 * DEG2RAD; // subtle depth tilt matching L7's 3D ellipse perspective
  const projectMolniyaPoint = (nuRad) => {
    const p = a * (1 - e * e);
    const r = p / (1 + e * Math.cos(nuRad));
    // argPerigee = 270 deg => u = nu - PI/2; at apogee (nu=PI), u = +PI/2 (Northern peak)
    const u = nuRad - Math.PI / 2;
    const xOrb = r * Math.cos(u);
    const yOrb = r * Math.sin(u);
    const x3 = xOrb;
    const y3 = yOrb * Math.sin(incRad);
    const z3 = -yOrb * Math.cos(incRad);

    const sx = cx + (x3 * Math.cos(yawRad) + z3 * Math.sin(yawRad)) / kmPerPx;
    const sy = cy - y3 / kmPerPx;
    const depth = -x3 * Math.sin(yawRad) + z3 * Math.cos(yawRad);
    return { sx, sy, depth };
  };

  ctx.save();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let k = 0; k <= 180; k += 1) {
    const nu = (k / 180) * 2 * Math.PI;
    const pt = projectMolniyaPoint(nu);
    if (k === 0) ctx.moveTo(pt.sx, pt.sy);
    else ctx.lineTo(pt.sx, pt.sy);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  const satPt = projectMolniyaPoint(sim.ellip4Angle);
  drawSatelliteMarker(ctx, satPt.sx, satPt.sy, 'Molniya');

  const dwell = molniyaNorthernDwellPct(hp, ha, sim.params.inclination, 45, 270);
  drawCanvasLabel(
    ctx,
    `Northern Dwell (>45° N): ${dwell.toFixed(1)}% · i = ${sim.params.inclination.toFixed(1)}°`,
    cx,
    cy + earthPx * 1.65,
    dwell >= 65 && Math.abs(sim.params.inclination - 63.4) <= 2.5 ? '#86efac' : '#fde68a',
    'center'
  );

  return formatScaleText(kmPerPx);
}
