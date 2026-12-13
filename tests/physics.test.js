import assert from 'node:assert/strict';
import test from 'node:test';
import { GEO_ALT_KM, R_EARTH, T_SIDEREAL } from '../src/constants.js';
import {
  circularSpeed,
  computeEquatorialLaunchOutcome,
  computeLaunchArgInPlane,
  computeMissionBudget,
  escapeSpeed,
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
  predictApogeeSubpoints,
  stateFromElements2D,
  stepGravity2D,
} from '../src/physics.js';

test('circular and escape speeds match equatorial Earth constants', () => {
  assert.ok(Math.abs(circularSpeed(R_EARTH + 345) - 7.7) < 0.002);
  assert.ok(Math.abs(circularSpeed(R_EARTH + 400) - 7.669) < 0.01);
  assert.ok(Math.abs(escapeSpeed(R_EARTH + 400) - 10.845) < 0.02);
  assert.ok(Math.abs(circularSpeed(R_EARTH + 2000) - 6.898) < 0.01);
  assert.ok(Math.abs(circularSpeed(R_EARTH + GEO_ALT_KM) - 3.075) < 0.01);
});

test('orbital periods match LEO, 12h MEO, and exact GEO sidereal day', () => {
  const tLeoMin = orbitalPeriod(R_EARTH + 400) / 60;
  assert.ok(Math.abs(tLeoMin - 92.56) < 0.1);

  const tMeoHr = orbitalPeriod(R_EARTH + 20200) / 3600;
  assert.ok(Math.abs(tMeoHr - 11.97) < 0.1);

  const tGeoSec = orbitalPeriod(R_EARTH + GEO_ALT_KM);
  assert.ok(Math.abs(tGeoSec - T_SIDEREAL) < 1.0);
});

test('Hohmann transfer LEO to GEO Δv matches analytical values', () => {
  const h = hohmannDeltaV(R_EARTH + 400, R_EARTH + GEO_ALT_KM);
  assert.ok(Math.abs(h.dv1 - 2.4) < 0.02);
  assert.ok(Math.abs(h.dv2 - 1.46) < 0.02);
  assert.ok(Math.abs(h.totalDv - 3.86) < 0.03);
});

test('2D orbit round-trip, GEO lock helper, and Velocity-Verlet energy conservation', () => {
  const a = R_EARTH + 2500;
  const e = 0.25;
  const st = stateFromElements2D(a, e, 0.4, 0.7);
  const orb = orbitFromState2D(st.pos, st.vel);
  assert.ok(Math.abs(orb.a - a) < 1e-4);
  assert.ok(Math.abs(orb.e - e) < 1e-6);

  const geoSt = stateFromElements2D(R_EARTH + GEO_ALT_KM, 0, 0, 0);
  const geoOrb = orbitFromState2D(geoSt.pos, geoSt.vel);
  assert.equal(isGeoLockedOrbit(geoOrb, 0), true);
  assert.equal(isGeoLockedOrbit(geoOrb, 5), false);

  let { pos, vel } = stateFromElements2D(R_EARTH + 2000, 0, 0, 0);
  const initialEnergy = orbitFromState2D(pos, vel).energy;
  for (let i = 0; i < 100; i += 1) {
    const next = stepGravity2D(pos, vel, 60, 8);
    pos = next.pos;
    vel = next.vel;
  }
  const finalEnergy = orbitFromState2D(pos, vel).energy;
  assert.ok(Math.abs(finalEnergy - initialEnergy) < 1e-4);
});

test('spherical launch inclination, spin assist, and 3D plane alignment', () => {
  const incIss = launchInclinationDeg(28.5, 45);
  assert.ok(Math.abs(incIss - 51.6) < 0.2);
  assert.ok(launchSpinAssist(28.5, 90) > launchSpinAssist(57.4, 90));

  const incSso = launchInclinationDeg(34.7, 189.3);
  assert.ok(Math.abs(incSso - 97.6) < 0.3);

  const errZero = launchPlaneErrorDeg(0, 0, 90 - 51.6, 51.6, 0);
  assert.ok(errZero < 0.05);
  assert.ok(planeAngleDiffDeg(51.6, 0, 51.6, 0) < 1e-6);
});

