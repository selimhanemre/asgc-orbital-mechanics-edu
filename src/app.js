import { evaluateChallenge } from './challenges.js';
import {
  CAPSTONE_BRIEFS,
  GEO_ALT_KM,
  LAUNCH_SITES,
  MU_EARTH,
  OMEGA_EARTH,
  R_EARTH,
  TIME_WARPS,
} from './constants.js';
import { LESSONS, MODULES, createInitialSimState } from './lessons.js';
import {
  clamp,
  circularSpeed,
  combinedBurnDeltaV,
  computeEquatorialLaunchOutcome,
  computeMissionBudget,
  launchInclinationDeg,
  launchPlaneErrorDeg,
  launchSpinAssist,
  meanAnomalyFromTrue,
  orbitFromState2D,
  orbitalPeriod,
  planeChangeDeltaV,
  stateFromElements2D,
  stepGravity2D,
  trueAnomalyFromMean,
} from './physics.js';
import { prepareCanvas } from './renderers/common.js';
import { renderGlobeView } from './renderers/globe.js';
import { renderSideView } from './renderers/sideview.js';
import { renderTopDown } from './renderers/topdown.js';
import { clearProgress, loadProgress, saveProgress } from './storage.js';

const dom = {
  lessonList: document.getElementById('lesson-list'),
  progressCount: document.getElementById('progress-count'),
  progressFill: document.getElementById('progress-fill'),
  openResetBtn: document.getElementById('open-reset-btn'),
  resetDialog: document.getElementById('reset-dialog'),
  canvas: document.getElementById('sim-canvas'),
  telemetryHud: document.getElementById('telemetry-hud'),
  scaleBadge: document.getElementById('scale-badge'),
  toggleMathBtn: document.getElementById('toggle-math-btn'),
  closeMathBtn: document.getElementById('close-math-btn'),
  mathPanel: document.getElementById('math-panel'),
  mathContent: document.getElementById('math-content'),
  lessonTitle: document.getElementById('lesson-title'),
  lessonReading: document.getElementById('lesson-reading'),
  goalPill: document.getElementById('goal-pill'),
  goalDetail: document.getElementById('goal-detail'),
  playPauseBtn: document.getElementById('play-pause-btn'),
  resetSimBtn: document.getElementById('reset-sim-btn'),
  warpSelect: document.getElementById('warp-select'),
  lessonControls: document.getElementById('lesson-controls'),
  completeBtn: document.getElementById('complete-btn'),
};

let progress = loadProgress();
let sim = createInitialSimState(progress.activeLesson);
let currentChallengePassed = false;
let lastFrameTime = performance.now();
let lastHudKey = '';
let lastMathHtml = '';
let lastGoalKey = '';
let lastScaleText = '';

function getActiveLesson() {
  return LESSONS.find((l) => l.id === progress.activeLesson) || LESSONS[0];
}

function advanceKeplerState(pos, vel, dtSec) {
  const orbit = orbitFromState2D(pos, vel);
  if (orbit.energy < -1e-6 && orbit.e < 0.995 && Number.isFinite(orbit.a)) {
    const n = Math.sqrt(MU_EARTH / (orbit.a * orbit.a * orbit.a));
    const dir = orbit.h >= 0 ? 1 : -1;
    const M0 = meanAnomalyFromTrue(orbit.nu, orbit.e);
    const M1 = M0 + dir * n * dtSec;
    const nu1 = trueAnomalyFromMean(M1, orbit.e);
    return stateFromElements2D(orbit.a, orbit.e, orbit.omega, nu1, orbit.h >= 0);
  }
  const stepped = stepGravity2D(pos, vel, dtSec, 6);
  return { pos: stepped.pos, vel: stepped.vel };
}

function warpSatToNextApsis(satObj) {
  const orbit = orbitFromState2D(satObj.pos, satObj.vel);
  if (!Number.isFinite(orbit.a) || orbit.e < 0.005) return;
  const nuTarget = orbit.nu >= -0.05 && orbit.nu < Math.PI - 0.05 ? Math.PI : 0;
  const nextState = stateFromElements2D(orbit.a, orbit.e, orbit.omega, nuTarget, orbit.h >= 0);
  satObj.pos = nextState.pos;
  satObj.vel = nextState.vel;
}

