// Physical constants and shared curriculum presets for ASGC Orbital Mechanics Tool

export const MU_EARTH = 398600.4418; // km^3 / s^2
export const R_EARTH = 6371.0; // mean radius, km
export const R_EARTH_EQ = 6378.14; // equatorial radius, km
export const T_SIDEREAL = 86164.0905; // sidereal day, s (23h 56m 4s)
export const OMEGA_EARTH = (2 * Math.PI) / T_SIDEREAL; // rad/s
export const V_EQ_SPIN = (2 * Math.PI * R_EARTH_EQ) / T_SIDEREAL; // ~0.4651 km/s
export const SPEED_OF_LIGHT_KM_S = 299792.458;
export const G0_M_S2 = 9.80665;
export const H_ATMOS = 100; // Karman line, km
export const H_SAFE_MIN = 150; // minimum safe orbital perigee, km
export const LAUNCH_LOSS_DV = 1.5; // conceptual gravity + drag loss, km/s
export const GEO_ALT_KM = 35786; // standard equatorial GEO altitude, km
export const GEO_RADIUS_KM = R_EARTH_EQ + GEO_ALT_KM; // ~42164.14 km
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

export const CAPSTONE_BRIEFS = [
  {
    id: 'weather-geo',
    title: '1. Hurricane & Weather Watch (GEO)',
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
    hint: 'Launch East from Kourou (5.2° N) into 200 km LEO, transfer to GEO apogee, and combine circularization with the 5.2° plane change.',
  },
  {
    id: 'disaster-sso',
    title: '2. Rapid Disaster Mapping (SSO)',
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
    hint: 'Launch South-Southwest (β ≈ 189.3°) from Vandenberg (34.7° N) straight into a 550 km retrograde SSO.',
  },
  {
    id: 'arctic-molniya',
    title: '3. Arctic Polar Broadband (Molniya HEO)',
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
    hint: 'Launch from Baikonur (45.6° N) or Kodiak (57.4° N) into a 500 km LEO at ~63.4° inclination, then fire a +2.4 km/s prograde boost at perigee.',
  },
  {
    id: 'nav-meo',
    title: '4. Global Navigation Mesh (MEO)',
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
    hint: 'Launch from Kennedy (28.5° N) at azimuth β ≈ 40.7° NE (or 139.3° SE) for 55° inclination, then perform a 2-burn Hohmann transfer to 20,200 km.',
  },
];

export const VAN_ALLEN_BELTS = [
  { name: 'Inner Proton Belt', minAltKm: 1500, maxAltKm: 5000, color: 'rgba(249, 115, 22, 0.22)' },
  { name: 'Outer Electron Belt', minAltKm: 13000, maxAltKm: 25000, color: 'rgba(239, 68, 68, 0.18)' },
];
