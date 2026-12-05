import { R_EARTH, VAN_ALLEN_BELTS } from '../constants.js';
import {
  coverageFootprint,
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

export function renderSideView(ctx, w, h, sim, lesson) {
  drawStarfield(ctx, w, h);

  if (lesson.id === 7) {
    return renderLesson7(ctx, w, h, sim);
  }
  if (lesson.id === 9) {
    return renderLesson9(ctx, w, h, sim);
  }
  return renderLesson13(ctx, w, h, sim);
}

function renderLesson7(ctx, w, h, sim) {
  const cx = w * 0.5;
  const cy = h * 0.52;
  const rOrbitKm = R_EARTH + 2200;
  const kmPerPx = (rOrbitKm * 1.38) / (Math.min(w, h) * 0.45);
  const earthPx = R_EARTH / kmPerPx;
  const orbitPx = rOrbitKm / kmPerPx;
  const incRad = (sim.params.inclination * Math.PI) / 180;
  const maxLatRad = Math.min(incRad, Math.PI - incRad);

  // Swept latitude band shading on Earth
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

  // North-South spin axis
  ctx.save();
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.5)';
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(cx, cy - earthPx * 1.38);
  ctx.lineTo(cx, cy + earthPx * 1.38);
  ctx.stroke();

  // Horizontal Equator reference plane
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(cx - orbitPx * 1.15, cy);
  ctx.lineTo(cx + orbitPx * 1.15, cy);
  ctx.stroke();
  ctx.restore();

  drawCanvasLabel(ctx, 'N Pole (+90°)', cx + 6, cy - earthPx * 1.32, '#cbd5e1');
  drawCanvasLabel(ctx, 'S Pole (-90°)', cx + 6, cy + earthPx * 1.34, '#cbd5e1');
  drawCanvasLabel(ctx, 'Equatorial Plane (0°)', cx + orbitPx * 0.68, cy - 8, '#94a3b8');

  // Inclination angle arc
  if (sim.params.inclination > 2) {
    ctx.save();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, earthPx * 1.25, 0, -incRad, true);
    ctx.stroke();
    ctx.restore();
    drawCanvasLabel(
      ctx,
      `i = ${sim.params.inclination.toFixed(0)}°`,
      cx + earthPx * 1.3,
      cy - earthPx * 0.35,
      '#fde68a'
    );
  }

  // Tilted orbital plane line + slight perspective ellipse
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-incRad);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, orbitPx, orbitPx * 0.16, 0, 0, Math.PI * 2);
  ctx.stroke();

  const sx = Math.cos(sim.theta) * orbitPx;
  const sy = Math.sin(sim.theta) * orbitPx * 0.16;
  ctx.restore();

  // Convert local rotated point back to screen coords for crisp marker
  const cosI = Math.cos(-incRad);
  const sinI = Math.sin(-incRad);
  const satX = cx + (sx * cosI - sy * sinI);
  const satY = cy + (sx * sinI + sy * cosI);
  drawSatelliteMarker(ctx, satX, satY);

  return formatScaleText(kmPerPx);
}