function renderSidebar() {
  const activeId = progress.activeLesson;
  const completedSet = new Set(progress.completedLessons);

  dom.lessonList.innerHTML = '';
  for (const mod of MODULES) {
    const group = document.createElement('div');
    group.className = 'module-group';

    const title = document.createElement('h2');
    title.className = 'module-title';
    title.textContent = mod.title;
    group.appendChild(title);

    const ul = document.createElement('ul');
    ul.className = 'module-lessons';
    const modLessons = LESSONS.filter((l) => l.moduleId === mod.id);

    for (const lesson of modLessons) {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lesson-btn';
      if (lesson.id === activeId) btn.setAttribute('aria-current', 'step');

      const labelSpan = document.createElement('span');
      labelSpan.textContent = lesson.shortTitle;
      btn.appendChild(labelSpan);

      if (completedSet.has(lesson.id)) {
        const check = document.createElement('span');
        check.className = 'lesson-check';
        check.textContent = '✓';
        check.setAttribute('aria-label', 'Completed');
        btn.appendChild(check);
      }

      btn.addEventListener('click', () => selectLesson(lesson.id));
      li.appendChild(btn);
      ul.appendChild(li);
    }

    group.appendChild(ul);
    dom.lessonList.appendChild(group);
  }

  const count = progress.completedLessons.length;
  dom.progressCount.textContent = `${count} / ${LESSONS.length} Completed`;
  dom.progressFill.style.inlineSize = `${Math.round((count / LESSONS.length) * 100)}%`;
}

function renderWarpOptions(lesson) {
  dom.warpSelect.innerHTML = '';
  for (const warpVal of lesson.warps) {
    const meta = TIME_WARPS.find((t) => t.value === warpVal);
    const opt = document.createElement('option');
    opt.value = String(warpVal);
    opt.textContent = meta ? meta.label : `${warpVal}×`;
    if (warpVal === sim.warp) opt.selected = true;
    dom.warpSelect.appendChild(opt);
  }
}

function syncSliderVars(sliderEl, valueDisplayEl, unit) {
  sliderEl.style.setProperty('--attr-min', sliderEl.min || '0');
  sliderEl.style.setProperty('--attr-max', sliderEl.max || '100');
  sliderEl.style.setProperty('--control-value', sliderEl.value);
  const formatted = `${Number(sliderEl.value)}${unit ? ` ${unit}` : ''}`;
  sliderEl.setAttribute('aria-valuetext', formatted);
  if (valueDisplayEl) valueDisplayEl.textContent = formatted;
}

