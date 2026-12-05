import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateChallenge } from '../src/challenges.js';
import { GEO_ALT_KM, R_EARTH } from '../src/constants.js';
import { LESSONS, createInitialSimState } from '../src/lessons.js';
import {
  circularSpeed,
  combinedBurnDeltaV,
  computeEquatorialLaunchOutcome,
  computeMissionBudget,
  hohmannDeltaV,
  launchInclinationDeg,
  launchSpinAssist,
  stateFromElements2D,
} from '../src/physics.js';

test('all 15 lessons start in an uncompleted default challenge state', () => {
  for (const lesson of LESSONS) {
    const sim = createInitialSimState(lesson.id);
    const res = evaluateChallenge(lesson.id, sim);
    assert.equal(res.passed, false, `Lesson ${lesson.id} should not pass initially`);
  }
});

test('L1-L6 challenges pass when physical targets are reached', () => {
  // L1
  const s1 = createInitialSimState(1);
  s1.cannon = {
    launched: true,
    pos: [R_EARTH + 2000, 0],
    vel: [0, 6.9],
    sweptAngle: Math.PI * 2.01,
    impacted: false,
    escaped: false,
    completedOrbit: true,
    launchSpeedUsed: 6.9,
  };
  assert.equal(evaluateChallenge(1, s1).passed, true);

  // L2
  const s2 = createInitialSimState(2);
  s2.params.altitude = 13313;
  s2.observeTimeSec = 2.1;
  assert.equal(evaluateChallenge(2, s2).passed, true);

  // L3
  const s3 = createInitialSimState(3);
  s3.params.altitude = 20240;
  s3.angleSwept = Math.PI + 0.1;
  assert.equal(evaluateChallenge(3, s3).passed, true);

  // L4
  const s4 = createInitialSimState(4);
  s4.params.perigeeSpeed = 9.12;
  assert.equal(evaluateChallenge(4, s4).passed, true);

  // L5
  const s5 = createInitialSimState(5);
  const c5 = stateFromElements2D(R_EARTH + 8000, 0, 0, 0);
  s5.sat.pos = c5.pos;
  s5.sat.vel = c5.vel;
  assert.equal(evaluateChallenge(5, s5).passed, true);

  // L6
  const s6 = createInitialSimState(6);
  const c6 = stateFromElements2D(R_EARTH + GEO_ALT_KM, 0, 0, 0);
  s6.sat.pos = c6.pos;
  s6.sat.vel = c6.vel;
  s6.dvUsed = 3.86;
  assert.equal(evaluateChallenge(6, s6).passed, true);
});

test('L7-L14 challenges pass when physical targets are reached', () => {
  // L7
  const s7 = createInitialSimState(7);
  s7.params.inclination = 90;
  s7.maxLatObserved = 89.5;
  assert.equal(evaluateChallenge(7, s7).passed, true);

  // L8
  const s8 = createInitialSimState(8);
  s8.params.altitude = GEO_ALT_KM;
  s8.observeTimeSec = 3.1;
  assert.equal(evaluateChallenge(8, s8).passed, true);

  // L9
  const s9 = createInitialSimState(9);
  s9.params.explorerMode = 'molniya';
  s9.params.apogeeAlt = 39870;
  s9.params.inclination = 63.4;
  assert.equal(evaluateChallenge(9, s9).passed, true);

  // L10
  const s10 = createInitialSimState(10);
  s10.params.launchDir = 'east';
  s10.params.pitchPct = 90;
  s10.launchAnim = { launched: true, progress: 1, outcomeObj: computeEquatorialLaunchOutcome('east', 90) };
  assert.equal(evaluateChallenge(10, s10).passed, true);

  // L11
  const s11 = createInitialSimState(11);
  s11.launchedOrbit = {
    siteId: 'kennedy',
    siteName: 'Kennedy',
    incDeg: launchInclinationDeg(28.5, 45),
    spinAssist: launchSpinAssist(28.5, 45),
  };
  assert.equal(evaluateChallenge(11, s11).passed, true);

  // L12
  const s12 = createInitialSimState(12);
  s12.launchedOrbit = {
    siteId: 'kennedy',
    siteName: 'Kennedy',
    incDeg: 51.6,
    planeErrorDeg: 1.2,
    planeChangeDvSpent: 0.16,
  };
  assert.equal(evaluateChallenge(12, s12).passed, true);

  // L13
  const s13 = createInitialSimState(13);
  s13.params.altitude = 600;
  s13.params.eccentricity = 0.0;
  s13.params.inclination = 97.8;
  assert.equal(evaluateChallenge(13, s13).passed, true);

  // L14
  const s14 = createInitialSimState(14);
  s14.missionAnim = {
    launched: true,
    progress: 1,
    budgetObj: computeMissionBudget({
      siteLatDeg: 5.2,
      azDeg: 90,
      parkingAltKm: 200,
      targetHpKm: GEO_ALT_KM,
      targetHaKm: GEO_ALT_KM,
      targetIncDeg: 0,
      planeChangeStrategy: 'apogee',
    }),
  };
  assert.equal(evaluateChallenge(14, s14).passed, true);
});

