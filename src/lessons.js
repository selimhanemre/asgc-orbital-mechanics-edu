import {
  GEO_ALT_KM,
  LAUNCH_SITES,
  MISSION_BRIEFS,
  MU_EARTH,
  R_EARTH,
  T_SIDEREAL,
} from './constants.js';
import {
  signedAngleDiffDeg,
  circularSpeed,
  classifyInclination,
  classifyOrbitRegime,
  computeAscNodeFromLaunch,
  computeEquatorialLaunchOutcome,
  computeMissionBudget,
  coverageFootprint,
  escapeSpeed,
  formatDuration,
  formatLatDeg,
  gravityAccelMps2,
  gravityFractionSurface,
  hohmannDeltaV,
  isGeoGulfAligned,
  isGeoLockedOrbit,
  isMolniyaUsRussiaAligned,
  j2NodalDriftDegPerDay,
  launchInclinationDeg,
  launchPlaneErrorDeg,
  launchSpinAssist,
  molniyaNorthernDwellPct,
  orbitFromState2D,
  orbitalPeriod,
  planeAngleDiffDeg,
  planeChangeDeltaV,
  predictApogeeSubpoints,
  stateFromElements2D,
  subsatelliteLatLon,
} from './physics.js';
import { LESSON_SLIDES } from './slides.js';

export const MODULES = [
  { id: 1, title: 'M1: Circular Orbits' },
  { id: 2, title: 'M2: Ellipses & Transfers' },
  { id: 3, title: 'M3: Orbital Planes & Orbits' },
  { id: 4, title: 'M4: Launch & Δv Planning' },
  { id: 5, title: 'M5: Launch Missions' },
];

function missionControls(lessonId) {
  const brief = MISSION_BRIEFS[lessonId];
  const base = [
    {
      type: 'select',
      key: 'siteId',
      label: 'Launch Site',
      options: LAUNCH_SITES.map((s) => ({ value: s.id, label: `${s.shortName} (${s.latDeg}° N)` })),
      showWhen: 'prelaunch',
    },
    {
      type: 'range',
      key: 'azimuth',
      label: 'Azimuth β',
      min: 0,
      max: 360,
      step: 0.5,
      unit: '°',
      showWhen: 'prelaunch',
    },
    {
      type: 'range',
      key: 'parkingAlt',
      label: 'Parking Alt',
      min: 200,
      max: 600,
      step: 25,
      unit: 'km',
      showWhen: 'prelaunch',
    },
  ];
  if (brief.requiresWindow) {
    base.push({
      type: 'range',
      key: 'scrubHours',
      label: 'Launch Window Clock',
      min: 0,
      max: 24,
      step: 0.1,
      unit: 'hrs',
      showWhen: 'prelaunch',
    });
  }
  base.push(
    { type: 'button', action: 'missionLaunch', label: 'Launch Rocket', variant: 'primary', showWhen: 'prelaunch' },
    { type: 'range', key: 'plannedDv', label: 'Planned Δv', min: -2.5, max: 3.0, step: 0.01, unit: 'km/s', showWhen: 'inorbit' },
    { type: 'range', key: 'deltaInc', label: 'Plane Δi', min: -60, max: 60, step: 0.2, unit: '°', showWhen: 'inorbit' },
    { type: 'button', action: 'missionWarpApsis', label: 'Warp to Apsis', variant: 'secondary', showWhen: 'inorbit' },
    { type: 'button', action: 'missionFireBurn', label: 'Fire Burn', variant: 'primary', showWhen: 'inorbit' },
    { type: 'button', action: 'missionResetLaunch', label: 'Re-launch', variant: 'secondary', showWhen: 'inorbit' }
  );
  return base;
}

function missionTelemetry(lessonId, sim) {
  const brief = MISSION_BRIEFS[lessonId];
  const m = sim.mission;
  const earthRotDeg = (sim.earthAngle * 180) / Math.PI;
  if (!m.launched) {
    const site = LAUNCH_SITES.find((s) => s.id === sim.params.siteId) || LAUNCH_SITES[0];
    const inc = launchInclinationDeg(site.latDeg, sim.params.azimuth);
    const assist = launchSpinAssist(site.latDeg, sim.params.azimuth);
    const estLaunch = circularSpeed(R_EARTH + sim.params.parkingAlt) + 1.5 - assist;
    const pills = [
      { label: 'Predicted Inc', value: `${inc.toFixed(1)}°` },
      { label: 'Est. Launch Δv', value: `${estLaunch.toFixed(2)} / ${brief.maxTotalDv.toFixed(2)} km/s` },
    ];
    if (brief.requiresWindow) {
      const err = launchPlaneErrorDeg(site.latDeg, site.lonDeg + earthRotDeg, sim.params.azimuth, 51.6, 0);
      pills.push({ label: 'Window Error', value: err <= 2.5 ? `${err.toFixed(1)}° (OPEN)` : `${err.toFixed(1)}° (WAIT)` });
    } else {
      pills.push({ label: 'Spin Assist', value: `${assist >= 0 ? '+' : ''}${assist.toFixed(3)} km/s` });
    }
    return pills;
  }
  const orbit = orbitFromState2D(m.sat.pos, m.sat.vel);
  const pills = [
    { label: 'Perigee × Apogee', value: `${Math.round(orbit.hp).toLocaleString()} × ${Number.isFinite(orbit.ha) ? Math.round(orbit.ha).toLocaleString() : '∞'} km` },
    { label: 'Inc / Ecc', value: `${m.incDeg.toFixed(1)}° · e=${orbit.e.toFixed(2)}` },
    { label: 'Total Δv / Cap', value: `${m.totalDv.toFixed(2)} / ${brief.maxTotalDv.toFixed(2)} km/s` },
  ];
  if (brief.requiresWindow) {
    const err = planeAngleDiffDeg(m.incDeg, m.raanDeg, 51.6, 0);
    pills.push({ label: 'Plane Error', value: `${err.toFixed(1)}°` });
  } else if (brief.targetLonMin !== undefined) {
    const sub = subsatelliteLatLon(m.sat.pos, m.incDeg, m.raanDeg, earthRotDeg);
    const locked = isGeoLockedOrbit(orbit, m.incDeg);
    const okGulf = locked && isGeoGulfAligned(sub.lonDeg);
    pills.push({
      label: 'Sub-Lon (Gulf)',
      value: `${sub.lonDeg >= 0 ? `${sub.lonDeg.toFixed(0)}°E` : `${Math.abs(sub.lonDeg).toFixed(0)}°W`}${okGulf ? ' ✓' : ''}`,
    });
  } else if (brief.russiaLonRange) {
    const pred = predictApogeeSubpoints(m.sat.pos, m.sat.vel, m.incDeg, m.raanDeg, earthRotDeg);
    const okUsRu = pred && isMolniyaUsRussiaAligned(pred);
    pills.push({
      label: 'Apogees (US/RU)',
      value: pred ? `${formatLatDeg(pred.apogeeLatDeg, 0)}${okUsRu ? ' ✓' : ''}` : 'Escape',
    });
  }
  return pills;
}