function renderLessonControls() {
  const lesson = getActiveLesson();
  dom.lessonControls.innerHTML = '';

  for (const ctrl of lesson.controls) {
    if (ctrl.showWhen) {
      const inOrbit = lesson.id === 15 && sim.capstone.launched;
      if (ctrl.showWhen === 'prelaunch' && inOrbit) continue;
      if (ctrl.showWhen === 'inorbit' && !inOrbit) continue;
    }

    if (ctrl.type === 'range') {
      const wrap = document.createElement('div');
      wrap.className = 'control-item control-range';

      const header = document.createElement('div');
      header.className = 'control-header';
      const id = `ctrl-${ctrl.key}`;
      const label = document.createElement('label');
      label.className = 'control-label';
      label.setAttribute('for', id);
      label.textContent = ctrl.label;

      const valSpan = document.createElement('span');
      valSpan.className = 'control-value';
      header.append(label, valSpan);

      const input = document.createElement('input');
      input.type = 'range';
      input.id = id;
      input.className = 'orbital-slider';
      input.min = String(ctrl.min);
      input.max = String(ctrl.max);
      input.step = String(ctrl.step);
      input.value = String(sim.params[ctrl.key]);

      syncSliderVars(input, valSpan, ctrl.unit);

      input.addEventListener('input', () => {
        const val = Number(input.value);
        sim.params[ctrl.key] = val;
        syncSliderVars(input, valSpan, ctrl.unit);
        handleParamChange(lesson.id, ctrl.key, val);
      });

      wrap.append(header, input);
      dom.lessonControls.appendChild(wrap);
    } else if (ctrl.type === 'toggle') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-secondary btn-toggle';
      const active = Boolean(sim.params[ctrl.key]);
      btn.setAttribute('aria-pressed', String(active));
      btn.textContent = ctrl.label;
      btn.addEventListener('click', () => {
        sim.params[ctrl.key] = !sim.params[ctrl.key];
        btn.setAttribute('aria-pressed', String(sim.params[ctrl.key]));
      });
      dom.lessonControls.appendChild(btn);
    } else if (ctrl.type === 'select') {
      const wrap = document.createElement('div');
      wrap.className = 'control-item';
      const id = `ctrl-${ctrl.key}`;
      const label = document.createElement('label');
      label.className = 'control-label';
      label.setAttribute('for', id);
      label.textContent = ctrl.label;

      const sel = document.createElement('select');
      sel.id = id;
      sel.className = 'select-input';
      for (const optMeta of ctrl.options) {
        const opt = document.createElement('option');
        opt.value = optMeta.value;
        opt.textContent = optMeta.label;
        if (String(sim.params[ctrl.key]) === String(optMeta.value)) opt.selected = true;
        sel.appendChild(opt);
      }
      sel.addEventListener('change', () => {
        sim.params[ctrl.key] = sel.value;
        handleParamChange(lesson.id, ctrl.key, sel.value);
      });

      wrap.append(label, sel);
      dom.lessonControls.appendChild(wrap);
    } else if (ctrl.type === 'button') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn ${ctrl.variant === 'primary' ? 'btn-primary' : 'btn-secondary'}`;
      btn.textContent = ctrl.label;
      btn.addEventListener('click', () => handleAction(ctrl.action));
      dom.lessonControls.appendChild(btn);
    }
  }
}

function handleParamChange(lessonId, key, val) {
  if (lessonId === 2 || lessonId === 3 || lessonId === 8) {
    if (key === 'altitude') {
      sim.observeTimeSec = 0;
      sim.angleSwept = 0;
    }
  }
  if (lessonId === 7 && key === 'inclination') {
    sim.maxLatObserved = 0;
  }
  if (lessonId === 9 && key === 'explorerMode') {
    if (val === 'sso') {
      sim.params.inclination = 97.8;
    } else {
      sim.params.inclination = 63.4;
      sim.params.apogeeAlt = 39870;
    }
    renderLessonControls();
  }
  if (lessonId === 11 && (key === 'siteId' || key === 'azimuth')) {
    sim.launchedOrbit = null;
  }
  if (lessonId === 12 && key === 'scrubHours') {
    sim.playing = false;
    updatePlayPauseLabel();
    sim.earthAngle = (val / 24) * 2 * Math.PI;
    sim.launchedOrbit = null;
  }
  if (lessonId === 15 && key === 'briefId') {
    sim.capstone.launched = false;
    sim.capstone.stableTimeSec = 0;
    renderLessonControls();
  }
}

function handleAction(action) {
  const lesson = getActiveLesson();
  if (action === 'fireProbe') {
    if (sim.cannon.trail.length > 5) {
      sim.cannon.pastTrails.push(sim.cannon.trail);
      if (sim.cannon.pastTrails.length > 4) sim.cannon.pastTrails.shift();
    }
    const r0 = R_EARTH + 2000;
    sim.cannon.launched = true;
    sim.cannon.pos = [r0, 0];
    sim.cannon.vel = [0, sim.params.launchSpeed];
    sim.cannon.trail = [[r0, 0]];
    sim.cannon.sweptAngle = 0;
    sim.cannon.lastAngle = 0;
    sim.cannon.impacted = false;
    sim.cannon.escaped = false;
    sim.cannon.completedOrbit = false;
    sim.cannon.launchSpeedUsed = sim.params.launchSpeed;
    sim.playing = true;
    updatePlayPauseLabel();
  } else if (action === 'clearTrails') {
    sim.cannon.pastTrails = [];
    sim.cannon.trail = sim.cannon.launched ? [sim.cannon.pos] : [];
  } else if (action === 'warpApsis') {
    warpSatToNextApsis(sim.sat);
  } else if (action === 'fireBurn') {
    const dv = sim.params.plannedDv || 0;
    if (Math.abs(dv) < 0.001) return;
    const vMag = Math.hypot(sim.sat.vel[0], sim.sat.vel[1]);
    const newSpeed = Math.max(0.1, vMag + dv);
    const scale = newSpeed / Math.max(0.001, vMag);
    sim.sat.vel = [sim.sat.vel[0] * scale, sim.sat.vel[1] * scale];
    sim.dvUsed += Math.abs(dv);
    sim.burnCount += 1;
    sim.params.plannedDv = 0;
    renderLessonControls();
  } else if (action === 'presetLeo') {
    sim.params.altitude = 400;
    sim.observeTimeSec = 0;
    renderLessonControls();
  } else if (action === 'presetMeo') {
    sim.params.altitude = 20200;
    sim.observeTimeSec = 0;
    renderLessonControls();
  } else if (action === 'presetGeo') {
    sim.params.altitude = GEO_ALT_KM;
    sim.observeTimeSec = 0;
    renderLessonControls();
  } else if (action === 'launchEquator') {
    sim.launchAnim = {
      launched: true,
      progress: 0,
      outcomeObj: computeEquatorialLaunchOutcome(sim.params.launchDir, sim.params.pitchPct),
    };
    sim.playing = true;
    updatePlayPauseLabel();
  } else if (action === 'launchGlobal') {
    const site = LAUNCH_SITES.find((s) => s.id === sim.params.siteId) || LAUNCH_SITES[1];
    sim.launchedOrbit = {
      siteId: site.id,
      siteName: site.shortName,
      incDeg: launchInclinationDeg(site.latDeg, sim.params.azimuth),
      spinAssist: launchSpinAssist(site.latDeg, sim.params.azimuth),
    };
    sim.playing = true;
    updatePlayPauseLabel();
  } else if (action === 'launchWindow') {
    const site = LAUNCH_SITES[1];
    const earthRotDeg = (sim.earthAngle * 180) / Math.PI;
    const err = launchPlaneErrorDeg(site.latDeg, site.lonDeg + earthRotDeg, sim.params.azimuth, 51.6, 0);
    const planeDv = planeChangeDeltaV(7.67, err);
    sim.launchedOrbit = {
      siteId: site.id,
      siteName: site.shortName,
      incDeg: launchInclinationDeg(site.latDeg, sim.params.azimuth),
      planeErrorDeg: err,
      planeChangeDvSpent: planeDv,
    };
    sim.playing = true;
    updatePlayPauseLabel();
  } else if (action === 'runBudgetMission') {
    const site = LAUNCH_SITES.find((s) => s.id === sim.params.siteId) || LAUNCH_SITES[0];
    const budgetObj = computeMissionBudget({
      siteLatDeg: site.latDeg,
      azDeg: 90,
      parkingAltKm: 200,
      targetHpKm: GEO_ALT_KM,
      targetHaKm: GEO_ALT_KM,
      targetIncDeg: 0,
      planeChangeStrategy: sim.params.planeChangeStrategy,
    });
    sim.missionAnim = { launched: true, progress: 0, budgetObj };
    sim.playing = true;
    updatePlayPauseLabel();
  } else if (action === 'capstoneLaunch') {
    const site = LAUNCH_SITES.find((s) => s.id === sim.params.siteId) || LAUNCH_SITES[0];
    const parkR = R_EARTH + sim.params.parkingAlt;
    const vPark = circularSpeed(parkR);
    const assist = launchSpinAssist(site.latDeg, sim.params.azimuth);
    const inc = launchInclinationDeg(site.latDeg, sim.params.azimuth);
    sim.capstone = {
      launched: true,
      sat: { pos: [parkR, 0], vel: [0, vPark], trail: [] },
      incDeg: inc,
      totalDv: vPark + 1.5 - assist,
      burnCount: 0,
      stableTimeSec: 0,
    };
    sim.params.plannedDv = 0;
    sim.params.deltaInc = 0;
    sim.playing = true;
    updatePlayPauseLabel();
    renderLessonControls();
  } else if (action === 'capstoneWarpApsis') {
    warpSatToNextApsis(sim.capstone.sat);
    sim.capstone.stableTimeSec = 0;
  } else if (action === 'capstoneFireBurn') {
    const dvSpeed = sim.params.plannedDv || 0;
    const dInc = sim.params.deltaInc || 0;
    if (Math.abs(dvSpeed) < 0.005 && Math.abs(dInc) < 0.05) return;
    const vOld = Math.hypot(sim.capstone.sat.vel[0], sim.capstone.sat.vel[1]);
    const vNew = Math.max(0.1, vOld + dvSpeed);
    const scale = vNew / Math.max(0.001, vOld);
    sim.capstone.sat.vel = [sim.capstone.sat.vel[0] * scale, sim.capstone.sat.vel[1] * scale];
    sim.capstone.incDeg = clamp(sim.capstone.incDeg + dInc, 0, 180);
    sim.capstone.totalDv += combinedBurnDeltaV(vOld, vNew, dInc);
    sim.capstone.burnCount += 1;
    sim.capstone.stableTimeSec = 0;
    sim.params.plannedDv = 0;
    sim.params.deltaInc = 0;
    renderLessonControls();
  } else if (action === 'capstoneResetLaunch') {
    sim.capstone.launched = false;
    sim.capstone.stableTimeSec = 0;
    renderLessonControls();
  }

  if (lesson.id === 15) {
    // Update brief text in math panel when switching state
    updateReadouts();
  }
}

function selectLesson(lessonId) {
  progress.activeLesson = lessonId;
  saveProgress(progress);
  sim = createInitialSimState(lessonId);
  loadLessonUI();
}

function loadLessonUI() {
  const lesson = getActiveLesson();
  document.title = `${lesson.shortTitle} | ASGC Orbital Mechanics Tool`;
  dom.lessonTitle.textContent = lesson.title;
  dom.lessonReading.textContent = lesson.reading;
  renderSidebar();
  renderWarpOptions(lesson);
  renderLessonControls();
  updatePlayPauseLabel();
  syncMathPanelVisibility();
  updateReadouts(true);
}

function updatePlayPauseLabel() {
  dom.playPauseBtn.textContent = sim.playing ? '⏸ Pause' : '▶ Play';
}

function syncMathPanelVisibility() {
  dom.mathPanel.hidden = !progress.showMath;
  dom.toggleMathBtn.setAttribute('aria-expanded', String(progress.showMath));
}

function updateReadouts(force = false) {
  const lesson = getActiveLesson();

  // Telemetry HUD (update DOM only when values change)
  const items = lesson.getTelemetry(sim);
  const hudKey = JSON.stringify(items);
  if (force || hudKey !== lastHudKey) {
    lastHudKey = hudKey;
    dom.telemetryHud.innerHTML = '';
    for (const item of items) {
      const pill = document.createElement('div');
      pill.className = 'hud-pill';
      const lbl = document.createElement('span');
      lbl.className = 'hud-pill-label';
      lbl.textContent = item.label;
      const val = document.createElement('span');
      val.className = 'hud-pill-value';
      val.textContent = item.value;
      pill.append(lbl, val);
      dom.telemetryHud.appendChild(pill);
    }
  }

  // Show Math content (update only when content changes)
  if (progress.showMath) {
    const mathHtml = lesson.getMath(sim);
    if (force || mathHtml !== lastMathHtml) {
      lastMathHtml = mathHtml;
      dom.mathContent.innerHTML = mathHtml;
    }
  }

  // Challenge Status & Complete CTA (avoid re-announcing unchanged status)
  const evalResult = evaluateChallenge(lesson.id, sim);
  currentChallengePassed = evalResult.passed;
  const goalKey = `${evalResult.passed}|${evalResult.statusText}|${evalResult.detailText}|${lesson.id}`;
  if (force || goalKey !== lastGoalKey) {
    lastGoalKey = goalKey;
    dom.goalPill.textContent = evalResult.statusText;
    dom.goalPill.classList.toggle('is-passed', evalResult.passed);
    dom.goalDetail.textContent = evalResult.detailText;
    dom.completeBtn.setAttribute('aria-disabled', String(!evalResult.passed));
    dom.completeBtn.textContent =
      lesson.id === LESSONS.length
        ? evalResult.passed
          ? 'Finish Course ✓'
          : 'Finish Course >'
        : 'Complete >';
  }
}

function stepSimulation(realDtSec) {
  const lesson = getActiveLesson();
  if (!sim.playing) return;

  const simDt = realDtSec * sim.warp;
  sim.simTime += simDt;

  // Earth rotation advances in real sidereal rate
  sim.earthAngle += OMEGA_EARTH * simDt;

  if (lesson.id === 1 && sim.cannon.launched && !sim.cannon.impacted && !sim.cannon.escaped) {
    const step = stepGravity2D(sim.cannon.pos, sim.cannon.vel, simDt, 12);
    sim.cannon.pos = step.pos;
    sim.cannon.vel = step.vel;
    sim.cannon.impacted = step.impacted;

    const r = Math.hypot(step.pos[0], step.pos[1]);
    if (r > 75000) {
      sim.cannon.escaped = true;
    }

    const ang = Math.atan2(step.pos[1], step.pos[0]);
    let dAng = ang - sim.cannon.lastAngle;
    while (dAng > Math.PI) dAng -= 2 * Math.PI;
    while (dAng < -Math.PI) dAng += 2 * Math.PI;
    sim.cannon.sweptAngle += Math.abs(dAng);
    sim.cannon.lastAngle = ang;
    if (sim.cannon.sweptAngle >= Math.PI * 1.98) {
      sim.cannon.completedOrbit = true;
    }

    const lastPt = sim.cannon.trail[sim.cannon.trail.length - 1];
    if (!lastPt || Math.hypot(step.pos[0] - lastPt[0], step.pos[1] - lastPt[1]) > 180) {
      sim.cannon.trail.push([...step.pos]);
      if (sim.cannon.trail.length > 420) sim.cannon.trail.shift();
    }
  } else if (lesson.id === 2 || lesson.id === 3 || lesson.id === 8) {
    const r = R_EARTH + sim.params.altitude;
    const omega = (2 * Math.PI) / orbitalPeriod(r);
    const dTheta = omega * simDt;
    sim.theta += dTheta;
    sim.angleSwept += dTheta;

    const omegaLeo = (2 * Math.PI) / orbitalPeriod(R_EARTH + 400);
    sim.refTheta += omegaLeo * simDt;

    if (lesson.id === 2) {
      const v = circularSpeed(r);
      if (Math.abs(v - 4.5) <= 0.1) sim.observeTimeSec += realDtSec;
      else sim.observeTimeSec = 0;
    } else if (lesson.id === 8) {
      const T = orbitalPeriod(r);
      if (Math.abs(sim.params.altitude - 35786) <= 400 && Math.abs(T - 86164.09) <= 900) {
        sim.observeTimeSec += realDtSec;
      } else {
        sim.observeTimeSec = 0;
      }
    }
  } else if (lesson.id === 4) {
    const rp = R_EARTH + 400;
    const orbit = orbitFromState2D([rp, 0], [0, sim.params.perigeeSpeed]);
    if (Number.isFinite(orbit.a) && orbit.e < 0.99) {
      const n = Math.sqrt(MU_EARTH / (orbit.a * orbit.a * orbit.a));
      const M0 = meanAnomalyFromTrue(sim.ellip4Angle, orbit.e);
      sim.ellip4Angle = trueAnomalyFromMean(M0 + n * simDt, orbit.e);
    }
  } else if (lesson.id === 5 || lesson.id === 6) {
    const next = advanceKeplerState(sim.sat.pos, sim.sat.vel, simDt);
    sim.sat.pos = next.pos;
    sim.sat.vel = next.vel;
  } else if (lesson.id === 7) {
    const omega = (2 * Math.PI) / orbitalPeriod(R_EARTH + 2200);
    sim.theta += omega * simDt;
    const latDeg = Math.abs(Math.asin(Math.sin((sim.params.inclination * Math.PI) / 180) * Math.sin(sim.theta)) * (180 / Math.PI));
    sim.maxLatObserved = Math.max(sim.maxLatObserved, latDeg);
  } else if (lesson.id === 9) {
    const isMol = sim.params.explorerMode === 'molniya';
    if (!isMol) {
      const omega = (2 * Math.PI) / orbitalPeriod(R_EARTH + 600);
      sim.theta += omega * simDt;
    } else {
      const rp = R_EARTH + 600;
      const ra = R_EARTH + sim.params.apogeeAlt;
      const a = (rp + ra) / 2;
      const e = (ra - rp) / (ra + rp);
      const n = Math.sqrt(MU_EARTH / (a * a * a));
      const M0 = meanAnomalyFromTrue(sim.ellip4Angle, e);
      sim.ellip4Angle = trueAnomalyFromMean(M0 + n * simDt, e);
    }
  } else if (lesson.id === 10 && sim.launchAnim.launched) {
    sim.launchAnim.progress = Math.min(1, sim.launchAnim.progress + realDtSec * 0.45);
  } else if (lesson.id === 11 || lesson.id === 12) {
    const omega = (2 * Math.PI) / orbitalPeriod(R_EARTH + 400);
    sim.theta += omega * simDt;
    if (lesson.id === 12) {
      sim.params.scrubHours = (sim.earthAngle / (2 * Math.PI)) * 24 % 24;
      const scrubSlider = document.getElementById('ctrl-scrubHours');
      if (scrubSlider) {
        scrubSlider.value = sim.params.scrubHours.toFixed(1);
        syncSliderVars(scrubSlider, scrubSlider.previousElementSibling?.querySelector('.control-value'), 'hrs');
      }
    }
  } else if (lesson.id === 13) {
    const omega = (2 * Math.PI) / orbitalPeriod(R_EARTH + sim.params.altitude);
    sim.theta += omega * simDt;
  } else if (lesson.id === 14 && sim.missionAnim.launched) {
    sim.missionAnim.progress = Math.min(1, sim.missionAnim.progress + realDtSec * 0.35);
  } else if (lesson.id === 15) {
    if (sim.capstone.launched) {
      const next = advanceKeplerState(sim.capstone.sat.pos, sim.capstone.sat.vel, simDt);
      sim.capstone.sat.pos = next.pos;
      sim.capstone.sat.vel = next.vel;
      const orbit = orbitFromState2D(next.pos, next.vel);
      sim.theta = orbit.omega + orbit.nu;

      const brief = CAPSTONE_BRIEFS.find((b) => b.id === sim.params.briefId) || CAPSTONE_BRIEFS[0];
      const hpOk =
        brief.mode === 'elliptical'
          ? orbit.hp >= brief.targetHpMin
          : orbit.hp >= brief.targetAltMin && orbit.hp <= brief.targetAltMax;
      const haOk =
        brief.mode === 'elliptical'
          ? Number.isFinite(orbit.ha) && orbit.ha >= brief.targetHaMin
          : Number.isFinite(orbit.ha) && orbit.ha >= brief.targetAltMin && orbit.ha <= brief.targetAltMax;
      const eccOk = brief.mode === 'elliptical' ? orbit.e >= brief.minEcc && orbit.e < 1 : orbit.e <= brief.maxEcc;
      const incOk = sim.capstone.incDeg >= brief.targetIncMin && sim.capstone.incDeg <= brief.targetIncMax;
      const dvOk = sim.capstone.totalDv <= brief.maxTotalDv;

      if (hpOk && haOk && eccOk && incOk && dvOk) {
        sim.capstone.stableTimeSec += realDtSec;
      } else {
        sim.capstone.stableTimeSec = 0;
      }
    } else {
      sim.theta += ((2 * Math.PI) / 5500) * simDt;
    }
  }
}

function loop(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
  lastFrameTime = now;

  stepSimulation(dt);

  const lesson = getActiveLesson();
  const { ctx, w, h } = prepareCanvas(dom.canvas);
  let scaleText = 'Scale: True 2D';
  if (lesson.viewType === 'topdown') {
    scaleText = renderTopDown(ctx, w, h, sim, lesson);
  } else if (lesson.viewType === 'sideview') {
    scaleText = renderSideView(ctx, w, h, sim, lesson);
  } else {
    scaleText = renderGlobeView(ctx, w, h, sim, lesson);
  }
  if (scaleText !== lastScaleText) {
    lastScaleText = scaleText;
    dom.scaleBadge.textContent = scaleText;
  }
  updateReadouts();

  window.requestAnimationFrame(loop);
}

// Event Listeners
dom.playPauseBtn.addEventListener('click', () => {
  sim.playing = !sim.playing;
  updatePlayPauseLabel();
});

dom.resetSimBtn.addEventListener('click', () => {
  const prevBrief = sim.params.briefId;
  sim = createInitialSimState(progress.activeLesson);
  if (progress.activeLesson === 15 && prevBrief) sim.params.briefId = prevBrief;
  renderWarpOptions(getActiveLesson());
  renderLessonControls();
  updatePlayPauseLabel();
  updateReadouts();
});

dom.warpSelect.addEventListener('change', () => {
  sim.warp = Number(dom.warpSelect.value);
});

dom.toggleMathBtn.addEventListener('click', () => {
  progress.showMath = !progress.showMath;
  saveProgress(progress);
  syncMathPanelVisibility();
  updateReadouts();
});

dom.closeMathBtn.addEventListener('click', () => {
  progress.showMath = false;
  saveProgress(progress);
  syncMathPanelVisibility();
});

dom.completeBtn.addEventListener('click', () => {
  if (!currentChallengePassed) return;
  const lesson = getActiveLesson();
  if (!progress.completedLessons.includes(lesson.id)) {
    progress.completedLessons.push(lesson.id);
    progress.completedLessons.sort((a, b) => a - b);
  }
  if (lesson.id === 15 && sim.params.briefId && !progress.capstoneCompletedBriefs.includes(sim.params.briefId)) {
    progress.capstoneCompletedBriefs.push(sim.params.briefId);
  }
  if (lesson.id < LESSONS.length) {
    progress.activeLesson = lesson.id + 1;
    saveProgress(progress);
    sim = createInitialSimState(progress.activeLesson);
    loadLessonUI();
  } else {
    saveProgress(progress);
    renderSidebar();
    updateReadouts();
  }
});

// Reset Progress native modal + light-dismiss fallback
dom.openResetBtn.addEventListener('click', () => {
  dom.resetDialog.showModal();
});

dom.resetDialog.addEventListener('close', () => {
  if (dom.resetDialog.returnValue === 'confirm') {
    progress = clearProgress();
    sim = createInitialSimState(1);
    loadLessonUI();
  }
  dom.resetDialog.returnValue = '';
});

if (!('closedBy' in HTMLDialogElement.prototype)) {
  let pressedOutside = false;
  const isOutside = (e) => {
    const r = dom.resetDialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  dom.resetDialog.addEventListener('pointerdown', (e) => {
    pressedOutside = isOutside(e);
  });
  dom.resetDialog.addEventListener('pointerup', (e) => {
    if (pressedOutside && isOutside(e)) dom.resetDialog.close('');
  });
}

// Initialize
loadLessonUI();
window.requestAnimationFrame(loop);