test('L15 Capstone all 4 mission briefs are physically solvable within Δv caps', () => {
  // Brief 1: Hurricane Watch (GEO from Kourou + Apogee plane change)
  const b1 = createInitialSimState(15);
  b1.params.briefId = 'weather-geo';
  const geo = stateFromElements2D(R_EARTH + GEO_ALT_KM, 0, 0, 0);
  const h1 = hohmannDeltaV(R_EARTH + 200, R_EARTH + GEO_ALT_KM);
  const launch1 = circularSpeed(R_EARTH + 200) + 1.5 - launchSpinAssist(5.2, 90);
  const burn2Comb = combinedBurnDeltaV(1.6, 3.075, 5.2);
  b1.capstone = {
    launched: true,
    sat: { pos: geo.pos, vel: geo.vel, trail: [] },
    incDeg: 0,
    totalDv: launch1 + h1.dv1 + burn2Comb,
    burnCount: 2,
    stableTimeSec: 3.1,
  };
  assert.equal(evaluateChallenge(15, b1).passed, true);

  // Brief 2: Disaster Mapping (SSO from Vandenberg)
  const b2 = createInitialSimState(15);
  b2.params.briefId = 'disaster-sso';
  const sso = stateFromElements2D(R_EARTH + 550, 0, 0, 0);
  const launch2 = circularSpeed(R_EARTH + 550) + 1.5 - launchSpinAssist(34.7, 189.3);
  b2.capstone = {
    launched: true,
    sat: { pos: sso.pos, vel: sso.vel, trail: [] },
    incDeg: launchInclinationDeg(34.7, 189.3),
    totalDv: launch2,
    burnCount: 0,
    stableTimeSec: 3.1,
  };
  assert.equal(evaluateChallenge(15, b2).passed, true);

  // Brief 3: Arctic Broadband (Molniya from Kodiak, β ≈ 56.2° NE → i = 63.4°)
  const b3 = createInitialSimState(15);
  b3.params.briefId = 'arctic-molniya';
  const aMol = (R_EARTH + 550 + R_EARTH + 39870) / 2;
  const eMol = (39870 - 550) / (39870 + 550 + 2 * R_EARTH);
  const mol = stateFromElements2D(aMol, eMol, 0, 0);
  const launch3 = circularSpeed(R_EARTH + 550) + 1.5 - launchSpinAssist(57.4, 56.2);
  b3.capstone = {
    launched: true,
    sat: { pos: mol.pos, vel: mol.vel, trail: [] },
    incDeg: launchInclinationDeg(57.4, 56.2),
    totalDv: launch3 + 2.43,
    burnCount: 1,
    stableTimeSec: 3.1,
  };
  assert.equal(evaluateChallenge(15, b3).passed, true);

  // Brief 4: Navigation Mesh (MEO from Kennedy)
  const b4 = createInitialSimState(15);
  b4.params.briefId = 'nav-meo';
  const meo = stateFromElements2D(R_EARTH + 20200, 0, 0, 0);
  const h4 = hohmannDeltaV(R_EARTH + 200, R_EARTH + 20200);
  const launch4 = circularSpeed(R_EARTH + 200) + 1.5 - launchSpinAssist(28.5, 40.7);
  b4.capstone = {
    launched: true,
    sat: { pos: meo.pos, vel: meo.vel, trail: [] },
    incDeg: launchInclinationDeg(28.5, 40.7),
    totalDv: launch4 + h4.totalDv,
    burnCount: 2,
    stableTimeSec: 3.1,
  };
  assert.equal(evaluateChallenge(15, b4).passed, true);
});