function renderLesson9(ctx, w, h, sim) {
  const isMol = sim.params.explorerMode === 'molniya';
  const cx = w * 0.48;
  const cy = isMol ? h * 0.72 : h * 0.52;

  if (!isMol) {
    // SSO Mode: Show sunlight rays + slightly retrograde 97.8° plane tracking Sun
    const kmPerPx = 11000 / (Math.min(w, h) * 0.42);
    const earthPx = R_EARTH / kmPerPx;
    const orbitPx = (R_EARTH + 600) / kmPerPx;

    // Sun arrows from left
    for (let k = -2; k <= 2; k += 1) {
      const y = cy + k * 34;
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(42, y);
      ctx.lineTo(cx - earthPx * 1.35, y);
      ctx.stroke();
      ctx.restore();
    }
    drawCanvasLabel(ctx, 'Sunlight →', 44, cy - 86, '#fde68a');

    drawEarthDisc(ctx, cx, cy, earthPx, sim.earthAngle, true);

    // Night shadow right half
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, earthPx, -Math.PI / 2, Math.PI / 2);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.5)';
    ctx.fill();
    ctx.restore();

    const incRad = (sim.params.inclination * Math.PI) / 180;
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
    const drift = j2NodalDriftDegPerDay(600, 0, sim.params.inclination);
    drawCanvasLabel(
      ctx,
      `Nodal Drift: ${drift >= 0 ? '+' : ''}${drift.toFixed(2)}°/day (Target: +0.99°/day)`,
      cx,
      cy + earthPx * 1.55,
      Math.abs(drift - 0.986) < 0.15 ? '#86efac' : '#fde68a',
      'center'
    );
    return formatScaleText(kmPerPx);
  }

  // Molniya Mode: Perigee 600 km south, Apogee stretched northward at inclination i
  const hp = 600;
  const ha = sim.params.apogeeAlt;
  const rp = R_EARTH + hp;
  const ra = R_EARTH + ha;
  const a = (rp + ra) / 2;
  const e = (ra - rp) / (ra + rp);
  const kmPerPx = Math.max(22000, ra * 1.25) / (h * 0.65);
  const earthPx = R_EARTH / kmPerPx;

  drawEarthDisc(ctx, cx, cy, earthPx, sim.earthAngle, true);

  // Northern hemisphere > 45° N highlight zone
  ctx.save();
  ctx.strokeStyle = 'rgba(34, 197, 94, 0.35)';
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(cx - 220, cy - earthPx * Math.sin((45 * Math.PI) / 180));
  ctx.lineTo(cx + 220, cy - earthPx * Math.sin((45 * Math.PI) / 180));
  ctx.stroke();
  ctx.restore();
  drawCanvasLabel(ctx, 'Arctic Dwell Zone (>45° N)', cx + earthPx + 14, cy - earthPx * 0.72, '#86efac');

  // Tilt apogee upward by inclination i (90° = straight up over pole, 63.4° = tilted)
  const incRad = (sim.params.inclination * Math.PI) / 180;
  const omegaScreen = incRad; // +90° points up in canvas coords

  ctx.save();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let k = 0; k <= 180; k += 1) {
    const nu = (k / 180) * 2 * Math.PI;
    const st = stateFromElements2D(a, e, omegaScreen - Math.PI, nu);
    const sx = cx + st.pos[0] / kmPerPx;
    const sy = cy - st.pos[1] / kmPerPx;
    if (k === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  const satSt = stateFromElements2D(a, e, omegaScreen - Math.PI, sim.ellip4Angle);
  drawSatelliteMarker(ctx, cx + satSt.pos[0] / kmPerPx, cy - satSt.pos[1] / kmPerPx, 'Molniya');

  const dwell = molniyaNorthernDwellPct(hp, ha, sim.params.inclination, 45, 270);
  drawCanvasLabel(
    ctx,
    `Northern Dwell (>45° N): ${dwell.toFixed(1)}% of orbit`,
    cx,
    34,
    dwell >= 65 ? '#86efac' : '#fde68a',
    'center'
  );
  return formatScaleText(kmPerPx);
}

function renderLesson13(ctx, w, h, sim) {
  const cx = w * 0.34;
  const cy = h * 0.52;
  const alt = sim.params.altitude;
  const ecc = sim.params.eccentricity;
  const inc = sim.params.inclination;
  const rp = R_EARTH + alt * (1 - ecc);
  const ra = R_EARTH + alt * (1 + ecc * 1.4);
  const maxViewKm = Math.max(30000, ra * 1.25);
  const kmPerPx = maxViewKm / (Math.min(w * 0.58, h) * 0.45);
  const earthPx = R_EARTH / kmPerPx;

  // Draw Van Allen radiation belts
  for (const belt of VAN_ALLEN_BELTS) {
    const rIn = (R_EARTH + belt.minAltKm) / kmPerPx;
    const rOut = (R_EARTH + belt.maxAltKm) / kmPerPx;
    ctx.save();
    ctx.strokeStyle = belt.color;
    ctx.lineWidth = Math.max(2, rOut - rIn);
    ctx.beginPath();
    ctx.arc(cx, cy, (rIn + rOut) / 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawEarthDisc(ctx, cx, cy, earthPx, sim.earthAngle, true);

  // Orbit ellipse tilted by inclination
  const a = (rp + ra) / 2;
  const eReal = (ra - rp) / (ra + rp);
  const incRad = (inc * Math.PI) / 180;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-incRad);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(-((ra - rp) / 2) / kmPerPx, 0, a / kmPerPx, (a * Math.sqrt(1 - eReal * eReal) * 0.25) / kmPerPx, 0, 0, Math.PI * 2);
  ctx.stroke();
  const satX = Math.cos(sim.theta) * (a / kmPerPx) - ((ra - rp) / 2) / kmPerPx;
  const satY = Math.sin(sim.theta) * ((a * Math.sqrt(1 - eReal * eReal) * 0.25) / kmPerPx);
  ctx.restore();

  const cosI = Math.cos(-incRad);
  const sinI = Math.sin(-incRad);
  drawSatelliteMarker(ctx, cx + satX * cosI - satY * sinI, cy + satX * sinI + satY * cosI);
  drawCanvasLabel(ctx, 'Van Allen Belts (Hazard)', cx, cy + (R_EARTH + 25000) / kmPerPx + 14, '#fca5a5', 'center');

  // Right-side Live Mission Scorecard Panel
  const panelX = w * 0.65;
  const panelW = Math.min(280, w * 0.31);
  const panelY = 74;
  const cov = coverageFootprint(alt);
  const resScore = Math.max(5, Math.min(100, Math.round(100 * Math.exp(-(alt - 400) / 3500))));
  const latScore = Math.max(5, Math.min(100, Math.round(100 - cov.roundTripLatencyMs / 2.6)));
  const globalCov = Math.round((Math.min(inc, 180 - inc) / 90) * 100);
  const ssoScore = Math.max(10, Math.round(100 - Math.abs(inc - 98) * 3.5 - ecc * 80));

  ctx.save();
  ctx.fillStyle = 'rgba(13, 19, 36, 0.88)';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
  ctx.fillRect(panelX, panelY, panelW, 192);
  ctx.strokeRect(panelX, panelY, panelW, 192);
  ctx.restore();

  drawCanvasLabel(ctx, 'MISSION SCORECARD', panelX + 12, panelY + 20, '#38bdf8');
  const bars = [
    ['Optical Resolution', resScore, '#38bdf8'],
    ['Low Signal Latency', latScore, '#a78bfa'],
    ['Polar Lat Coverage', globalCov, '#fbbf24'],
    ['Sun-Sync Lighting', ssoScore, '#22c55e'],
  ];
  bars.forEach(([label, val, color], idx) => {
    const by = panelY + 42 + idx * 36;
    drawCanvasLabel(ctx, `${label}: ${val}%`, panelX + 12, by, '#cbd5e1');
    ctx.save();
    ctx.fillStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.fillRect(panelX + 12, by + 6, panelW - 24, 8);
    ctx.fillStyle = color;
    ctx.fillRect(panelX + 12, by + 6, ((panelW - 24) * val) / 100, 8);
    ctx.restore();
  });

  return formatScaleText(kmPerPx);
}
