import {
  CAPSTONE_BRIEFS,
  GEO_ALT_KM,
  LAUNCH_SITES,
  MU_EARTH,
  R_EARTH,
} from './constants.js';
import {
  circularSpeed,
  classifyInclination,
  classifyOrbitRegime,
  computeEquatorialLaunchOutcome,
  computeMissionBudget,
  coverageFootprint,
  escapeSpeed,
  formatDuration,
  gravityAccelMps2,
  gravityFractionSurface,
  hohmannDeltaV,
  j2NodalDriftDegPerDay,
  launchInclinationDeg,
  launchPlaneErrorDeg,
  launchSpinAssist,
  molniyaNorthernDwellPct,
  orbitFromState2D,
  orbitalPeriod,
  planeChangeDeltaV,
  stateFromElements2D,
  visViva,
} from './physics.js';

export const MODULES = [
  { id: 1, title: 'M1: Circular Orbits & Gravity' },
  { id: 2, title: 'M2: Ellipses & Transfers' },
  { id: 3, title: 'M3: Planes & Orbit Families' },
  { id: 4, title: 'M4: Launch Mechanics' },
  { id: 5, title: 'M5: Mission Planning' },
];

export const LESSONS = [
  {
    id: 1,
    moduleId: 1,
    shortTitle: '1. Falling Around Earth',
    title: 'L1: Falling Around the Earth (Newton’s Cannonball)',
    viewType: 'topdown',
    warps: [60, 600],
    defaultWarp: 600,
    reading:
      'Gravity in space is still strong—at 2,000 km up it is 58% as strong as on Earth’s surface. Satellites stay up because they move sideways so fast that Earth’s curved surface drops away beneath them as they fall. Set the Launch Speed slider and click Fire Probe to see when a probe crashes, enters orbit, or escapes forever.',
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
        ? 'Ready on 2,000 km Tower'
        : c.impacted
          ? 'Suborbital Impact'
          : c.escaped
            ? 'Escape (Hyperbolic)'
            : orbit.e < 0.03
              ? 'Near-Circular Orbit'
              : 'Bound Elliptical Orbit';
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
        <p><strong>Release radius:</strong> r = 6,371 + 2,000 = <strong>8,371 km</strong></p>
        <p><strong>Gravity there:</strong> g(r) = μ / r² = <strong>${g.toFixed(2)} m/s²</strong> (${(gravityFractionSurface(r) * 100).toFixed(0)}% of surface)</p>
        <p><strong>Circular balance speed:</strong> v<sub>c</sub> = √(μ / r) = <strong>${vc.toFixed(2)} km/s</strong></p>
        <p><strong>Escape speed:</strong> v<sub>esc</sub> = √2 · v<sub>c</sub> = <strong>${ve.toFixed(2)} km/s</strong></p>
        <p><strong>Your setting:</strong> v = ${sim.params.launchSpeed.toFixed(2)} km/s</p>
      `;
    },
  },
  {
    id: 2,
    moduleId: 1,
    shortTitle: '2. Speed vs. Orbit Size',
    title: 'L2: Speed vs. Orbit Size',
    viewType: 'topdown',
    warps: [60, 600, 3600],
    defaultWarp: 600,
    reading:
      'Closer to Earth, gravity pulls harder—so a satellite must fly faster sideways to stay in a circle. Move outward into a larger diameter orbit, and weaker gravity requires less speed. Drag the Orbit Altitude slider and toggle Reference LEO (400 km) to match a circular speed of 4.50 km/s.',
    defaultParams: { altitude: 400, showRefLeo: true },
    controls: [
      { type: 'range', key: 'altitude', label: 'Orbit Altitude', min: 300, max: 36000, step: 100, unit: 'km' },
      { type: 'toggle', key: 'showRefLeo', label: 'Show LEO Reference (400 km)' },
    ],
    getTelemetry(sim) {
      const alt = sim.params.altitude;
      const r = R_EARTH + alt;
      const v = circularSpeed(r);
      const gPct = gravityFractionSurface(r) * 100;
      return [
        { label: 'Altitude', value: `${Math.round(alt).toLocaleString()} km` },
        { label: 'Orbit Diameter D', value: `${Math.round(2 * r).toLocaleString()} km` },
        { label: 'Circular Speed', value: `${v.toFixed(2)} km/s` },
        { label: 'Gravity vs Surface', value: `${gPct.toFixed(1)}%` },
      ];
    },
    getMath(sim) {
      const r = R_EARTH + sim.params.altitude;
      const D = 2 * r;
      const v = circularSpeed(r);
      return `
        <p><strong>Circular velocity formula:</strong> v<sub>c</sub> = √(μ / r) = √(2μ / D)</p>
        <p><strong>Radius &amp; Diameter:</strong> r = ${Math.round(r).toLocaleString()} km, D = ${Math.round(D).toLocaleString()} km</p>
        <p><strong>Live calculation:</strong> v<sub>c</sub> = √(398,600 / ${Math.round(r).toLocaleString()}) = <strong>${v.toFixed(2)} km/s</strong></p>
        <p><em>Rule of thumb:</em> 4× larger orbit diameter → ½ the orbital speed.</p>
      `;
    },
  },
  {
    id: 3,
    moduleId: 1,
    shortTitle: '3. Period & Kepler’s Law',
    title: 'L3: Orbital Period & Kepler’s Third Law',
    viewType: 'topdown',
    warps: [60, 600, 3600],
    defaultWarp: 3600,
    reading:
      'Making an orbit larger increases lap time twice: the circular path (2πr) grows longer AND the satellite flies slower! Both effects multiply together so orbital period skyrockets with orbit size. Adjust Orbit Altitude and watch how many laps a 400 km LEO pace satellite makes while you finish one orbit.',
    defaultParams: { altitude: 4000, showPaceLeo: true },
    controls: [
      { type: 'range', key: 'altitude', label: 'Orbit Altitude', min: 300, max: 36000, step: 100, unit: 'km' },
      { type: 'toggle', key: 'showPaceLeo', label: 'Show 400 km Pace Satellite' },
    ],
    getTelemetry(sim) {
      const r = R_EARTH + sim.params.altitude;
      const T = orbitalPeriod(r);
      const tLeo = orbitalPeriod(R_EARTH + 400);
      return [
        { label: 'Altitude', value: `${Math.round(sim.params.altitude).toLocaleString()} km` },
        { label: 'Orbital Radius', value: `${Math.round(r).toLocaleString()} km` },
        { label: 'Orbital Period', value: formatDuration(T) },
        { label: 'LEO Laps / 1 Orbit', value: `${(T / tLeo).toFixed(1)}×` },
      ];
    },
    getMath(sim) {
      const r = R_EARTH + sim.params.altitude;
      const T = orbitalPeriod(r);
      return `
        <p><strong>Kepler’s Third Law:</strong> T = 2π √(r³ / μ)</p>
        <p><strong>Circumference:</strong> C = 2π(${Math.round(r).toLocaleString()}) = ${Math.round(2 * Math.PI * r).toLocaleString()} km</p>
        <p><strong>Live period:</strong> T = <strong>${formatDuration(T)}</strong> (${(T / 3600).toFixed(2)} hrs)</p>
        <p><em>Key scaling:</em> T² ∝ r³ — doubling radius increases period by 2<sup>1.5</sup> ≈ 2.83×.</p>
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
    reading:
      'Most orbits are ellipses with Earth sitting off-center at one focus. As a satellite falls toward perigee (lowest point), gravity speeds it up; climbing to apogee (highest point) slows it down. Raise the Perigee Speed slider (at fixed 400 km perigee) to stretch apogee out to 10,000 km with e ≥ 0.40.',
    defaultParams: { perigeeSpeed: 7.67, showSweeps: false },
    controls: [
      { type: 'range', key: 'perigeeSpeed', label: 'Perigee Speed (at 400 km)', min: 7.56, max: 10.4, step: 0.02, unit: 'km/s' },
      { type: 'toggle', key: 'showSweeps', label: 'Show Equal-Area Sweeps' },
    ],
    getTelemetry(sim) {
      const rp = R_EARTH + 400;
      const orbit = orbitFromState2D([rp, 0], [0, sim.params.perigeeSpeed]);
      const currentSpeed = sim.ellip4Speed || sim.params.perigeeSpeed;
      return [
        { label: 'Live Speed', value: `${currentSpeed.toFixed(2)} km/s` },
        { label: 'Perigee Alt', value: `${Math.round(orbit.hp).toLocaleString()} km` },
        { label: 'Apogee Alt', value: Number.isFinite(orbit.ha) ? `${Math.round(orbit.ha).toLocaleString()} km` : 'Escape' },
        { label: 'Eccentricity (e)', value: orbit.e.toFixed(3) },
      ];
    },
    getMath(sim) {
      const rp = R_EARTH + 400;
      const orbit = orbitFromState2D([rp, 0], [0, sim.params.perigeeSpeed]);
      const va = Number.isFinite(orbit.ra) ? (rp * sim.params.perigeeSpeed) / orbit.ra : 0;
      return `
        <p><strong>Semi-major axis:</strong> a = (r<sub>p</sub> + r<sub>a</sub>) / 2 = ${Number.isFinite(orbit.a) ? Math.round(orbit.a).toLocaleString() : '∞'} km</p>
        <p><strong>Eccentricity:</strong> e = (r<sub>a</sub> − r<sub>p</sub>) / (r<sub>a</sub> + r<sub>p</sub>) = <strong>${orbit.e.toFixed(3)}</strong></p>
        <p><strong>Angular momentum:</strong> r<sub>p</sub>·v<sub>p</sub> = r<sub>a</sub>·v<sub>a</sub> → v<sub>apogee</sub> = <strong>${va.toFixed(2)} km/s</strong></p>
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
    reading:
      'In orbital mechanics, firing your engine changes the opposite side of your orbit while keeping your current burn point anchored! Use Warp to Next Apsis to reach Apogee (8,000 km), adjust Planned Δv until the dashed amber Ghost Orbit matches a circle, and click Fire Burn.',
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
        <p><strong>Vis-viva equation:</strong> v = √[μ (2/r − 1/a)]</p>
        <p><strong>Current speed:</strong> ${orbit.v.toFixed(2)} km/s at r = ${Math.round(orbit.r).toLocaleString()} km</p>
        <p><strong>Local circular speed:</strong> v<sub>c</sub> = <strong>${vcLocal.toFixed(2)} km/s</strong></p>
        <p><strong>To circularize right here:</strong> Δv = v<sub>c</sub> − v = <strong>${reqCircularDv >= 0 ? '+' : ''}${reqCircularDv.toFixed(2)} km/s</strong></p>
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
    reading:
      'Jumping from 400 km LEO to the dashed green GEO ring (35,786 km) takes two burns: (1) fire prograde in LEO to stretch apogee up to 35,786 km, then (2) Warp to Next Apsis and fire a second prograde burn at apogee to circularize. Keep total Δv within your 4.15 km/s budget!',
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
        <p><strong>Hohmann LEO (400 km) → GEO (35,786 km):</strong></p>
        <p>Δv₁ (perigee boost) = <strong>+${h.dv1.toFixed(2)} km/s</strong></p>
        <p>Δv₂ (apogee circularize) = <strong>+${h.dv2.toFixed(2)} km/s</strong></p>
        <p><strong>Minimum total Δv:</strong> ${h.totalDv.toFixed(2)} km/s · <strong>Transfer time:</strong> ${formatDuration(h.transferTimeSec)}</p>
      `;
    },
  },
  {
    id: 7,
    moduleId: 3,
    shortTitle: '7. Orbital Inclination',
    title: 'L7: Orbital Plane & Inclination (Side View)',
    viewType: 'sideview',
    warps: [60, 600],
    defaultWarp: 600,
    reading:
      'Viewing Earth from the side reveals inclination (i)—the tilt angle between your orbital plane and Earth’s equator. An inclined orbit swings north and south up to ±i latitude as Earth spins underneath. Drag Inclination to 90° to fly directly over both poles!',
    defaultParams: { inclination: 28, showLatBand: true },
    controls: [
      { type: 'range', key: 'inclination', label: 'Inclination (i)', min: 0, max: 180, step: 1, unit: '°' },
      { type: 'toggle', key: 'showLatBand', label: 'Show Swept Latitude Band' },
    ],
    getTelemetry(sim) {
      const inc = sim.params.inclination;
      const maxLat = Math.min(inc, 180 - inc);
      return [
        { label: 'Inclination (i)', value: `${inc.toFixed(0)}°` },
        { label: 'Orbit Class', value: classifyInclination(inc) },
        { label: 'Coverage Band', value: `±${maxLat.toFixed(0)}° Lat` },
        { label: 'Peak Observed', value: `${sim.maxLatObserved.toFixed(1)}°` },
      ];
    },
    getMath(sim) {
      const inc = sim.params.inclination;
      const maxLat = Math.min(inc, 180 - inc);
      return `
        <p><strong>Inclination angle i:</strong> Tilt between orbital angular momentum vector and Earth’s North Pole axis.</p>
        <p><strong>Max latitude reached:</strong> φ<sub>max</sub> = min(i, 180° − i) = <strong>±${maxLat.toFixed(0)}°</strong></p>
        <p>0°–90° = Prograde (eastward with spin) · 90° = Polar · &gt; 90° = Retrograde</p>
      `;
    },
  },
  {
    id: 8,
    moduleId: 3,
    shortTitle: '8. LEO, MEO & GEO',
    title: 'L8: Orbit Families — LEO, MEO & GEO',
    viewType: 'topdown',
    warps: [600, 3600, 14400],
    defaultWarp: 3600,
    reading:
      'Altitude shapes what a satellite can do. LEO (400 km) sees small patches with crisp detail and tiny radio delay. MEO (20,200 km GPS) loops twice a day. GEO (35,786 km) matches Earth’s 23h 56m spin to hover motionless over one red Ground Station Pin! Use the presets or Orbit Altitude slider to lock onto GEO.',
    defaultParams: { altitude: 400, showFootprint: true },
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
      return [
        { label: 'Regime', value: classifyOrbitRegime(alt) },
        { label: 'Altitude', value: `${Math.round(alt).toLocaleString()} km` },
        { label: 'Period', value: formatDuration(T) },
        { label: 'Signal Delay', value: `${cov.roundTripLatencyMs.toFixed(0)} ms` },
        { label: 'Earth Visible', value: `${cov.earthCoveragePct.toFixed(1)}%` },
      ];
    },
    getMath(sim) {
      const alt = sim.params.altitude;
      const cov = coverageFootprint(alt);
      return `
        <p><strong>Geostationary match:</strong> T = T<sub>sidereal</sub> = 86,164 s → r = 42,164 km (h = <strong>35,786 km</strong> above equator)</p>
        <p><strong>Round-trip light delay:</strong> τ = 2h / c = <strong>${cov.roundTripLatencyMs.toFixed(1)} ms</strong></p>
        <p><strong>Instant footprint:</strong> ${cov.earthCoveragePct.toFixed(1)}% of globe visible above 5° horizon</p>
      `;
    },
  },
  {
    id: 9,
    moduleId: 3,
    shortTitle: '9. SSO & Molniya',
    title: 'L9: Specialized Orbits — Polar, SSO & Molniya',
    viewType: 'sideview',
    warps: [600, 3600, 14400],
    defaultWarp: 3600,
    reading:
      'Imaging satellites use slightly retrograde Sun-Synchronous Orbits (~98°) so Earth’s equatorial bulge twists the plane 1°/day to match the Sun. Polar regions sit too low for GEO, so Molniya orbits stretch apogee high over the Arctic at 63.4°! Switch to Molniya Builder and tune Apogee ≥ 35,000 km & i ≈ 63.4° for ≥ 65% northern dwell.',
    defaultParams: { explorerMode: 'sso', apogeeAlt: 15000, inclination: 97.8 },
    controls: [
      {
        type: 'select',
        key: 'explorerMode',
        label: 'Orbit Explorer',
        options: [
          { value: 'sso', label: 'SSO Demo (600 km, 97.8°)' },
          { value: 'molniya', label: 'Molniya Builder' },
        ],
      },
      { type: 'range', key: 'apogeeAlt', label: 'Apogee Altitude (Molniya)', min: 5000, max: 42000, step: 250, unit: 'km' },
      { type: 'range', key: 'inclination', label: 'Inclination (i)', min: 0, max: 110, step: 0.2, unit: '°' },
    ],
    getTelemetry(sim) {
      const isMol = sim.params.explorerMode === 'molniya';
      const hp = 600;
      const ha = isMol ? sim.params.apogeeAlt : 600;
      const e = (ha - hp) / (ha + hp + 2 * R_EARTH);
      const drift = j2NodalDriftDegPerDay(600, 0, sim.params.inclination);
      const dwell = molniyaNorthernDwellPct(hp, ha, sim.params.inclination, 45, 270);
      return [
        { label: 'Orbit', value: `${hp} × ${Math.round(ha).toLocaleString()} km` },
        { label: 'Inclination', value: `${sim.params.inclination.toFixed(1)}°` },
        isMol
          ? { label: 'Dwell > 45° N', value: `${dwell.toFixed(1)}%` }
          : { label: 'J₂ Plane Drift', value: `${drift >= 0 ? '+' : ''}${drift.toFixed(2)}°/day` },
        { label: 'Eccentricity', value: e.toFixed(2) },
      ];
    },
    getMath(sim) {
      const drift = j2NodalDriftDegPerDay(600, 0, sim.params.inclination);
      const dwell = molniyaNorthernDwellPct(600, sim.params.apogeeAlt, sim.params.inclination, 45, 270);
      return `
        <p><strong>Sun-Synchronous J₂ rate:</strong> Target +0.986°/day (360°/yr). At 600 km: drift = <strong>${drift.toFixed(2)}°/day</strong></p>
        <p><strong>Molniya critical inclination:</strong> 5·sin²(i) − 4 = 0 → i = <strong>63.4°</strong> prevents apogee from drifting south.</p>
        <p><strong>Live northern dwell (&gt;45° N):</strong> ${dwell.toFixed(1)}% of orbital period.</p>
      `;
    },
  },
  {
    id: 10,
    moduleId: 4,
    shortTitle: '10. Equator Launch',
    title: 'L10: Launching from the Equator',
    viewType: 'topdown',
    warps: [1, 60],
    defaultWarp: 60,
    reading:
      'Space begins 100 km up, but staying in orbit requires 7.67 km/s sideways! Rockets climb briefly above thick air, then pitch sideways. Launching East from the equator gives a free +0.465 km/s spin boost from Earth, while gravity and drag cost ~1.50 km/s. Pick East (90°), set a smooth Gravity Turn (≥75%), and Launch Rocket!',
    defaultParams: { launchDir: 'east', pitchPct: 40 },
    controls: [
      {
        type: 'select',
        key: 'launchDir',
        label: 'Launch Direction',
        options: [
          { value: 'east', label: 'East (90° — With Spin)' },
          { value: 'vertical', label: 'Vertical (0° Straight Up)' },
          { value: 'west', label: 'West (270° — Against Spin)' },
        ],
      },
      { type: 'range', key: 'pitchPct', label: 'Gravity-Turn Pitch Profile', min: 0, max: 100, step: 5, unit: '%' },
      { type: 'button', action: 'launchEquator', label: 'Launch Rocket', variant: 'primary' },
    ],
    getTelemetry(sim) {
      const res = sim.launchAnim.launched
        ? sim.launchAnim.outcomeObj
        : computeEquatorialLaunchOutcome(sim.params.launchDir, sim.params.pitchPct);
      return [
        { label: 'Spin Boost', value: `${res.spinAssist >= 0 ? '+' : ''}${res.spinAssist.toFixed(3)} km/s` },
        { label: 'Horiz. Speed', value: `${res.horizSpeed.toFixed(2)} / 7.67 km/s` },
        { label: 'Δv Used / Cap', value: `${res.dvSpent.toFixed(2)} / 9.00 km/s` },
        { label: 'Result', value: sim.launchAnim.launched ? res.outcome : 'Preview Ready' },
      ];
    },
    getMath(sim) {
      const res = computeEquatorialLaunchOutcome(sim.params.launchDir, sim.params.pitchPct);
      return `
        <p><strong>Surface-to-400 km budget:</strong> Δv = v<sub>LEO</sub> + Δv<sub>loss</sub> − v<sub>spin</sub></p>
        <p>Eastward from equator: 7.67 + 1.50 − 0.465 = <strong>8.71 km/s</strong></p>
        <p>Westward from equator: 7.67 + 1.50 + 0.465 = <strong>9.64 km/s</strong> (over 9.00 cap!)</p>
        <p><strong>Current profile Δv:</strong> ${res.dvSpent.toFixed(2)} km/s</p>
      `;
    },
  },
  {
    id: 11,
    moduleId: 4,
    shortTitle: '11. Global Launch Sites',
    title: 'L11: Launching from Anywhere (Latitude & Azimuth)',
    viewType: 'globe',
    warps: [60, 600],
    defaultWarp: 60,
    reading:
      'Every orbit cuts through Earth’s center, so launching from latitude φ can never directly produce an inclination smaller than φ! Aiming due East (β = 90°) gives the lowest inclination (i = φ) and max spin assist; aiming Northeast or Southeast tilts steeper. Pick Kennedy (28.5° N) and tune Azimuth β to hit an ISS inclination of 51.6°!',
    defaultParams: { siteId: 'kennedy', azimuth: 90 },
    controls: [
      {
        type: 'select',
        key: 'siteId',
        label: 'Launch Site',
        options: LAUNCH_SITES.map((s) => ({ value: s.id, label: `${s.shortName} (${s.latDeg}° N)` })),
      },
      { type: 'range', key: 'azimuth', label: 'Launch Azimuth (β)', min: 0, max: 180, step: 1, unit: '°' },
      { type: 'button', action: 'launchGlobal', label: 'Launch into Orbit', variant: 'primary' },
    ],
    getTelemetry(sim) {
      const site = LAUNCH_SITES.find((s) => s.id === sim.params.siteId) || LAUNCH_SITES[1];
      const inc = launchInclinationDeg(site.latDeg, sim.params.azimuth);
      const assist = launchSpinAssist(site.latDeg, sim.params.azimuth);
      return [
        { label: 'Site Latitude φ', value: `${site.latDeg.toFixed(1)}° N` },
        { label: 'Azimuth β', value: `${sim.params.azimuth.toFixed(0)}°` },
        { label: 'Orbit Inclination i', value: `${inc.toFixed(1)}°` },
        { label: 'Spin Assist', value: `+${assist.toFixed(3)} km/s` },
      ];
    },
    getMath(sim) {
      const site = LAUNCH_SITES.find((s) => s.id === sim.params.siteId) || LAUNCH_SITES[1];
      const inc = launchInclinationDeg(site.latDeg, sim.params.azimuth);
      const assist = launchSpinAssist(site.latDeg, sim.params.azimuth);
      return `
        <p><strong>Spherical launch rule:</strong> cos(i) = cos(φ) · sin(β)</p>
        <p>cos(${site.latDeg.toFixed(1)}°) · sin(${sim.params.azimuth.toFixed(0)}°) = ${(Math.cos((site.latDeg * Math.PI) / 180) * Math.sin((sim.params.azimuth * Math.PI) / 180)).toFixed(3)} → <strong>i = ${inc.toFixed(1)}°</strong></p>
        <p><strong>Earth spin boost:</strong> 0.465 · cos(φ) · sin(β) = <strong>+${assist.toFixed(3)} km/s</strong></p>
      `;
    },
  },
  {
    id: 12,
    moduleId: 4,
    shortTitle: '12. Launch Windows',
    title: 'L12: Launch Windows & Plane Changes',
    viewType: 'globe',
    warps: [600, 3600, 14400],
    defaultWarp: 3600,
    reading:
      'Even at the right inclination (51.6°), launching at the wrong hour puts your orbit twisted away from the green target plane! Waiting on the pad lets Earth spin Kennedy Space Center right underneath the target plane (Window OPEN). Scrub the clock until Plane Error ≤ 2°, match β (45° NE or 135° SE), and click Launch Now!',
    defaultParams: { scrubHours: 0, azimuth: 90 },
    controls: [
      { type: 'range', key: 'scrubHours', label: 'Scrub Clock / Wait', min: 0, max: 24, step: 0.1, unit: 'hrs' },
      { type: 'range', key: 'azimuth', label: 'Launch Azimuth (β)', min: 30, max: 150, step: 1, unit: '°' },
      { type: 'button', action: 'launchWindow', label: 'Launch Now', variant: 'primary' },
    ],
    getTelemetry(sim) {
      const site = LAUNCH_SITES[1]; // Kennedy
      const earthRotDeg = (sim.earthAngle * 180) / Math.PI;
      const err = launchPlaneErrorDeg(site.latDeg, site.lonDeg + earthRotDeg, sim.params.azimuth, 51.6, 0);
      const planeDv = planeChangeDeltaV(7.67, err);
      const isOpen = err <= 2.0;
      return [
        { label: 'Clock Elapsed', value: `${sim.params.scrubHours.toFixed(1)} hrs` },
        { label: 'Plane Error Δθ', value: `${err.toFixed(1)}°` },
        { label: 'Fix Cost in LEO', value: `${planeDv.toFixed(2)} km/s` },
        { label: 'Window Status', value: isOpen ? 'OPEN ✓' : 'WAIT' },
      ];
    },
    getMath(sim) {
      const site = LAUNCH_SITES[1];
      const earthRotDeg = (sim.earthAngle * 180) / Math.PI;
      const err = launchPlaneErrorDeg(site.latDeg, site.lonDeg + earthRotDeg, sim.params.azimuth, 51.6, 0);
      const dv = planeChangeDeltaV(7.67, err);
      return `
        <p><strong>In-orbit plane change cost:</strong> Δv = 2 · v · sin(Δθ / 2)</p>
        <p>In LEO (v = 7.67 km/s) with error Δθ = ${err.toFixed(1)}° → <strong>Δv = ${dv.toFixed(2)} km/s</strong></p>
        <p><em>Takeaway:</em> Waiting 12 hours on the pad is free; turning 15° in LEO burns 2.00 km/s!</p>
      `;
    },
  },
  {
    id: 13,
    moduleId: 5,
    shortTitle: '13. Orbit Trade-offs',
    title: 'L13: Choosing an Orbit for a Mission',
    viewType: 'sideview',
    warps: [600, 3600],
    defaultWarp: 600,
    reading:
      'Every satellite design balances sharp detail, low delay, global coverage, lighting, and Van Allen radiation belts (orange/red zones). Configure Altitude, Eccentricity, and Inclination to satisfy the Global Optical Earth-Mapping Mission: high resolution (500–800 km), uniform scale (e ≤ 0.02), and Sun-Synchronous shadows (97°–99°).',
    defaultParams: { altitude: 1200, eccentricity: 0.0, inclination: 28 },
    controls: [
      { type: 'range', key: 'altitude', label: 'Orbit Altitude', min: 300, max: 36000, step: 50, unit: 'km' },
      { type: 'range', key: 'eccentricity', label: 'Eccentricity (e)', min: 0.0, max: 0.7, step: 0.01, unit: '' },
      { type: 'range', key: 'inclination', label: 'Inclination (i)', min: 0, max: 110, step: 0.5, unit: '°' },
    ],
    getTelemetry(sim) {
      const alt = sim.params.altitude;
      const cov = coverageFootprint(alt);
      const resScore = Math.max(0, Math.min(100, Math.round(100 * Math.exp(-(alt - 400) / 3500))));
      const inInnerBelt = alt >= 1400 && alt <= 5200;
      const inOuterBelt = alt >= 12500 && alt <= 25500;
      const rad = inInnerBelt || inOuterBelt ? 'HIGH (Van Allen)' : alt < 1200 ? 'LOW' : 'MODERATE';
      return [
        { label: 'Resolution', value: `${resScore}%` },
        { label: 'Latency', value: `${cov.roundTripLatencyMs.toFixed(0)} ms` },
        { label: 'Max Lat', value: `±${Math.min(sim.params.inclination, 180 - sim.params.inclination).toFixed(0)}°` },
        { label: 'Radiation', value: rad },
      ];
    },
    getMath(sim) {
      const drift = j2NodalDriftDegPerDay(sim.params.altitude, sim.params.eccentricity, sim.params.inclination);
      return `
        <p><strong>Ground pixel size (GSD):</strong> Scales proportionally with altitude h.</p>
        <p><strong>Sun-Sync condition:</strong> Target J₂ precession = +0.986°/day (current = <strong>${drift.toFixed(2)}°/day</strong>).</p>
        <p><strong>Van Allen Belts:</strong> Inner 1,500–5,000 km · Outer 13,000–25,000 km.</p>
      `;
    },
  },
  {
    id: 14,
    moduleId: 5,
    shortTitle: '14. Δv Budgeting',
    title: 'L14: Launch-to-Orbit Δv Budgeting',
    viewType: 'topdown',
    warps: [600, 3600, 14400],
    defaultWarp: 3600,
    reading:
      'Reaching equatorial GEO (35,786 km, 0°) combines surface launch, GTO boost, and inclination removal. Launching near the equator minimizes tilt AND gives maximum spin assist—while fixing inclination slowly at GEO apogee costs a fraction of turning fast in LEO! Pick Launch Site and Plane Change Strategy, then click Run Mission Profile (Cap: 13.25 km/s).',
    defaultParams: { siteId: 'kodiak', planeChangeStrategy: 'leo' },
    controls: [
      {
        type: 'select',
        key: 'siteId',
        label: 'Launch Site',
        options: [
          { value: 'kourou', label: 'Kourou (5.2° N)' },
          { value: 'kennedy', label: 'Kennedy (28.5° N)' },
          { value: 'kodiak', label: 'Kodiak (57.4° N)' },
        ],
      },
      {
        type: 'select',
        key: 'planeChangeStrategy',
        label: 'Where to Fix Inclination',
        options: [
          { value: 'leo', label: 'In Parking LEO (200 km)' },
          { value: 'apogee', label: 'Combined at GEO Apogee (35,786 km)' },
        ],
      },
      { type: 'button', action: 'runBudgetMission', label: 'Run Mission Profile', variant: 'primary' },
    ],
    getTelemetry(sim) {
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
      return [
        { label: 'Launch to LEO', value: `${b.launchDv.toFixed(2)} km/s` },
        { label: 'Transfer + Plane', value: `${b.transferAndPlaneDv.toFixed(2)} km/s` },
        { label: 'Total Δv / Cap', value: `${b.totalDv.toFixed(2)} / 13.25 km/s` },
        { label: 'Initial Tilt', value: `${b.initialIncDeg.toFixed(1)}°` },
      ];
    },
    getMath(sim) {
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
      return `
        <p><strong>${site.shortName} (${site.latDeg}° N) → GEO (0°):</strong></p>
        <p>Launch (200 km): ${b.launchDv.toFixed(2)} km/s · GTO Burn 1: ${b.burn1Dv.toFixed(2)} km/s</p>
        <p>LEO Plane Change: ${b.leoPlaneDv.toFixed(2)} km/s · Apogee Burn 2: ${b.burn2Dv.toFixed(2)} km/s</p>
        <p><strong>Total:</strong> ${b.totalDv.toFixed(2)} km/s (Cap: 13.25 km/s)</p>
      `;
    },
  },
  {
    id: 15,
    moduleId: 5,
    shortTitle: '15. Capstone Designer',
    title: 'L15: Capstone Mission Designer',
    viewType: 'globe',
    warps: [600, 3600, 14400],
    defaultWarp: 3600,
    reading:
      'You are the lead mission designer! Pick any of the four real-world Mission Briefs, select a compatible Launch Site, Azimuth β (0°–360°), and Parking Altitude, and click Launch Rocket. Once in orbit, adjust Planned Δv and Δi, Warp to Next Apsis, and Fire Burn to hit every requirement under the fuel cap!',
    defaultParams: {
      briefId: 'weather-geo',
      siteId: 'kourou',
      azimuth: 90,
      parkingAlt: 200,
      plannedDv: 0.0,
      deltaInc: 0.0,
    },
    controls: [
      {
        type: 'select',
        key: 'briefId',
        label: 'Mission Brief',
        options: CAPSTONE_BRIEFS.map((b) => ({ value: b.id, label: b.shortTitle })),
      },
      {
        type: 'select',
        key: 'siteId',
        label: 'Launch Site',
        options: LAUNCH_SITES.map((s) => ({ value: s.id, label: `${s.shortName} (${s.latDeg}° N)` })),
        showWhen: 'prelaunch',
      },
      { type: 'range', key: 'azimuth', label: 'Azimuth β', min: 0, max: 360, step: 0.5, unit: '°', showWhen: 'prelaunch' },
      { type: 'range', key: 'parkingAlt', label: 'Parking Alt', min: 200, max: 600, step: 25, unit: 'km', showWhen: 'prelaunch' },
      { type: 'button', action: 'capstoneLaunch', label: 'Launch Rocket', variant: 'primary', showWhen: 'prelaunch' },
      { type: 'range', key: 'plannedDv', label: 'Planned Δv', min: -2.5, max: 3.0, step: 0.02, unit: 'km/s', showWhen: 'inorbit' },
      { type: 'range', key: 'deltaInc', label: 'Plane Δi', min: -60, max: 60, step: 0.2, unit: '°', showWhen: 'inorbit' },
      { type: 'button', action: 'capstoneWarpApsis', label: 'Warp to Apsis', variant: 'secondary', showWhen: 'inorbit' },
      { type: 'button', action: 'capstoneFireBurn', label: 'Fire Burn', variant: 'primary', showWhen: 'inorbit' },
      { type: 'button', action: 'capstoneResetLaunch', label: 'Re-launch', variant: 'secondary', showWhen: 'inorbit' },
    ],
    getTelemetry(sim) {
      const brief = CAPSTONE_BRIEFS.find((b) => b.id === sim.params.briefId) || CAPSTONE_BRIEFS[0];
      const cap = sim.capstone;
      if (!cap.launched) {
        const site = LAUNCH_SITES.find((s) => s.id === sim.params.siteId) || LAUNCH_SITES[0];
        const inc = launchInclinationDeg(site.latDeg, sim.params.azimuth);
        const assist = launchSpinAssist(site.latDeg, sim.params.azimuth);
        const estLaunch = circularSpeed(R_EARTH + sim.params.parkingAlt) + 1.5 - assist;
        return [
          { label: 'Brief', value: brief.shortTitle },
          { label: 'Predicted Inc', value: `${inc.toFixed(1)}°` },
          { label: 'Est. Launch Δv', value: `${estLaunch.toFixed(2)} / ${brief.maxTotalDv.toFixed(2)} km/s` },
          { label: 'Status', value: 'Pre-Launch' },
        ];
      }
      const orbit = orbitFromState2D(cap.sat.pos, cap.sat.vel);
      return [
        { label: 'Brief', value: brief.shortTitle },
        { label: 'Perigee × Apogee', value: `${Math.round(orbit.hp).toLocaleString()} × ${Number.isFinite(orbit.ha) ? Math.round(orbit.ha).toLocaleString() : '∞'} km` },
        { label: 'Inclination / e', value: `${cap.incDeg.toFixed(1)}° · e=${orbit.e.toFixed(2)}` },
        { label: 'Total Δv / Cap', value: `${cap.totalDv.toFixed(2)} / ${brief.maxTotalDv.toFixed(2)} km/s` },
      ];
    },
    getMath(sim) {
      const brief = CAPSTONE_BRIEFS.find((b) => b.id === sim.params.briefId) || CAPSTONE_BRIEFS[0];
      return `
        <p><strong>${brief.title}</strong></p>
        <p>${brief.summary}</p>
        <p><strong>Formulas:</strong> v<sub>c</sub> = √(μ/r) · cos(i) = cos(φ)sin(β) · Δv<sub>burn</sub> = √(v₁² + v₂² − 2v₁v₂cosΔi)</p>
      `;
    },
  },
];

export function createInitialSimState(lessonId) {
  const lesson = LESSONS.find((l) => l.id === lessonId) || LESSONS[0];
  const params = { ...lesson.defaultParams };
  const sat5 = stateFromElements2D((R_EARTH + 400 + R_EARTH + 8000) / 2, (8000 - 400) / (8000 + 400 + 2 * R_EARTH), 0, 0);
  const sat6 = stateFromElements2D(R_EARTH + 400, 0, 0, 0);

  return {
    lessonId: lesson.id,
    playing: lesson.id !== 10 && lesson.id !== 11 && lesson.id !== 12 && lesson.id !== 14,
    simTime: 0,
    warp: lesson.defaultWarp,
    params,
    theta: 0,
    refTheta: 0,
    earthAngle: 0,
    angleSwept: 0,
    observeTimeSec: 0,
    maxLatObserved: 0,
    ellip4Angle: 0,
    ellip4Speed: 7.67,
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
    capstone: {
      launched: false,
      sat: { pos: [R_EARTH + 200, 0], vel: [0, circularSpeed(R_EARTH + 200)], trail: [] },
      incDeg: 5.2,
      totalDv: 0,
      burnCount: 0,
      stableTimeSec: 0,
    },
  };
}
