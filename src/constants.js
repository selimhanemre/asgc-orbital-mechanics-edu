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

// Five standalone launch missions mapped to Module 5 (Lessons 13-17)
export const MISSION_BRIEFS = {
  13: {
    id: 'weather-geo',
    lessonId: 13,
    title: 'Mission 1: Hurricane & Weather Watch (GEO)',
    shortTitle: 'Hurricane Watch (GEO)',
    summary:
      'Park a weather imager continuously above the Atlantic equator (35,786 km circular, i ≤ 2°) within a 13.25 km/s surface-to-GEO rocket cap.',
    targetAltMin: 35186,
    targetAltMax: 36386,
    maxEcc: 0.03,
    targetIncMin: 0,
    targetIncMax: 2.0,
    maxTotalDv: 13.25,
    mode: 'circular',
    requiresWindow: false,
    defaultSite: 'kourou',
    defaultAzimuth: 90,
    defaultParkingAlt: 200,
    hint: 'Launch East (90°) from Kourou (5.2° N) into 200 km LEO, burn +2.46 km/s to GEO apogee, then combine circularization (+1.48 km/s) with a −5.2° plane change.',
  },
  14: {
    id: 'disaster-sso',
    lessonId: 14,
    title: 'Mission 2: Rapid Disaster Mapping (SSO)',
    shortTitle: 'Disaster Mapping (SSO)',
    summary:
      'Place a sharp optical camera in a circular 550 km Sun-Synchronous Orbit (i ≈ 97.6°) within a 9.50 km/s launcher cap.',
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
    hint: 'Launch South-Southwest (β ≈ 189.3°) from Vandenberg (34.7° N) straight into a 550 km retrograde SSO.',
  },
  15: {
    id: 'arctic-molniya',
    lessonId: 15,
    title: 'Mission 3: Arctic Polar Broadband (Molniya HEO)',
    shortTitle: 'Arctic Broadband (Molniya)',
    summary:
      'Deliver a communications relay into a high-eccentricity Molniya orbit (hp ≥ 500 km, ha ≥ 35,000 km, e ≥ 0.70, i ≈ 63.4°) under 12.20 km/s.',
    targetHpMin: 500,
    targetHaMin: 35000,
    minEcc: 0.7,
    targetIncMin: 60.9,
    targetIncMax: 65.9,
    maxTotalDv: 12.2,
    mode: 'elliptical',
    requiresWindow: false,
    defaultSite: 'baikonur',
    defaultAzimuth: 90,
    defaultParkingAlt: 550,
    hint: 'Launch from Kodiak (57.4° N, β ≈ 56.2°) or Baikonur (45.6° N, β ≈ 39.8°) into 550 km LEO at ~63.4°, then fire ~+2.43 km/s prograde at perigee.',
  },
  16: {
    id: 'nav-meo',
    lessonId: 16,
    title: 'Mission 4: Global Navigation Mesh (MEO)',
    shortTitle: 'Navigation Mesh (MEO)',
    summary:
      'Insert a navigation satellite into a 12-hour circular MEO (20,200 km, i ≈ 55°) within a 12.80 km/s total Δv cap.',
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
  17: {
    id: 'iss-rendezvous',
    lessonId: 17,
    title: 'Mission 5: Space Station Crew Rendezvous (LEO)',
    shortTitle: 'Station Rendezvous (LEO)',
    summary:
      'Wait for the launch window and insert a crew capsule into the Space Station’s circular 400 km, 51.6° plane (plane error ≤ 2.5°) within 9.50 km/s.',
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
    hint: 'Pick a site with latitude ≤ 51.6° (like Kennedy 28.5° N), scrub the clock until Window is OPEN (≤ 2.5° plane error), aim NE/SE for 51.6° (β ≈ 45° or 135°), and launch to 400 km.',
  },
};
