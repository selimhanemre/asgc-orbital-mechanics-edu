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

test('all 17 lessons start in an uncompleted default challenge state', () => {
  assert.equal(LESSONS.length, 17);
  for (const lesson of LESSONS) {
    const sim = createInitialSimState(lesson.id);
    const res = evaluateChallenge(lesson.id, sim);
    assert.equal(res.passed, false, `Lesson ${lesson.id} should not pass initially`);
    assert.ok(Array.isArray(lesson.slides) && lesson.slides.length >= 3 && lesson.slides.length <= 5);
    assert.ok(Array.isArray(lesson.legend) && lesson.legend.length >= 2);
  }
});

test('M1-M2 (L1-L6) challenges pass when physical targets are reached', () => {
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

  // L2 (merged Size, Speed & Period: 12h target)
  const s2 = createInitialSimState(2);
  s2.params.altitude = 20200;
  s2.angleSwept = Math.PI + 0.1;
  assert.equal(evaluateChallenge(2, s2).passed, true);

  // L3 (Orbit Regimes: GEO lock requires being within +-45 deg of Ground Station)
  const s3 = createInitialSimState(3);
  s3.params.altitude = GEO_ALT_KM;
  s3.observeTimeSec = 3.1;
  assert.equal(evaluateChallenge(3, s3).passed, false); // initially offset by 180 deg!
  s3.theta = 0.4; // ~23 deg off Pin (< 45 deg)
  assert.equal(evaluateChallenge(3, s3).passed, true);

  // L4 (345 km clean 7.70 km/s circular base; 9.17 km/s hits 10,000 km apogee)
  const s4 = createInitialSimState(4);
  s4.params.perigeeSpeed = 7.7;
  assert.equal(evaluateChallenge(4, s4).passed, false);
  s4.params.perigeeSpeed = 9.17;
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

test('M3-M4 (L7-L12) challenges pass when physical targets are reached', () => {
  // L7: i = 55 deg at 20,200 km
  const s7 = createInitialSimState(7);
  s7.params.inclination = 55;
  s7.params.altitude = 20200;
  s7.maxLatObserved = 54.5;
  assert.equal(evaluateChallenge(7, s7).passed, true);

  // L8: SSO J2 drift
  const s8 = createInitialSimState(8);
  s8.params.altitude = 700;
  s8.params.inclination = 98.2;
  assert.equal(evaluateChallenge(8, s8).passed, true);

  // L9: Molniya HEO (i = 63.4, e >= 0.70)
  const s9 = createInitialSimState(9);
  s9.params.inclination = 63.4;
  s9.params.eccentricity = 0.72;
  assert.equal(evaluateChallenge(9, s9).passed, true);

  // L10: Equatorial Launch (East, tilt >= 75%, turnStart in [45, 130])
  const s10 = createInitialSimState(10);
  s10.params.launchDir = 'east';
  s10.params.tiltPct = 85;
  s10.params.turnStartKm = 70;
  s10.launchAnim = {
    launched: true,
    progress: 1,
    outcomeObj: computeEquatorialLaunchOutcome('east', 85, 70),
  };
  assert.equal(evaluateChallenge(10, s10).passed, true);

  // L11: Global Launch Sites & Apogee Δv planning
  const s11 = createInitialSimState(11);
  s11.missionAnim = {
    launched: true,
    progress: 1,
    budgetObj: computeMissionBudget({
      siteLatDeg: 5.2,
      azDeg: 90,
      parkingAltKm: 200,
      targetHpKm: GEO_ALT_KM,
      targetHaKm: GEO_ALT_KM,
      targetIncDeg: 0,
      apogeeSharePct: 100,
    }),
  };
  assert.equal(evaluateChallenge(11, s11).passed, true);

  // L12: Launch Windows & Plane Alignment
  const s12 = createInitialSimState(12);
  s12.launchedOrbit = {
    siteId: 'kennedy',
    siteName: 'Kennedy',
    incDeg: 51.6,
    raanDeg: 0,
    altitudeKm: 400,
    planeErrorDeg: 1.2,
    planeChangeDvSpent: 0.16,
  };
  assert.equal(evaluateChallenge(12, s12).passed, true);
});

test('M5 (L13-L17) ordered Launch Missions enforce Difficulty, Gulf GEO, and US/Russia Molniya specs', () => {
  // L13: Disaster Mapping (SSO - 0 post-launch burns)
  const m13 = createInitialSimState(13);
  const sso = stateFromElements2D(R_EARTH + 550, 0, 0, 0);
  const launch13 = circularSpeed(R_EARTH + 550) + 1.5 - launchSpinAssist(34.7, 189.3);
  m13.mission = {
    launched: true,
    sat: { pos: sso.pos, vel: sso.vel, trail: [] },
    incDeg: launchInclinationDeg(34.7, 189.3),
    raanDeg: 0,
    totalDv: launch13,
    burnCount: 0,
    stableTimeSec: 3.1,
  };
  assert.equal(evaluateChallenge(13, m13).passed, true);

  // L14: Navigation Mesh (MEO - 2-burn Hohmann)
  const m14 = createInitialSimState(14);
  const meo = stateFromElements2D(R_EARTH + 20200, 0, 0, 0);
  const h14 = hohmannDeltaV(R_EARTH + 200, R_EARTH + 20200);
  const launch14 = circularSpeed(R_EARTH + 200) + 1.5 - launchSpinAssist(28.5, 40.7);
  m14.mission = {
    launched: true,
    sat: { pos: meo.pos, vel: meo.vel, trail: [] },
    incDeg: launchInclinationDeg(28.5, 40.7),
    raanDeg: 0,
    totalDv: launch14 + h14.totalDv,
    burnCount: 2,
    stableTimeSec: 3.1,
  };
  assert.equal(evaluateChallenge(14, m14).passed, true);

  // L15: Space Station Crew Rendezvous (400 km LEO, 51.6 deg, aligned launch window)
  const m15 = createInitialSimState(15);
  const iss = stateFromElements2D(R_EARTH + 400, 0, 0, 0);
  const launch15 = circularSpeed(R_EARTH + 400) + 1.5 - launchSpinAssist(28.5, 45);
  m15.mission = {
    launched: true,
    sat: { pos: iss.pos, vel: iss.vel, trail: [] },
    incDeg: launchInclinationDeg(28.5, 45),
    raanDeg: 0.8,
    totalDv: launch15,
    burnCount: 0,
    stableTimeSec: 3.1,
  };
  assert.equal(evaluateChallenge(15, m15).passed, true);

  // L16: Hurricane Watch (GEO stationary over Gulf of Mexico: -105 to -75 deg)
  const m16 = createInitialSimState(16);
  const geoGulf = stateFromElements2D(R_EARTH + GEO_ALT_KM, 0, 0, -Math.PI / 2); // -90 deg W when raan=0, earthAngle=0
  const h16 = hohmannDeltaV(R_EARTH + 200, R_EARTH + GEO_ALT_KM);
  const launch16 = circularSpeed(R_EARTH + 200) + 1.5 - launchSpinAssist(5.2, 90);
  const burn2Comb = combinedBurnDeltaV(1.597, 3.075, 5.2);
  m16.mission = {
    launched: true,
    sat: { pos: geoGulf.pos, vel: geoGulf.vel, trail: [] },
    incDeg: 0,
    raanDeg: 0,
    totalDv: launch16 + h16.dv1 + burn2Comb,
    burnCount: 2,
    stableTimeSec: 3.1,
  };
  assert.equal(evaluateChallenge(16, m16).passed, true);

  // Off-Gulf GEO (at 0 deg lon) must fail L16
  const geoWrong = stateFromElements2D(R_EARTH + GEO_ALT_KM, 0, 0, 0);
  m16.mission.sat.pos = geoWrong.pos;
  m16.mission.sat.vel = geoWrong.vel;
  assert.equal(evaluateChallenge(16, m16).passed, false);

  // L17: Arctic Broadband (Molniya 12h alternating US & Russia with Northern apogee)
  const m17 = createInitialSimState(17);
  const aMol = (R_EARTH + 550 + R_EARTH + 39870) / 2;
  const eMol = (39870 - 550) / (39870 + 550 + 2 * R_EARTH);
  const molGood = stateFromElements2D(aMol, eMol, (270 * Math.PI) / 180, 0);
  const launch17 = circularSpeed(R_EARTH + 550) + 1.5 - launchSpinAssist(45.6, 39.8);
  m17.mission = {
    launched: true,
    sat: { pos: molGood.pos, vel: molGood.vel, trail: [] },
    incDeg: launchInclinationDeg(45.6, 39.8),
    raanDeg: 90,
    totalDv: launch17 + 2.43,
    burnCount: 1,
    stableTimeSec: 3.1,
  };
  assert.equal(evaluateChallenge(17, m17).passed, true);

  // Southern apogee (omega=90 deg) must fail L17
  const molSouth = stateFromElements2D(aMol, eMol, (90 * Math.PI) / 180, 0);
  m17.mission.sat.pos = molSouth.pos;
  m17.mission.sat.vel = molSouth.vel;
  assert.equal(evaluateChallenge(17, m17).passed, false);
});