test('J2 SSO precession and Molniya northern dwell calculations', () => {
  const drift = j2NodalDriftDegPerDay(700, 0, 98.2);
  assert.ok(Math.abs(drift - 0.986) < 0.06);

  const rp = R_EARTH + 600;
  const ra = rp * (1.72 / 0.28);
  const ha = ra - R_EARTH;
  const dwell = molniyaNorthernDwellPct(600, ha, 63.4, 45, 270);
  assert.ok(dwell >= 65);
});

test('L10 equatorial ascent and L11 apogee Δv share budgeting enforce physical limits', () => {
  assert.equal(computeEquatorialLaunchOutcome('east', 85, 70).success, true);
  assert.equal(computeEquatorialLaunchOutcome('west', 90, 70).success, false);
  assert.equal(computeEquatorialLaunchOutcome('east', 50, 70).success, false); // shallow tilt fails
  assert.equal(computeEquatorialLaunchOutcome('east', 90, 20).success, false); // low turn drag fails

  const kourouApogee = computeMissionBudget({
    siteLatDeg: 5.2,
    azDeg: 90,
    parkingAltKm: 200,
    targetHpKm: GEO_ALT_KM,
    targetHaKm: GEO_ALT_KM,
    targetIncDeg: 0,
    apogeeSharePct: 100,
  });
  assert.ok(kourouApogee.totalDv < 13.0);

  const kennedyLeoPlane = computeMissionBudget({
    siteLatDeg: 28.5,
    azDeg: 90,
    parkingAltKm: 200,
    targetHpKm: GEO_ALT_KM,
    targetHaKm: GEO_ALT_KM,
    targetIncDeg: 0,
    apogeeSharePct: 0,
  });
  assert.ok(kennedyLeoPlane.totalDv > 15.0);

  const kodiakApogee = computeMissionBudget({
    siteLatDeg: 57.4,
    azDeg: 90,
    parkingAltKm: 200,
    targetHpKm: GEO_ALT_KM,
    targetHaKm: GEO_ALT_KM,
    targetIncDeg: 0,
    apogeeSharePct: 100,
  });
  assert.ok(kodiakApogee.totalDv > 13.5);
});

test('GEO Gulf of Mexico, launch-plane placement, and US/Russia Molniya apogee helpers match orbital geometry', () => {
  assert.equal(isGeoGulfAligned(-90), true);
  assert.equal(isGeoGulfAligned(-10), false);

  const uArg = computeLaunchArgInPlane(5.2, -52.8, 5.2, -142.8);
  assert.ok(Math.abs(uArg - Math.PI / 2) < 0.02);

  // 12h Molniya with omega=270 deg (apogee North), raan=90 deg -> apogee ECI lon=180 -> lon1 ~ +90 E (Russia), lon2 ~ -90 W (US)
  const aMol = (R_EARTH + 550 + R_EARTH + 39870) / 2;
  const eMol = (39870 - 550) / (39870 + 550 + 2 * R_EARTH);
  const perigeeSt = stateFromElements2D(aMol, eMol, (270 * Math.PI) / 180, 0);
  const pred = predictApogeeSubpoints(perigeeSt.pos, perigeeSt.vel, 63.4, 90, 0);
  assert.ok(pred.apogeeLatDeg > 60);
  assert.equal(isMolniyaUsRussiaAligned(pred), true);

  // Inverted southern apogee (omega=90 deg) fails Northern US/Russia requirement
  const badSt = stateFromElements2D(aMol, eMol, (90 * Math.PI) / 180, 0);
  const badPred = predictApogeeSubpoints(badSt.pos, badSt.vel, 63.4, 90, 0);
  assert.ok(badPred.apogeeLatDeg < -60);
  assert.equal(isMolniyaUsRussiaAligned(badPred), false);
});
