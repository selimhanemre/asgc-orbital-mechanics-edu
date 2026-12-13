// Physical constants and shared curriculum presets for OrbitLab Edu

export const MU_EARTH = 398600.4418; // Earth gravitational parameter GM, km^3 / s^2
export const R_EARTH_MEAN = 6371.0; // mean radius, km
export const R_EARTH = 6378.14; // equatorial radius used consistently so 35,786 km = exact GEO, km
export const R_EARTH_EQ = 6378.14;
export const T_SIDEREAL = 86164.0905; // sidereal day, s (23h 56m 4s)
export const OMEGA_EARTH = (2 * Math.PI) / T_SIDEREAL; // rad/s
export const V_EQ_SPIN = (2 * Math.PI * R_EARTH_EQ) / T_SIDEREAL; // ~0.4651 km/s
export const SPEED_OF_LIGHT_KM_S = 299792.458;
export const G0_M_S2 = 9.80665;
export const H_ATMOS = 100; // Karman line, km
export const H_SAFE_MIN = 150; // minimum safe orbital perigee, km
export const LAUNCH_LOSS_DV = 1.5; // conceptual gravity + drag loss, km/s
export const GEO_ALT_KM = 35786; // standard equatorial GEO altitude, km
export const GEO_RADIUS_KM = R_EARTH_EQ + GEO_ALT_KM; // 42164.14 km (period = T_SIDEREAL)
export const J2_EARTH = 1.08262668e-3;

export const TIME_WARPS = [
  { value: 1, label: '1× (Real-time)', short: '1×' },
  { value: 60, label: '60× (1 sec = 1 min)', short: '60×' },
  { value: 600, label: '600× (1 sec = 10 mins)', short: '600×' },
  { value: 3600, label: '3600× (1 sec = 1 hr)', short: '3600×' },
  { value: 14400, label: '14400× (1 sec = 4 hrs)', short: '14400×' },
];

export const LAUNCH_SITES = [
  {
    id: 'kourou',
    name: 'Kourou (Guiana)',
    shortName: 'Kourou',
    latDeg: 5.2,
    lonDeg: -52.8,
  },
  {
    id: 'kennedy',
    name: 'Kennedy Space Center',
    shortName: 'Kennedy',
    latDeg: 28.5,
    lonDeg: -80.6,
  },
  {
    id: 'vandenberg',
    name: 'Vandenberg SFB',
    shortName: 'Vandenberg',
    latDeg: 34.7,
    lonDeg: -120.6,
  },
  {
    id: 'baikonur',
    name: 'Baikonur Cosmodrome',
    shortName: 'Baikonur',
    latDeg: 45.6,
    lonDeg: 63.3,
  },
  {
    id: 'kodiak',
    name: 'Pacific Spaceport (Kodiak)',
    shortName: 'Kodiak',
    latDeg: 57.4,
    lonDeg: -152.3,
  },
];