function missionMath(lessonId, sim) {
  const brief = MISSION_BRIEFS[lessonId];
  const m = sim.mission;
  if (!m.launched) {
    const site = LAUNCH_SITES.find((s) => s.id === sim.params.siteId) || LAUNCH_SITES[0];
    const inc = launchInclinationDeg(site.latDeg, sim.params.azimuth);
    return `
      <p><strong>Mission Target:</strong> ${brief.summary}</p>
      <p><strong>Launch formula:</strong> cos(i) = cos(${site.latDeg}°)·sin(${sim.params.azimuth}°) → <strong>i = ${inc.toFixed(1)}°</strong></p>
      <p><strong>Combined burn:</strong> Δv = √(v₁² + v₂² − 2v₁v₂cosΔi) · Cap = ${brief.maxTotalDv.toFixed(2)} km/s</p>
    `;
  }
  const orbit = orbitFromState2D(m.sat.pos, m.sat.vel);
  const vc = circularSpeed(orbit.r);
  const earthRotDeg = (sim.earthAngle * 180) / Math.PI;
  let extra = `<strong>Δv spent:</strong> ${m.totalDv.toFixed(2)} / ${brief.maxTotalDv.toFixed(2)} km/s (μ = 398,600.44 km³/s²)`;
  if (brief.targetLonMin !== undefined) {
    const sub = subsatelliteLatLon(m.sat.pos, m.incDeg, m.raanDeg, earthRotDeg);
    extra = `<strong>Station Lon:</strong> ${sub.lonDeg.toFixed(1)}° (Target: −105° to −75° Gulf) · <strong>Δv:</strong> ${m.totalDv.toFixed(2)} km/s`;
  } else if (brief.russiaLonRange) {
    const pred = predictApogeeSubpoints(m.sat.pos, m.sat.vel, m.incDeg, m.raanDeg, earthRotDeg);
    if (pred) {
      extra = `<strong>Apogee Lat:</strong> ${formatLatDeg(pred.apogeeLatDeg, 1)} · <strong>A₁/A₂ Lon:</strong> ${pred.lon1Deg.toFixed(0)}° / ${pred.lon2Deg.toFixed(0)}° (US & RU)`;
    }
  }
  return `
    <p><strong>Live orbit:</strong> a = ${Number.isFinite(orbit.a) ? Math.round(orbit.a).toLocaleString() : '∞'} km · v = ${orbit.v.toFixed(2)} km/s (v<sub>c</sub> = ${vc.toFixed(2)} km/s)</p>
    <p><strong>Period:</strong> ${formatDuration(orbit.period)} · <strong>Inclination:</strong> ${m.incDeg.toFixed(1)}°</p>
    <p>${extra}</p>
  `;
}

