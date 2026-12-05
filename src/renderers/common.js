import { R_EARTH } from '../constants.js';

export function prepareCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(320, Math.round(rect.width));
  const h = Math.max(220, Math.round(rect.height));
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}

export function drawStarfield(ctx, w, h) {
  // Deterministic lightweight starfield using prime hashes
  ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
  for (let i = 0; i < 65; i += 1) {
    const x = ((i * 7919 + 104729) % 1000) * 0.001 * w;
    const y = ((i * 6271 + 43117) % 1000) * 0.001 * h;
    const r = i % 5 === 0 ? 1.4 : 0.8;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawEarthDisc(ctx, cx, cy, pxRadius, earthAngleRad = 0, showAxis = false) {
  if (pxRadius < 4) return;
  // Subtle atmosphere halo
  const halo = ctx.createRadialGradient(cx, cy, pxRadius * 0.92, cx, cy, pxRadius * 1.18);
  halo.addColorStop(0, 'rgba(56, 189, 248, 0.38)');
  halo.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, pxRadius * 1.18, 0, Math.PI * 2);
  ctx.fill();

  // Ocean sphere
  const ocean = ctx.createRadialGradient(
    cx - pxRadius * 0.3,
    cy - pxRadius * 0.3,
    pxRadius * 0.1,
    cx,
    cy,
    pxRadius
  );
  ocean.addColorStop(0, '#1d6fa5');
  ocean.addColorStop(0.7, '#0f4c81');
  ocean.addColorStop(1, '#082544');
  ctx.fillStyle = ocean;
  ctx.beginPath();
  ctx.arc(cx, cy, pxRadius, 0, Math.PI * 2);
  ctx.fill();

  // Subtle rotating meridian / land patches in top-down view
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, pxRadius, 0, Math.PI * 2);
  ctx.clip();

  if (!showAxis) {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    for (let k = 0; k < 4; k += 1) {
      const ang = earthAngleRad + (k * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(ang) * pxRadius, cy - Math.sin(ang) * pxRadius);
      ctx.lineTo(cx + Math.cos(ang) * pxRadius, cy + Math.sin(ang) * pxRadius);
      ctx.stroke();
    }
    // Simple green continent accents rotating with Earth
    ctx.fillStyle = 'rgba(74, 222, 128, 0.26)';
    const patches = [
      [0.35, 0.3, 0.24],
      [2.1, 0.45, 0.22],
      [3.8, 0.28, 0.2],
      [5.2, 0.55, 0.18],
    ];
    for (const [a, d, sz] of patches) {
      const ang = a + earthAngleRad;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * pxRadius * d, cy + Math.sin(ang) * pxRadius * d, pxRadius * sz, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Side-view latitude lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    for (const lat of [-60, -30, 0, 30, 60]) {
      const rad = (lat * Math.PI) / 180;
      const y = cy - Math.sin(rad) * pxRadius;
      const halfW = Math.cos(rad) * pxRadius;
      ctx.beginPath();
      ctx.moveTo(cx - halfW, y);
      ctx.lineTo(cx + halfW, y);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Crisp edge ring
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(cx, cy, pxRadius, 0, Math.PI * 2);
  ctx.stroke();
}

export function drawArrow(ctx, x1, y1, x2, y2, color = '#fb923c', lineWidth = 2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 3) return;
  const ang = Math.atan2(dy, dx);
  const head = Math.min(9, len * 0.35);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(ang - 0.45), y2 - head * Math.sin(ang - 0.45));
  ctx.lineTo(x2 - head * Math.cos(ang + 0.45), y2 - head * Math.sin(ang + 0.45));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawSatelliteMarker(ctx, x, y, label = '') {
  ctx.save();
  ctx.fillStyle = '#38bdf8';
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x, y, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (label) {
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(label, x + 9, y + 4);
  }
  ctx.restore();
}

export function drawCanvasLabel(ctx, text, x, y, color = '#cbd5e1', align = 'left') {
  ctx.save();
  ctx.font = '600 11px ui-monospace, monospace';
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function formatScaleText(kmPerPixel) {
  const barPx = 80;
  const rawKm = barPx * kmPerPixel;
  if (rawKm >= 10000) return `${(Math.round(rawKm / 1000) * 1000).toLocaleString()} km / bar`;
  if (rawKm >= 1000) return `${(Math.round(rawKm / 100) * 100).toLocaleString()} km / bar`;
  return `${(Math.round(rawKm / 50) * 50).toLocaleString()} km / bar`;
}

export function worldToScreen2D(posKm, cx, cy, kmPerPx) {
  return [cx + posKm[0] / kmPerPx, cy - posKm[1] / kmPerPx];
}

export function drawOrbitPath2D(ctx, ptsKm, cx, cy, kmPerPx, style) {
  if (!ptsKm || ptsKm.length < 2) return;
  const { color = '#38bdf8', width = 2, dashed = false, closed = true } = style;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  if (dashed) ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ptsKm.forEach((p, idx) => {
    const [sx, sy] = worldToScreen2D(p, cx, cy, kmPerPx);
    if (idx === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  });
  if (closed) ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

export function earthKmRadius() {
  return R_EARTH;
}