// Five standalone launch missions mapped to Module 5 (Lessons 13-17, ordered by difficulty)
export const MISSION_BRIEFS = {
  13: {
    id: 'disaster-sso',
    lessonId: 13,
    title: 'Mission 1: Rapid Disaster Mapping (SSO)',
    shortTitle: 'Disaster Mapping (SSO)',
    summary:
      'Place a sharp optical camera into a circular 550 km Sun-Synchronous Orbit (i ≈ 97.6°) directly from launch—zero post-launch burns needed—within 9.50 km/s.',
    targetAltMin: 450,
    targetAltMax: 650,
    maxEcc: 0.02,
    targetIncMin: 96.4,
    targetIncMax: 98.8,
    maxTotalDv: 9.5,
    mode: 'circular',
    requiresWindow: false,
    defaultSite: 'vandenberg',
    defaultAzimuth: 180,
    defaultParkingAlt: 550,
    hint: 'Launch South-Southwest (β ≈ 189.3°) from Vandenberg (34.7° N) straight into 550 km retrograde SSO.',
  },
  14: {
    id: 'nav-meo',
    lessonId: 14,
    title: 'Mission 2: Global Navigation Mesh (MEO)',
    shortTitle: 'Navigation Mesh (MEO)',
    summary:
      'Insert a navigation satellite into a 12-hour circular MEO (20,200 km, i ≈ 55°) using a two-burn Hohmann transfer within a 12.80 km/s cap.',
    targetAltMin: 19700,
    targetAltMax: 20700,
    maxEcc: 0.03,
    targetIncMin: 52.5,
    targetIncMax: 57.5,
    maxTotalDv: 12.8,
    mode: 'circular',
    requiresWindow: false,
    defaultSite: 'kennedy',
    defaultAzimuth: 90,
    defaultParkingAlt: 200,
    hint: 'Launch from Kennedy (28.5° N) at β ≈ 40.7° NE (or 139.3° SE) for 55° inclination, then use a 2-burn Hohmann transfer (+1.92 km/s, then +1.47 km/s) to 20,200 km.',
  },
  15: {
    id: 'iss-rendezvous',
    lessonId: 15,
    title: 'Mission 3: Space Station Crew Rendezvous (LEO)',
    shortTitle: 'Station Rendezvous (LEO)',
    summary:
      'Wait for the launch window and insert a crew capsule directly into the Space Station’s circular 400 km, 51.6° plane (plane error ≤ 2.5°) within 9.50 km/s.',
    targetAltMin: 350,
    targetAltMax: 450,
    maxEcc: 0.02,
    targetIncMin: 50.1,
    targetIncMax: 53.1,
    targetRaanDeg: 0,
    maxPlaneErrorDeg: 2.5,
    maxTotalDv: 9.5,
    mode: 'circular',
    requiresWindow: true,
    defaultSite: 'kennedy',
    defaultAzimuth: 90,
    defaultParkingAlt: 400,
    hint: 'Pick a site with latitude ≤ 51.6° (Kennedy 28.5° N), scrub/wait until Window is OPEN (≤ 2.5° plane error), aim NE/SE for 51.6° (β ≈ 45° or 135°), and launch to 400 km.',
  },
  16: {
    id: 'weather-geo',
    lessonId: 16,
    title: 'Mission 4: Hurricane Watch Over Gulf of Mexico (GEO)',
    shortTitle: 'Hurricane Watch (GEO)',
    summary:
      'Time your Hohmann burn in LEO so your weather satellite climbs into circular Geostationary Orbit (35,786 km, i ≤ 2°) stationary over the Gulf of Mexico (75°–105° W) within 13.25 km/s.',
    targetAltMin: 35186,
    targetAltMax: 36386,
    maxEcc: 0.03,
    targetIncMin: 0,
    targetIncMax: 2.0,
    targetLonMin: -105,
    targetLonMax: -75,
    maxTotalDv: 13.25,
    mode: 'circular',
    requiresWindow: false,
    defaultSite: 'kourou',
    defaultAzimuth: 90,
    defaultParkingAlt: 200,
    hint: 'Launch East (90°) from Kourou (5.2° N) into 200 km LEO. Preview +2.46 km/s, wait until the yellow A* crosshair enters the Gulf of Mexico box, burn, Warp to Apsis, then circularize (+1.48 km/s) with Δi = −5.2°.',
  },
  17: {
    id: 'arctic-molniya',
    lessonId: 17,
    title: 'Mission 5: Arctic Broadband Relay (Molniya HEO)',
    shortTitle: 'Arctic Broadband (Molniya)',
    summary:
      'Deliver an Arctic relay into a 12-hour 63.4° Molniya orbit (hp ≥ 500 km, ha ≥ 35,000 km, e ≥ 0.70) whose two high Northern apogees alternate over Russia and the United States within 12.20 km/s.',
    targetHpMin: 500,
    targetHaMin: 35000,
    minEcc: 0.7,
    targetIncMin: 60.9,
    targetIncMax: 65.9,
    minNorthernApogeeLat: 35,
    russiaLonRange: [35, 150],
    usLonRange: [-145, -55],
    maxTotalDv: 12.2,
    mode: 'elliptical',
    requiresWindow: false,
    defaultSite: 'baikonur',
    defaultAzimuth: 90,
    defaultParkingAlt: 550,
    hint: 'Launch from Baikonur (45.6° N, β ≈ 39.8°) or Kodiak (57.4° N, β ≈ 56.2°) into 550 km LEO. Preview +2.43 km/s, wait until the rocket passes over the Southern Ocean so A₁/A₂ turn green over Russia & North America, then Fire Burn.',
  },
};