export const LESSONS = [
  {
    id: 1,
    moduleId: 1,
    shortTitle: '1. Falling Around Earth',
    title: 'L1: Falling Around the Earth (Newton’s Cannonball)',
    viewType: 'topdown',
    warps: [60, 600],
    defaultWarp: 600,
    slides: LESSON_SLIDES[1],
    legend: [
      { kind: 'line', color: '#38bdf8', label: 'Active Path' },
      { kind: 'line', color: 'rgba(148, 163, 184, 0.55)', label: 'Previous Shots' },
      { kind: 'arrow', color: '#fbbf24', label: 'Velocity' },
      { kind: 'arrow', color: '#f87171', label: 'Gravity (Accel)' },
    ],
    reading:
      'Gravity doesn’t disappear in space—it curves a probe’s path as it flies sideways. Set the Launch Speed slider on the 2,000 km tower and click Fire Probe to see slow speeds crash (< 6.41 km/s), balanced speeds orbit, and very fast speeds escape (≥ 9.75 km/s).',
    defaultParams: { launchSpeed: 4.5 },
    controls: [
      { type: 'range', key: 'launchSpeed', label: 'Launch Speed', min: 2.0, max: 11.0, step: 0.05, unit: 'km/s' },
      { type: 'button', action: 'fireProbe', label: 'Fire Probe', variant: 'primary' },
      { type: 'button', action: 'clearTrails', label: 'Clear Trails', variant: 'secondary' },
    ],
    getTelemetry(sim) {
      const c = sim.cannon;
      const orbit = c.launched ? orbitFromState2D(c.pos, c.vel) : null;
      const alt = c.launched ? Math.max(0, Math.hypot(c.pos[0], c.pos[1]) - R_EARTH) : 2000;
      const outcome = !c.launched
        ? 'Ready on Tower'
        : c.impacted
          ? 'Suborbital Impact'
          : c.escaped
            ? 'Escape'
            : orbit.e < 0.03
              ? 'Near-Circular'
              : 'Bound Ellipse';
      return [
        { label: 'Launch Speed', value: `${(c.launched ? c.launchSpeedUsed : sim.params.launchSpeed).toFixed(2)} km/s` },
        { label: 'Altitude', value: `${Math.round(alt).toLocaleString()} km` },
        { label: 'Outcome', value: outcome },
      ];
    },
    getMath(sim) {
      const r = R_EARTH + 2000;
      const g = gravityAccelMps2(r);
      const vc = circularSpeed(r);
      const ve = escapeSpeed(r);
      return `
        <p><strong>Constants:</strong> μ = GM<sub>Earth</sub> = <strong>398,600.44 km³/s²</strong> · Surface g₀ = μ/R<sub>E</sub>² = <strong>9.80 m/s²</strong> (~9.81 avg)</p>
        <p><strong>At tower (r = ${Math.round(r).toLocaleString()} km):</strong> g(r) = μ/r² = <strong>${g.toFixed(2)} m/s²</strong> (${(gravityFractionSurface(r) * 100).toFixed(0)}% of g₀)</p>
        <p><strong>Circular:</strong> v<sub>c</sub> = √(μ/r) = <strong>${vc.toFixed(2)} km/s</strong> · <strong>Escape:</strong> v<sub>esc</sub> = √2·v<sub>c</sub> = <strong>${ve.toFixed(2)} km/s</strong></p>
      `;
    },
  },
  {
    id: 2,
    moduleId: 1,
    shortTitle: '2. Size, Speed & Period',
    title: 'L2: Orbit Size, Speed & Period',
    viewType: 'topdown',
    warps: [60, 600, 3600],
    defaultWarp: 3600,
    slides: LESSON_SLIDES[2],
    legend: [
      { kind: 'line', color: '#38bdf8', label: 'Your Orbit' },
      { kind: 'dashed', color: '#fbbf24', label: 'Diameter (D)' },
      { kind: 'dashed', color: '#94a3b8', label: '400 km Pace Sat' },
      { kind: 'arrow', color: '#fbbf24', label: 'Velocity' },
    ],
    reading:
      'Moving to a larger orbit affects lap time twice: circumference (2πr) grows longer AND weaker gravity means slower circular speed! Use the Orbit Altitude slider and watch the 400 km Pace Satellite lap higher orbits as you tune for a 12.0-hour period.',
    defaultParams: { altitude: 4000, showPaceLeo: true },
    controls: [
      { type: 'range', key: 'altitude', label: 'Orbit Altitude', min: 300, max: 36000, step: 100, unit: 'km' },
      { type: 'toggle', key: 'showPaceLeo', label: 'Show 400 km Pace Satellite' },
    ],
    getTelemetry(sim) {
      const r = R_EARTH + sim.params.altitude;
      const v = circularSpeed(r);
      const T = orbitalPeriod(r);
      return [
        { label: 'Diameter D', value: `${Math.round(2 * r).toLocaleString()} km` },
        { label: 'Circular Speed', value: `${v.toFixed(2)} km/s` },
        { label: 'Orbital Period', value: formatDuration(T) },
        { label: 'Gravity', value: `${(gravityFractionSurface(r) * 100).toFixed(1)}% g₀` },
      ];
    },
    getMath(sim) {
      const r = R_EARTH + sim.params.altitude;
      const v = circularSpeed(r);
      const T = orbitalPeriod(r);
      return `
        <p><strong>Circular Speed:</strong> v<sub>c</sub> = √(μ/r) = √(398,600.4 / ${Math.round(r).toLocaleString()}) = <strong>${v.toFixed(2)} km/s</strong></p>
        <p><strong>Kepler’s 3rd Law:</strong> T = 2π√(r³/μ) = <strong>${formatDuration(T)}</strong> (${(T / 3600).toFixed(2)} hrs)</p>
        <p><em>Takeaway:</em> μ = GM<sub>Earth</sub> controls both speed (∝ 1/√r) and period (∝ r<sup>1.5</sup>).</p>
      `;
    },
  },
  {
    id: 3,
    moduleId: 1,
    shortTitle: '3. LEO, MEO & GEO',
    title: 'L3: Orbit Regimes — LEO, MEO & GEO',
    viewType: 'topdown',
    warps: [600, 3600, 14400],
    defaultWarp: 3600,
    slides: LESSON_SLIDES[3],
    legend: [
      { kind: 'line', color: '#38bdf8', label: 'Satellite Orbit' },
      { kind: 'dot', color: '#ef4444', label: 'Ground Station' },
      { kind: 'dashed', color: '#22c55e', label: 'GEO Slot (±45°)' },
      { kind: 'line', color: 'rgba(56, 189, 248, 0.5)', label: 'Coverage Cone' },
    ],
    reading:
      'Altitude defines a satellite’s mission: LEO (400 km) offers crisp detail and tiny lag; MEO (20,200 km) sees wide swaths; GEO (35,786 km) matches Earth’s spin! Use LEO or MEO to swing around to the red Ground Station, then switch to 35,786 km GEO inside the green ±45° corridor.',
    defaultParams: { altitude: 400 },
    controls: [
      { type: 'range', key: 'altitude', label: 'Orbit Altitude', min: 400, max: 40000, step: 100, unit: 'km' },
      { type: 'button', action: 'presetLeo', label: 'LEO (400)', variant: 'secondary' },
      { type: 'button', action: 'presetMeo', label: 'MEO (20,200)', variant: 'secondary' },
      { type: 'button', action: 'presetGeo', label: 'GEO (35,786)', variant: 'secondary' },
    ],
    getTelemetry(sim) {
      const alt = sim.params.altitude;
      const r = R_EARTH + alt;
      const T = orbitalPeriod(r);
      const cov = coverageFootprint(alt);
      const offsetDeg = Math.round(signedAngleDiffDeg(sim.theta, sim.earthAngle));
      return [
        { label: 'Regime', value: classifyOrbitRegime(alt) },
        { label: 'Period', value: formatDuration(T) },
        { label: 'Signal Delay', value: `${cov.roundTripLatencyMs.toFixed(0)} ms` },
        { label: 'Pin Offset', value: `${offsetDeg >= 0 ? `+${offsetDeg}` : offsetDeg}° (Goal ±45°)` },
      ];
    },
    getMath(sim) {
      const alt = sim.params.altitude;
      const cov = coverageFootprint(alt);
      return `
        <p><strong>Geostationary lock:</strong> T = T<sub>sid</sub> = 86,164 s → r = 42,164 km (h = <strong>35,786 km</strong> above R<sub>eq</sub> = 6,378.14 km)</p>
        <p><strong>Two-way signal latency:</strong> τ = 2h / c = <strong>${cov.roundTripLatencyMs.toFixed(1)} ms</strong> (c = 299,792 km/s)</p>
        <p><strong>Coverage swath:</strong> ${cov.earthCoveragePct.toFixed(1)}% of globe visible above 5° horizon.</p>
      `;
    },
  },
  {
    id: 4,
    moduleId: 2,
    shortTitle: '4. Apogee & Perigee',
    title: 'L4: Apogee, Perigee & Eccentricity',
    viewType: 'topdown',
    warps: [60, 600, 3600],
    defaultWarp: 600,
    slides: LESSON_SLIDES[4],
    legend: [
      { kind: 'line', color: '#38bdf8', label: 'Elliptical Orbit' },
      { kind: 'arrow', color: '#fbbf24', label: 'Velocity' },
      { kind: 'dot', color: '#86efac', label: 'Perigee (P) / Apogee (A)' },
    ],
    reading:
      'Orbits are ellipses with Earth at one focus. Starting in a circular 345 km orbit (7.70 km/s), raise the Perigee Speed slider to stretch only Apogee (A) out to 10,000 ± 400 km with eccentricity e ≥ 0.40.',
    defaultParams: { perigeeSpeed: 7.7, showSweeps: false },
    controls: [
      { type: 'range', key: 'perigeeSpeed', label: 'Perigee Speed (345 km)', min: 7.7, max: 10.4, step: 0.02, unit: 'km/s' },
      { type: 'toggle', key: 'showSweeps', label: 'Show Equal-Area Sweeps' },
    ],
    getTelemetry(sim) {
      const rp = R_EARTH + 345;
      const orbit = orbitFromState2D([rp, 0], [0, sim.params.perigeeSpeed]);
      return [
        { label: 'Live Speed', value: `${(sim.ellip4Speed || sim.params.perigeeSpeed).toFixed(2)} km/s` },
        { label: 'Perigee Alt', value: `${Math.round(orbit.hp).toLocaleString()} km` },
        { label: 'Apogee Alt', value: Number.isFinite(orbit.ha) ? `${Math.round(orbit.ha).toLocaleString()} km` : 'Escape' },
        { label: 'Eccentricity (e)', value: orbit.e.toFixed(3) },
      ];
    },
    getMath(sim) {
      const rp = R_EARTH + 345;
      const orbit = orbitFromState2D([rp, 0], [0, sim.params.perigeeSpeed]);
      const va = Number.isFinite(orbit.ra) ? (rp * sim.params.perigeeSpeed) / orbit.ra : 0;
      return `
        <p><strong>Starting circle (345 km):</strong> v<sub>c</sub> = √(μ/r<sub>p</sub>) = <strong>7.70 km/s</strong> · a = (r<sub>p</sub> + r<sub>a</sub>)/2 = ${Number.isFinite(orbit.a) ? Math.round(orbit.a).toLocaleString() : '∞'} km</p>
        <p><strong>Eccentricity:</strong> e = (r<sub>a</sub> − r<sub>p</sub>)/(r<sub>a</sub> + r<sub>p</sub>) = <strong>${orbit.e.toFixed(3)}</strong></p>
        <p><strong>Angular momentum:</strong> r<sub>p</sub>v<sub>p</sub> = r<sub>a</sub>v<sub>a</sub> → v<sub>apogee</sub> = <strong>${va.toFixed(2)} km/s</strong></p>
      `;
    },
  },
  {
    id: 5,
    moduleId: 2,
    shortTitle: '5. Shaping Orbits',
    title: 'L5: Shaping Orbits with Burns',
    viewType: 'topdown',
    warps: [60, 600],
    defaultWarp: 60,
    slides: LESSON_SLIDES[5],
    legend: [
      { kind: 'line', color: '#38bdf8', label: 'Current Orbit' },
      { kind: 'dashed', color: '#fbbf24', label: 'Planned Ghost' },
      { kind: 'dashed', color: '#22c55e', label: '8,000 km Target' },
      { kind: 'arrow', color: '#fb923c', label: 'Velocity / Burn' },
    ],
    reading:
      'Firing prograde (+Δv) pushes the opposite side of your orbit higher while leaving your current point fixed. Click Warp to Next Apsis (Apogee 8,000 km), slide Planned Δv positive until the amber ghost matches the green circle, and click Fire Burn.',
    defaultParams: { plannedDv: 0.0 },
    controls: [
      { type: 'range', key: 'plannedDv', label: 'Planned Δv (+Pro / −Retro)', min: -1.8, max: 1.8, step: 0.05, unit: 'km/s' },
      { type: 'button', action: 'warpApsis', label: 'Warp to Next Apsis (A/P)', variant: 'secondary' },
      { type: 'button', action: 'fireBurn', label: 'Fire Burn', variant: 'primary' },
    ],
    getTelemetry(sim) {
      const orbit = orbitFromState2D(sim.sat.pos, sim.sat.vel);
      const nearApsis = Math.abs(orbit.nu) < 0.15 ? 'Near Perigee (P)' : Math.abs(Math.abs(orbit.nu) - Math.PI) < 0.15 ? 'Near Apogee (A)' : 'Coasting';
      return [
        { label: 'Position', value: nearApsis },
        { label: 'Perigee × Apogee', value: `${Math.round(orbit.hp).toLocaleString()} × ${Number.isFinite(orbit.ha) ? Math.round(orbit.ha).toLocaleString() : '∞'} km` },
        { label: 'Eccentricity (e)', value: orbit.e.toFixed(3) },
        { label: 'Planned Δv', value: `${sim.params.plannedDv >= 0 ? '+' : ''}${sim.params.plannedDv.toFixed(2)} km/s` },
      ];
    },
    getMath(sim) {
      const orbit = orbitFromState2D(sim.sat.pos, sim.sat.vel);
      const vcLocal = circularSpeed(orbit.r);
      const reqCircularDv = vcLocal - orbit.v;
      return `
        <p><strong>Vis-viva:</strong> v = √[μ(2/r − 1/a)] · Current speed = ${orbit.v.toFixed(2)} km/s</p>
        <p><strong>Local circular speed:</strong> v<sub>c</sub> = √(μ/r) = <strong>${vcLocal.toFixed(2)} km/s</strong></p>
        <p><strong>Circularize burn here:</strong> Δv = v<sub>c</sub> − v = <strong>${reqCircularDv >= 0 ? '+' : ''}${reqCircularDv.toFixed(2)} km/s</strong></p>
      `;
    },
  },
  {
    id: 6,
    moduleId: 2,
    shortTitle: '6. Hohmann Transfers',
    title: 'L6: Moving Between Orbits (Hohmann Transfer)',
    viewType: 'topdown',
    warps: [600, 3600, 14400],
    defaultWarp: 3600,
    slides: LESSON_SLIDES[6],
    legend: [
      { kind: 'line', color: '#38bdf8', label: 'Current Orbit' },
      { kind: 'dashed', color: '#fbbf24', label: 'Transfer Ghost' },
      { kind: 'dashed', color: '#22c55e', label: 'Target GEO (35,786 km)' },
    ],
    reading:
      'Climbing from 400 km LEO to the green GEO ring takes two burns: (1) burn prograde in LEO to stretch apogee to 35,786 km, then (2) Warp to Next Apsis and burn prograde again to circularize—staying within your 4.15 km/s Δv fuel budget.',
    defaultParams: { plannedDv: 0.0 },
    controls: [
      { type: 'range', key: 'plannedDv', label: 'Planned Δv', min: -3.0, max: 3.0, step: 0.05, unit: 'km/s' },
      { type: 'button', action: 'warpApsis', label: 'Warp to Next Apsis', variant: 'secondary' },
      { type: 'button', action: 'fireBurn', label: 'Fire Burn', variant: 'primary' },
    ],
    getTelemetry(sim) {
      const orbit = orbitFromState2D(sim.sat.pos, sim.sat.vel);
      const rem = Math.max(0, sim.dvBudget - sim.dvUsed);
      return [
        { label: 'Perigee × Apogee', value: `${Math.round(orbit.hp).toLocaleString()} × ${Number.isFinite(orbit.ha) ? Math.round(orbit.ha).toLocaleString() : '∞'} km` },
        { label: 'Eccentricity (e)', value: orbit.e.toFixed(3) },
        { label: 'Remaining Δv', value: `${rem.toFixed(2)} / ${sim.dvBudget.toFixed(2)} km/s` },
        { label: 'Burns Fired', value: `${sim.burnCount}` },
      ];
    },
    getMath() {
      const h = hohmannDeltaV(R_EARTH + 400, R_EARTH + GEO_ALT_KM);
      return `
        <p><strong>Hohmann Transfer (400 → 35,786 km):</strong> Δv₁ = <strong>+${h.dv1.toFixed(2)} km/s</strong> · Δv₂ = <strong>+${h.dv2.toFixed(2)} km/s</strong></p>
        <p><strong>Minimum total:</strong> ${h.totalDv.toFixed(2)} km/s · <strong>Coast time:</strong> ${formatDuration(h.transferTimeSec)}</p>
        <p><em>Tip:</em> Burn 2 at apogee locks your period to 23h 56m (GEO sync).</p>
      `;
    },
  },
  {
    id: 7,
    moduleId: 3,
    shortTitle: '7. Inclination & Altitude',
    title: 'L7: Orbital Inclination & Altitude',
    viewType: 'sideview',
    warps: [60, 600, 3600],
    defaultWarp: 600,
    slides: LESSON_SLIDES[7],
    legend: [
      { kind: 'line', color: '#38bdf8', label: 'Tilted Orbit Ring' },
      { kind: 'dashed', color: '#94a3b8', label: 'Equator (0°) & Spin Axis' },
      { kind: 'line', color: 'rgba(34, 197, 94, 0.7)', label: 'Swept Lat Band' },
    ],
    reading:
      'Viewing Earth from the side reveals inclination (i)—the tilt between your orbit and Earth’s equator. Starting from i = 0°, adjust both Inclination and Altitude to build a 55° ± 2° GPS-class MEO orbit at 20,200 ± 500 km altitude.',
    defaultParams: { inclination: 0, altitude: 1000, showLatBand: true },
    controls: [
      { type: 'range', key: 'inclination', label: 'Inclination (i)', min: 0, max: 180, step: 1, unit: '°' },
      { type: 'range', key: 'altitude', label: 'Orbit Altitude', min: 400, max: 25000, step: 100, unit: 'km' },
      { type: 'toggle', key: 'showLatBand', label: 'Show Swept Latitude Band' },
    ],
    getTelemetry(sim) {
      const inc = sim.params.inclination;
      const maxLat = Math.min(inc, 180 - inc);
      return [
        { label: 'Inclination (i)', value: `${inc.toFixed(0)}°` },
        { label: 'Altitude', value: `${Math.round(sim.params.altitude).toLocaleString()} km` },
        { label: 'Orbit Class', value: classifyInclination(inc) },
        { label: 'Coverage Band', value: `±${maxLat.toFixed(0)}° Lat` },
      ];
    },
    getMath(sim) {
      const inc = sim.params.inclination;
      const maxLat = Math.min(inc, 180 - inc);
      const T = orbitalPeriod(R_EARTH + sim.params.altitude);
      return `
        <p><strong>Ground latitude reach:</strong> φ<sub>max</sub> = min(i, 180° − i) = <strong>±${maxLat.toFixed(0)}°</strong></p>
        <p><strong>Period at ${Math.round(sim.params.altitude).toLocaleString()} km:</strong> T = 2π√(r³/μ) = <strong>${formatDuration(T)}</strong></p>
        <p>0°–90° = Prograde (eastward) · 90° = Polar · &gt;90° = Retrograde</p>
      `;
    },
  },
  {
    id: 8,
    moduleId: 3,
    shortTitle: '8. Sun-Synchronous (SSO)',
    title: 'L8: Sun-Synchronous Orbits (SSO)',
    viewType: 'sideview',
    warps: [600, 3600],
    defaultWarp: 600,
    slides: LESSON_SLIDES[8],
    legend: [
      { kind: 'line', color: '#38bdf8', label: 'Tilted Orbit Ring' },
      { kind: 'arrow', color: '#fbbf24', label: 'Sunlight Direction' },
      { kind: 'dashed', color: '#94a3b8', label: 'Equator & Shadow' },
    ],
    reading:
      'As Earth orbits the Sun (360° in 365 days ≈ +0.99°/day), a polar 90° orbit stays fixed in space and loses steady shadows. Tilt slightly retrograde past 90° so Earth’s equatorial bulge (J₂) twists the plane +0.99°/day within 600–800 km altitude!',
    defaultParams: { altitude: 500, inclination: 90.0 },
    controls: [
      { type: 'range', key: 'altitude', label: 'Orbit Altitude', min: 400, max: 1200, step: 25, unit: 'km' },
      { type: 'range', key: 'inclination', label: 'Inclination (i)', min: 90, max: 105, step: 0.2, unit: '°' },
    ],
    getTelemetry(sim) {
      const drift = j2NodalDriftDegPerDay(sim.params.altitude, 0, sim.params.inclination);
      return [
        { label: 'Altitude', value: `${Math.round(sim.params.altitude)} km` },
        { label: 'Inclination', value: `${sim.params.inclination.toFixed(1)}°` },
        { label: 'J₂ Plane Twist', value: `${drift >= 0 ? '+' : ''}${drift.toFixed(2)}°/day` },
        { label: 'Target Rate', value: '+0.99°/day' },
      ];
    },
    getMath(sim) {
      const drift = j2NodalDriftDegPerDay(sim.params.altitude, 0, sim.params.inclination);
      return `
        <p><strong>Sun pace target:</strong> 360° / 365.25 days = <strong>+0.986°/day</strong> eastward</p>
        <p><strong>J₂ nodal precession:</strong> dΩ/dt = −(3/2)·n·J₂·(R<sub>eq</sub>/p)²·cos(i) = <strong>${drift >= 0 ? '+' : ''}${drift.toFixed(3)}°/day</strong></p>
        <p>Because cos(i) must be negative for +twist, i must be slightly retrograde (~97°–98°).</p>
      `;
    },
  },
  {
    id: 9,
    moduleId: 3,
    shortTitle: '9. Molniya Orbits',
    title: 'L9: Molniya Orbits (HEO)',
    viewType: 'sideview',
    warps: [600, 3600, 14400],
    defaultWarp: 3600,
    slides: LESSON_SLIDES[9],
    legend: [
      { kind: 'line', color: '#38bdf8', label: 'Tilted Molniya Ring' },
      { kind: 'dashed', color: '#22c55e', label: 'Arctic Zone (>45° N)' },
      { kind: 'dashed', color: '#94a3b8', label: 'Equator & Spin Axis' },
    ],
    reading:
      'GEO sits near the southern horizon from the Arctic. Stretch a tilted orbital plane like Lesson 7 into a high-eccentricity Molniya ellipse (fixed 600 km southern perigee) at critical inclination 63.4° ± 2.5° and e ≥ 0.70 so the satellite lingers ≥ 65% of each orbit over northern latitudes!',
    defaultParams: { inclination: 28, eccentricity: 0.1 },
    controls: [
      { type: 'range', key: 'inclination', label: 'Inclination (i)', min: 0, max: 90, step: 0.2, unit: '°' },
      { type: 'range', key: 'eccentricity', label: 'Eccentricity (e)', min: 0.0, max: 0.75, step: 0.01, unit: '' },
    ],
    getTelemetry(sim) {
      const rp = R_EARTH + 600;
      const ra = rp * ((1 + sim.params.eccentricity) / (1 - sim.params.eccentricity));
      const haKm = ra - R_EARTH;
      const dwell = molniyaNorthernDwellPct(600, haKm, sim.params.inclination, 45, 270);
      return [
        { label: 'Inclination', value: `${sim.params.inclination.toFixed(1)}°` },
        { label: 'Eccentricity', value: sim.params.eccentricity.toFixed(2) },
        { label: 'Apogee Alt', value: `${Math.round(haKm).toLocaleString()} km` },
        { label: 'Dwell > 45° N', value: `${dwell.toFixed(1)}%` },
      ];
    },
    getMath(sim) {
      const rp = R_EARTH + 600;
      const ra = rp * ((1 + sim.params.eccentricity) / (1 - sim.params.eccentricity));
      const haKm = ra - R_EARTH;
      const T = orbitalPeriod((rp + ra) / 2);
      return `
        <p><strong>Critical inclination:</strong> 5·sin²(i) − 4 = 0 → i = <strong>63.4°</strong> (locks apogee in the North)</p>
        <p><strong>Apogee radius:</strong> r<sub>a</sub> = r<sub>p</sub>·(1+e)/(1−e) → h<sub>a</sub> = <strong>${Math.round(haKm).toLocaleString()} km</strong></p>
        <p><strong>Period:</strong> ${formatDuration(T)} (at e ≈ 0.73, T ≈ 12 hrs)</p>
      `;
    },
  },
  {
    id: 10,
    moduleId: 4,
    shortTitle: '10. Equator Launch',
    title: 'L10: Equatorial Launch & Earth’s Spin',
    viewType: 'topdown',
    warps: [1, 60],
    defaultWarp: 60,
    slides: LESSON_SLIDES[10],
    legend: [
      { kind: 'arrow', color: '#fbbf24', label: 'Launch Tilt / Heading' },
      { kind: 'dashed', color: '#22c55e', label: '400 km Target LEO' },
      { kind: 'line', color: '#60a5fa', label: 'Atmosphere (100 km)' },
    ],
    reading:
      'Watch Earth spin counter-clockwise at +0.465 km/s! Currently aiming West wastes fuel fighting Earth’s momentum, and pitching at 20 km drags through thick air. Switch Launch Direction to East, tune Sideways Tilt (≥ 75%) and Turn Start Altitude (45–130 km), and Launch Rocket into the 400 km target ring.',
    defaultParams: { launchDir: 'west', tiltPct: 50, turnStartKm: 20 },
    controls: [
      {
        type: 'select',
        key: 'launchDir',
        label: 'Launch Direction',
        options: [
          { value: 'west', label: 'West (Against Spin)' },
          { value: 'east', label: 'East (With Spin)' },
        ],
      },
      { type: 'range', key: 'tiltPct', label: 'Sideways Tilt (Gravity Turn)', min: 0, max: 100, step: 5, unit: '%' },
      { type: 'range', key: 'turnStartKm', label: 'Turn Start Altitude', min: 10, max: 200, step: 5, unit: 'km' },
      { type: 'button', action: 'launchEquator', label: 'Launch Rocket', variant: 'primary' },
    ],
    getTelemetry(sim) {
      const res = sim.launchAnim.launched
        ? sim.launchAnim.outcomeObj
        : computeEquatorialLaunchOutcome(sim.params.launchDir, sim.params.tiltPct, sim.params.turnStartKm);
      return [
        { label: 'Spin Assist', value: `${res.spinAssist >= 0 ? '+' : ''}${res.spinAssist.toFixed(3)} km/s` },
        { label: 'Horiz. Speed', value: `${res.horizSpeed.toFixed(2)} / 7.67 km/s` },
        { label: 'Δv Used / Cap', value: `${res.dvSpent.toFixed(2)} / 9.00 km/s` },
        { label: 'Status', value: sim.launchAnim.launched ? res.outcome : 'Preview Ready' },
      ];
    },
    getMath(sim) {
      const res = computeEquatorialLaunchOutcome(sim.params.launchDir, sim.params.tiltPct, sim.params.turnStartKm);
      return `
        <p><strong>Surface-to-400 km Δv:</strong> Δv = v<sub>LEO</sub> + Δv<sub>loss</sub> + Δv<sub>drag/turn</sub> − v<sub>spin</sub></p>
        <p><strong>Earth spin at Equator:</strong> v<sub>eq</sub> = 2π·R<sub>eq</sub>/T<sub>sid</sub> = <strong>0.465 km/s</strong> (+East / −West)</p>
        <p><strong>Extra drag/turn penalty:</strong> +${res.turnLoss.toFixed(2)} km/s → <strong>Total = ${res.dvSpent.toFixed(2)} / 9.00 km/s</strong></p>
      `;
    },
  },
  {
    id: 11,
    moduleId: 4,
    shortTitle: '11. Sites, Azimuth & Δv',
    title: 'L11: Global Launch Sites, Azimuth & Δv Planning',
    viewType: 'globe',
    warps: [60, 600],
    defaultWarp: 60,
    slides: LESSON_SLIDES[11],
    legend: [
      { kind: 'line', color: '#38bdf8', label: 'Launched Plane & Track' },
      { kind: 'arrow', color: '#fb923c', label: 'Launch Azimuth (β)' },
      { kind: 'dot', color: '#fbbf24', label: 'Launchpad' },
    ],
    reading:
      'Every orbit is a great circle through Earth’s center, so your launchpad latitude φ sets your minimum direct inclination (i_min = |φ|). Starting at Kodiak (57.4° N), pick a lower-latitude site, aim Azimuth East (90°), and shift Plane-Change Share to Apogee to reach equatorial GEO under 13.25 km/s!',
    defaultParams: { siteId: 'kodiak', azimuth: 35, apogeeSharePct: 0 },
    controls: [
      {
        type: 'select',
        key: 'siteId',
        label: 'Launch Site',
        options: LAUNCH_SITES.map((s) => ({ value: s.id, label: `${s.shortName} (${s.latDeg}° N)` })),
      },
      { type: 'range', key: 'azimuth', label: 'Launch Azimuth (β)', min: 0, max: 180, step: 1, unit: '°' },
      { type: 'range', key: 'apogeeSharePct', label: 'Apogee Plane-Change Share', min: 0, max: 100, step: 5, unit: '%' },
      { type: 'button', action: 'runBudgetMission', label: 'Run Mission Profile', variant: 'primary' },
    ],
    getTelemetry(sim) {
      const site = LAUNCH_SITES.find((s) => s.id === sim.params.siteId) || LAUNCH_SITES[4];
      const b = computeMissionBudget({
        siteLatDeg: site.latDeg,
        azDeg: sim.params.azimuth,
        parkingAltKm: 200,
        targetHpKm: GEO_ALT_KM,
        targetHaKm: GEO_ALT_KM,
        targetIncDeg: 0,
        apogeeSharePct: sim.params.apogeeSharePct,
      });
      return [
        { label: 'Launch Inc (i₀)', value: `${b.initialIncDeg.toFixed(1)}°` },
        { label: 'Spin Assist', value: `+${b.spinAssist.toFixed(3)} km/s` },
        { label: 'LEO + Transfer Δv', value: `${b.transferAndPlaneDv.toFixed(2)} km/s` },
        { label: 'Total Δv / Cap', value: `${b.totalDv.toFixed(2)} / 13.25 km/s` },
      ];
    },
    getMath(sim) {
      const site = LAUNCH_SITES.find((s) => s.id === sim.params.siteId) || LAUNCH_SITES[4];
      const b = computeMissionBudget({
        siteLatDeg: site.latDeg,
        azDeg: sim.params.azimuth,
        parkingAltKm: 200,
        targetHpKm: GEO_ALT_KM,
        targetHaKm: GEO_ALT_KM,
        targetIncDeg: 0,
        apogeeSharePct: sim.params.apogeeSharePct,
      });
      return `
        <p><strong>Great-circle rule:</strong> cos(i₀) = cos(${site.latDeg}°)·sin(${sim.params.azimuth}°) → <strong>i₀ = ${b.initialIncDeg.toFixed(1)}°</strong> (≥ |φ|)</p>
        <p><strong>Plane change cost:</strong> Δv = 2·v·sin(Δi/2) · LEO (v = 7.78) vs. GEO Apogee (v = 1.60 km/s)</p>
        <p>Launch: ${b.launchDv.toFixed(2)} + LEO Turn: ${b.leoPlaneDv.toFixed(2)} + GTO: ${(b.burn1Dv + b.burn2Dv).toFixed(2)} = <strong>${b.totalDv.toFixed(2)} km/s</strong></p>
      `;
    },
  },
  {
    id: 12,
    moduleId: 4,
    shortTitle: '12. Launch Windows',
    title: 'L12: Launch Windows & Plane Alignment',
    viewType: 'globe',
    warps: [600, 3600, 14400],
    defaultWarp: 3600,
    slides: LESSON_SLIDES[12],
    legend: [
      { kind: 'dashed', color: '#22c55e', label: 'Fixed 51.6° Target Hoop' },
      { kind: 'line', color: '#fbbf24', label: 'Predicted Launch Ring' },
      { kind: 'arrow', color: '#fb923c', label: 'Launch Azimuth (β)' },
    ],
    reading:
      'Earth spins inside the fixed green 51.6° Space Station hoop. First pick a launch site with latitude ≤ 51.6° (Kodiak is too far north!). Scrub the clock until your pad passes under the hoop (Window OPEN ≤ 2.0°), match Azimuth β (NE/SE) and Insertion Altitude (400 ± 50 km), and Launch Now!',
    defaultParams: { siteId: 'kodiak', scrubHours: 0, azimuth: 90, insertionAlt: 600 },
    controls: [
      {
        type: 'select',
        key: 'siteId',
        label: 'Launch Site',
        options: LAUNCH_SITES.map((s) => ({ value: s.id, label: `${s.shortName} (${s.latDeg}° N)` })),
      },
      { type: 'range', key: 'scrubHours', label: 'Wait / Scrub Clock', min: 0, max: 24, step: 0.1, unit: 'hrs' },
      { type: 'range', key: 'azimuth', label: 'Launch Azimuth (β)', min: 0, max: 180, step: 1, unit: '°' },
      { type: 'range', key: 'insertionAlt', label: 'Insertion Altitude', min: 250, max: 800, step: 25, unit: 'km' },
      { type: 'button', action: 'launchWindow', label: 'Launch Now', variant: 'primary' },
    ],
    getTelemetry(sim) {
      const site = LAUNCH_SITES.find((s) => s.id === sim.params.siteId) || LAUNCH_SITES[4];
      const earthRotDeg = (sim.earthAngle * 180) / Math.PI;
      const err = launchPlaneErrorDeg(site.latDeg, site.lonDeg + earthRotDeg, sim.params.azimuth, 51.6, 0);
      const planeDv = planeChangeDeltaV(7.67, err);
      const reachable = Math.abs(site.latDeg) <= 51.6;
      return [
        { label: 'Site Min Inc', value: `${site.latDeg.toFixed(1)}° ${reachable ? '✓' : '(>51.6°!)'}` },
        { label: 'Plane Error Δθ', value: `${err.toFixed(1)}°` },
        { label: 'Fix Cost in LEO', value: `${planeDv.toFixed(2)} km/s` },
        { label: 'Window', value: err <= 2.0 ? 'OPEN ✓' : 'WAIT' },
      ];
    },
    getMath(sim) {
      const site = LAUNCH_SITES.find((s) => s.id === sim.params.siteId) || LAUNCH_SITES[4];
      const earthRotDeg = (sim.earthAngle * 180) / Math.PI;
      const err = launchPlaneErrorDeg(site.latDeg, site.lonDeg + earthRotDeg, sim.params.azimuth, 51.6, 0);
      const dv = planeChangeDeltaV(7.67, err);
      return `
        <p><strong>Reachability check:</strong> Site |φ| = ${site.latDeg.toFixed(1)}° must be ≤ 51.6° (otherwise no launch window exists!)</p>
        <p><strong>In-orbit plane fix:</strong> Δv = 2·v·sin(Δθ/2) = 2(7.67)·sin(${(err / 2).toFixed(1)}°) = <strong>${dv.toFixed(2)} km/s</strong></p>
        <p><em>Takeaway:</em> Waiting for Earth to spin under the hoop makes alignment free.</p>
      `;
    },
  },
  // Module 5: 5 Standalone Launch Missions (L13-L17, ordered by difficulty)
  ...[13, 14, 15, 16, 17].map((lessonId) => {
    const brief = MISSION_BRIEFS[lessonId];
    const shortLabels = {
      13: '13. Disaster Mapping (SSO)',
      14: '14. Navigation Mesh (MEO)',
      15: '15. Station Rendezvous (LEO)',
      16: '16. Hurricane Watch (GEO)',
      17: '17. Arctic Broadband (Molniya)',
    };
    const legend = brief.requiresWindow
      ? [
          { kind: 'line', color: '#38bdf8', label: 'Orbit & Past Track' },
          { kind: 'dashed', color: '#22c55e', label: 'ISS Target Plane' },
          { kind: 'dot', color: '#22c55e', label: 'ISS Space Station' },
          { kind: 'dashed', color: '#fbbf24', label: 'Planned Burn Ghost' },
        ]
      : brief.targetLonMin !== undefined || brief.russiaLonRange
        ? [
            { kind: 'line', color: '#38bdf8', label: 'Orbit & Past Track' },
            { kind: 'dashed', color: '#22c55e', label: 'Target Coverage Zone' },
            { kind: 'dot', color: '#fbbf24', label: 'Predicted Apogee (A*)' },
            { kind: 'dashed', color: '#fbbf24', label: 'Planned Burn Ghost' },
          ]
        : [
            { kind: 'line', color: '#38bdf8', label: 'Orbit & Past Track' },
            { kind: 'dashed', color: '#fbbf24', label: 'Planned Burn Ghost' },
            { kind: 'arrow', color: '#fb923c', label: 'Launch Azimuth (β)' },
          ];
    return {
      id: lessonId,
      moduleId: 5,
      shortTitle: shortLabels[lessonId],
      title: `L${lessonId}: ${brief.title}`,
      viewType: 'globe',
      warps: [60, 600, 3600, 14400],
      defaultWarp: 600,
      slides: LESSON_SLIDES[lessonId],
      legend,
      reading: brief.summary,
      defaultParams: {
        siteId: brief.defaultSite,
        azimuth: brief.defaultAzimuth,
        parkingAlt: brief.defaultParkingAlt,
        scrubHours: 0,
        plannedDv: 0.0,
        deltaInc: 0.0,
      },
      controls: missionControls(lessonId),
      getTelemetry: (sim) => missionTelemetry(lessonId, sim),
      getMath: (sim) => missionMath(lessonId, sim),
    };
  }),
];

