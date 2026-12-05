import assert from 'node:assert/strict';
import test from 'node:test';
import { GEO_ALT_KM, R_EARTH } from '../src/constants.js';
import {
  circularSpeed,
  computeEquatorialLaunchOutcome,
  computeMissionBudget,
  escapeSpeed,
  hohmannDeltaV,
  j2NodalDriftDegPerDay,
  launchInclinationDeg,
  launchPlaneErrorDeg,
  launchSpinAssist,
  molniyaNorthernDwellPct,
  orbitFromState2D,
  orbitalPeriod,
  stateFromElements2D,
  stepGravity2D,
} from '../src/physics.js';

test('circular and escape speeds match two-body constants', () => {
  assert.ok(Math.abs(circularSpeed(R_EARTH + 400) - 7.6726) < 0.01);
  assert.ok(Math.abs(escapeSpeed(R_EARTH + 400) - 10.85) < 0.02);
  assert.ok(Math.abs(circularSpeed(R_EARTH + 2000) - 6.901) < 0.01);
  assert.ok(Math.abs(circularSpeed(R_EARTH + GEO_ALT_KM) - 3.075) < 0.01);
});

test('orbital periods match LEO, 12h MEO, and GEO sidereal day', () => {
  const tLeoMin = orbitalPeriod(R_EARTH + 400) / 60;
  assert.ok(Math.abs(tLeoMin - 92.41) < 0.1);

  const tMeoHr = orbitalPeriod(R_EARTH + 20240) / 3600;
  assert.ok(Math.abs(tMeoHr - 12.0) < 0.05);

  const tGeoSec = orbitalPeriod(42164.17);
  assert.ok(Math.abs(tGeoSec - 86164.1) < 5);
});

test('Hohmann transfer LEO to GEO Δv matches analytical values', () => {
  const h = hohmannDeltaV(R_EARTH + 400, R_EARTH + GEO_ALT_KM);
  assert.ok(Math.abs(h.dv1 - 2.40) < 0.02);
  assert.ok(Math.abs(h.dv2 - 1.46) < 0.02);
  assert.ok(Math.abs(h.totalDv - 3.86) < 0.03);
});

test('2D orbit round-trip and Velocity-Verlet energy conservation', () => {
  const a = R_EARTH + 2500;
  const e = 0.25;
  const st = stateFromElements2D(a, e, 0.4, 0.7);
  const orb = orbitFromState2D(st.pos, st.vel);
  assert.ok(Math.abs(orb.a - a) < 1e-4);
  assert.ok(Math.abs(orb.e - e) < 1e-6);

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

test('spherical launch inclination, spin assist, and 3D launch window geometry', () => {
  // Kennedy 28.5° N at 45° NE hits ~51.6° ISS inclination
  const incIss = launchInclinationDeg(28.5, 45);
  assert.ok(Math.abs(incIss - 51.6) < 0.2);
  assert.ok(launchSpinAssist(28.5, 90) > launchSpinAssist(57.4, 90));

  // Vandenberg 34.7° N at 189.3° SSW hits ~97.6° SSO
  const incSso = launchInclinationDeg(34.7, 189.3);
  assert.ok(Math.abs(incSso - 97.6) < 0.3);

  // At ascending node lon=0, lat=0, launching at azimuth (90 - 51.6) gives zero error against 51.6° RAAN=0 plane
  const errZero = launchPlaneErrorDeg(0, 0, 90 - 51.6, 51.6, 0);
  assert.ok(errZero < 0.05);
});

test('J2 SSO precession and Molniya northern dwell calculations', () => {
  const drift = j2NodalDriftDegPerDay(600, 0, 97.8);
  assert.ok(Math.abs(drift - 0.986) < 0.15);

  const dwell = molniyaNorthernDwellPct(600, 39870, 63.4, 45, 270);
  assert.ok(dwell > 65);
});

test('equatorial launch and GEO mission budgeting enforce physical limits', () => {
  assert.equal(computeEquatorialLaunchOutcome('east', 90).success, true);
  assert.equal(computeEquatorialLaunchOutcome('west', 90).success, false);
  assert.equal(computeEquatorialLaunchOutcome('vertical', 90).success, false);

  const kourouApogee = computeMissionBudget({
    siteLatDeg: 5.2,
    azDeg: 90,
    parkingAltKm: 200,
    targetHpKm: GEO_ALT_KM,
    targetHaKm: GEO_ALT_KM,
    targetIncDeg: 0,
    planeChangeStrategy: 'apogee',
  });
  assert.ok(kourouApogee.totalDv < 13.0);

  const kennedyLeoPlane = computeMissionBudget({
    siteLatDeg: 28.5,
    azDeg: 90,
    parkingAltKm: 200,
    targetHpKm: GEO_ALT_KM,
    targetHaKm: GEO_ALT_KM,
    targetIncDeg: 0,
    planeChangeStrategy: 'leo',
  });
  assert.ok(kennedyLeoPlane.totalDv > 15.0);

  const kodiakApogee = computeMissionBudget({
    siteLatDeg: 57.4,
    azDeg: 90,
    parkingAltKm: 200,
    targetHpKm: GEO_ALT_KM,
    targetHaKm: GEO_ALT_KM,
    targetIncDeg: 0,
    planeChangeStrategy: 'apogee',
  });
  assert.ok(kodiakApogee.totalDv > 13.5);
});