export function createInitialSimState(lessonId) {
  const lesson = LESSONS.find((l) => l.id === lessonId) || LESSONS[0];
  const params = { ...lesson.defaultParams };
  const sat5 = stateFromElements2D((R_EARTH + 400 + R_EARTH + 8000) / 2, (8000 - 400) / (8000 + 400 + 2 * R_EARTH), 0, 0);
  const sat6 = stateFromElements2D(R_EARTH + 400, 0, 0, 0);
  const siteM = LAUNCH_SITES.find((s) => s.id === (params.siteId || 'kourou')) || LAUNCH_SITES[0];

  return {
    lessonId: lesson.id,
    playing: lesson.id !== 10 && lesson.id !== 11 && lesson.id !== 12 && lesson.id < 13,
    simTime: 0,
    warp: lesson.defaultWarp,
    params,
    theta: lesson.id === 3 ? Math.PI : 0,
    sweepStartTheta: 0,
    issTheta: 0.4,
    refTheta: 0,
    earthAngle: 0,
    angleSwept: 0,
    observeTimeSec: 0,
    maxLatObserved: 0,
    ellip4Angle: 0,
    ellip4Speed: 7.7,
    cannon: {
      launched: false,
      pos: [R_EARTH + 2000, 0],
      vel: [0, 0],
      trail: [],
      pastTrails: [],
      sweptAngle: 0,
      lastAngle: 0,
      impacted: false,
      escaped: false,
      completedOrbit: false,
      launchSpeedUsed: params.launchSpeed || 4.5,
    },
    sat: lesson.id === 5 ? { pos: sat5.pos, vel: sat5.vel, trail: [] } : { pos: sat6.pos, vel: sat6.vel, trail: [] },
    burnCount: 0,
    dvUsed: 0,
    dvBudget: 4.15,
    launchAnim: { launched: false, progress: 0, outcomeObj: null },
    launchedOrbit: null,
    missionAnim: { launched: false, progress: 0, budgetObj: null },
    mission: {
      launched: false,
      sat: { pos: [R_EARTH + (params.parkingAlt || 200), 0], vel: [0, circularSpeed(R_EARTH + (params.parkingAlt || 200))], trail: [] },
      incDeg: launchInclinationDeg(siteM.latDeg, params.azimuth || 90),
      raanDeg: computeAscNodeFromLaunch(siteM.latDeg, siteM.lonDeg, params.azimuth || 90),
      totalDv: 0,
      burnCount: 0,
      stableTimeSec: 0,
    },
  };
}
