import { evaluateChallenge, evaluateMissionChecks } from './challenges.js';
import {
  GEO_ALT_KM,
  LAUNCH_SITES,
  MISSION_BRIEFS,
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
  computeAscNodeFromLaunch,
  computeEquatorialLaunchOutcome,
  computeLaunchArgInPlane,
  computeMissionBudget,
  isGeoLockedOrbit,
  launchInclinationDeg,
  launchPlaneErrorDeg,
  launchSpinAssist,
  meanAnomalyFromTrue,
  orbitFromState2D,
  orbitalPeriod,
  planeChangeDeltaV,
  signedAngleDiffDeg,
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
  openWelcomeBtn: document.getElementById('open-welcome-btn'),
  openResetBtn: document.getElementById('open-reset-btn'),
  resetDialog: document.getElementById('reset-dialog'),
  canvas: document.getElementById('sim-canvas'),
  telemetryHud: document.getElementById('telemetry-hud'),
  scaleBadge: document.getElementById('scale-badge'),
  openSlidesBtn: document.getElementById('open-slides-btn'),
  canvasLegend: document.getElementById('canvas-legend'),
  lessonTitle: document.getElementById('lesson-title'),
  lessonReading: document.getElementById('lesson-reading'),
  goalPill: document.getElementById('goal-pill'),
  goalDetail: document.getElementById('goal-detail'),
  mathContent: document.getElementById('math-content'),
  playPauseBtn: document.getElementById('play-pause-btn'),
  resetSimBtn: document.getElementById('reset-sim-btn'),
  warpSelect: document.getElementById('warp-select'),
  lessonControls: document.getElementById('lesson-controls'),
  completeBtn: document.getElementById('complete-btn'),
  workspaceOverlay: document.getElementById('workspace-overlay'),
  welcomePanel: document.getElementById('welcome-panel'),
  welcomeCloseBtn: document.getElementById('welcome-close-btn'),
  welcomeSkipBtn: document.getElementById('welcome-skip-btn'),
  welcomeStartBtn: document.getElementById('welcome-start-btn'),
  introPanel: document.getElementById('intro-panel'),
  introKicker: document.getElementById('intro-module-kicker'),
  introTitle: document.getElementById('intro-dialog-title'),
  introTrack: document.getElementById('intro-track'),
  introMarkers: document.getElementById('intro-markers'),
  introLiveStatus: document.getElementById('intro-live-status'),
  introCloseBtn: document.getElementById('intro-close-btn'),
  introSkipBtn: document.getElementById('intro-skip-btn'),
  introNextBtn: document.getElementById('intro-next-btn'),
};

let progress = loadProgress();
let sim = createInitialSimState(progress.activeLesson);
let currentChallengePassed = false;
let lastFrameTime = performance.now();
let lastHudKey = '';
let lastMathHtml = '';
let lastGoalKey = '';
let lastScaleText = '';

// Intro Carousel state
let introSlideIdx = 0;
let introTotalSlides = 0;
let introPendingIdx = null;
let introLastSettledIdx = 0;
let introScrollTimer = null;

function getActiveLesson() {
  return LESSONS.find((l) => l.id === progress.activeLesson) || LESSONS[0];
}

function advanceKeplerState(pos, vel, dtSec, incDeg = 0) {
  const orbit = orbitFromState2D(pos, vel);
  if (orbit.energy < -1e-6 && orbit.e < 0.995 && Number.isFinite(orbit.a)) {
    // Keep GEO-locked orbits strictly synchronized with Earth's sidereal spin
    const n = isGeoLockedOrbit(orbit, incDeg)
      ? OMEGA_EARTH
      : Math.sqrt(MU_EARTH / (orbit.a * orbit.a * orbit.a));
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
  if (!Number.isFinite(orbit.a) || orbit.e < 0.005 || !Number.isFinite(orbit.period)) return 0;
  const nuTarget = orbit.nu >= -0.05 && orbit.nu < Math.PI - 0.05 ? Math.PI : 0;
  const M0 = meanAnomalyFromTrue(orbit.nu, orbit.e);
  const M1 = nuTarget === Math.PI ? Math.PI : 0;
  let dM = orbit.h >= 0 ? M1 - M0 : M0 - M1;
  while (dM <= 0) dM += 2 * Math.PI;
  const dtCoast = (dM / (2 * Math.PI)) * orbit.period;

  const nextState = stateFromElements2D(orbit.a, orbit.e, orbit.omega, nuTarget, orbit.h >= 0);
  satObj.pos = nextState.pos;
  satObj.vel = nextState.vel;
  return dtCoast;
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

function renderDynamicLegend(lesson) {
  dom.canvasLegend.innerHTML = '';
  for (const item of lesson.legend || []) {
    const span = document.createElement('span');
    span.className = 'legend-item';

    if (item.kind === 'arrow') {
      const arrow = document.createElement('span');
      arrow.className = 'legend-arrow';
      arrow.style.color = item.color;
      arrow.textContent = '→';
      span.appendChild(arrow);
    } else {
      const swatch = document.createElement('i');
      swatch.className = 'legend-swatch';
      if (item.kind === 'dashed') {
        swatch.classList.add('is-dashed');
        swatch.style.color = item.color;
      } else {
        if (item.kind === 'dot') swatch.classList.add('is-dot');
        swatch.style.background = item.color;
      }
      span.appendChild(swatch);
    }

    const txt = document.createElement('span');
    txt.textContent = item.label;
    span.appendChild(txt);
    dom.canvasLegend.appendChild(span);
  }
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
      const inOrbit = lesson.moduleId === 5 && sim.mission.launched;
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
  if (lessonId === 2 || lessonId === 3) {
    if (key === 'altitude') {
      sim.observeTimeSec = 0;
      sim.angleSwept = 0;
      sim.sweepStartTheta = sim.theta;
    }
  }
  if (lessonId === 7 && (key === 'inclination' || key === 'altitude')) {
    sim.maxLatObserved = 0;
  }
  if (lessonId === 10) {
    sim.launchAnim.launched = false;
  }
  if (lessonId === 11) {
    sim.missionAnim.launched = false;
  }
  if (lessonId === 12) {
    if (key === 'scrubHours') {
      sim.playing = false;
      updatePlayPauseLabel();
      sim.earthAngle = (val / 24) * 2 * Math.PI;
    }
    sim.launchedOrbit = null;
  }
  if (MISSION_BRIEFS[lessonId]?.requiresWindow && key === 'scrubHours') {
    sim.playing = false;
    updatePlayPauseLabel();
    sim.earthAngle = (val / 24) * 2 * Math.PI;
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
    const dtCoast = warpSatToNextApsis(sim.sat);
    sim.simTime += dtCoast;
    sim.earthAngle += OMEGA_EARTH * dtCoast;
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
    // Keep current orbital phase so students actually phase into the ±45° GEO slot
    sim.params.altitude = GEO_ALT_KM;
    sim.observeTimeSec = 0;
    renderLessonControls();
  } else if (action === 'launchEquator') {
    sim.launchAnim = {
      launched: true,
      progress: 0,
      startPadAngle: Math.PI / 2 + sim.earthAngle,
      outcomeObj: computeEquatorialLaunchOutcome(sim.params.launchDir, sim.params.tiltPct, sim.params.turnStartKm),
    };
    sim.playing = true;
    updatePlayPauseLabel();
  } else if (action === 'runBudgetMission') {
    const site = LAUNCH_SITES.find((s) => s.id === sim.params.siteId) || LAUNCH_SITES[4];
    const budgetObj = computeMissionBudget({
      siteLatDeg: site.latDeg,
      azDeg: sim.params.azimuth,
      parkingAltKm: 200,
      targetHpKm: GEO_ALT_KM,
      targetHaKm: GEO_ALT_KM,
      targetIncDeg: 0,
      apogeeSharePct: sim.params.apogeeSharePct,
    });
    sim.missionAnim = { launched: true, progress: 0, budgetObj };
    sim.launchedOrbit = {
      siteId: site.id,
      incDeg: budgetObj.initialIncDeg,
      raanDeg: computeAscNodeFromLaunch(site.latDeg, site.lonDeg, sim.params.azimuth),
    };
    sim.playing = true;
    updatePlayPauseLabel();
  } else if (action === 'launchWindow') {
    const site = LAUNCH_SITES.find((s) => s.id === sim.params.siteId) || LAUNCH_SITES[4];
    const earthRotDeg = (sim.earthAngle * 180) / Math.PI;
    const err = launchPlaneErrorDeg(site.latDeg, site.lonDeg + earthRotDeg, sim.params.azimuth, 51.6, 0);
    const planeDv = planeChangeDeltaV(7.67, err);
    sim.launchedOrbit = {
      siteId: site.id,
      siteName: site.shortName,
      incDeg: launchInclinationDeg(site.latDeg, sim.params.azimuth),
      raanDeg: computeAscNodeFromLaunch(site.latDeg, site.lonDeg + earthRotDeg, sim.params.azimuth),
      altitudeKm: sim.params.insertionAlt,
      planeErrorDeg: err,
      planeChangeDvSpent: planeDv,
    };
    sim.playing = true;
    updatePlayPauseLabel();
  } else if (action === 'missionLaunch') {
    const site = LAUNCH_SITES.find((s) => s.id === sim.params.siteId) || LAUNCH_SITES[0];
    const earthRotDeg = (sim.earthAngle * 180) / Math.PI;
    const parkR = R_EARTH + sim.params.parkingAlt;
    const vPark = circularSpeed(parkR);
    const assist = launchSpinAssist(site.latDeg, sim.params.azimuth);
    const inc = launchInclinationDeg(site.latDeg, sim.params.azimuth);
    const raan = computeAscNodeFromLaunch(site.latDeg, site.lonDeg + earthRotDeg, sim.params.azimuth);
    const initU = computeLaunchArgInPlane(site.latDeg, site.lonDeg + earthRotDeg, inc, raan);
    const initState = stateFromElements2D(parkR, 0, 0, initU);
    sim.mission = {
      launched: true,
      sat: { pos: initState.pos, vel: initState.vel, trail: [] },
      incDeg: inc,
      raanDeg: raan,
      totalDv: vPark + 1.5 - assist,
      burnCount: 0,
      stableTimeSec: 0,
    };
    sim.params.plannedDv = 0;
    sim.params.deltaInc = 0;
    sim.playing = true;
    updatePlayPauseLabel();
    renderLessonControls();
  } else if (action === 'missionWarpApsis') {
    const dtCoast = warpSatToNextApsis(sim.mission.sat);
    sim.simTime += dtCoast;
    sim.earthAngle += OMEGA_EARTH * dtCoast;
    sim.mission.stableTimeSec = 0;
  } else if (action === 'missionFireBurn') {
    const dvSpeed = sim.params.plannedDv || 0;
    const dInc = sim.params.deltaInc || 0;
    if (Math.abs(dvSpeed) < 0.005 && Math.abs(dInc) < 0.05) return;
    const vOld = Math.hypot(sim.mission.sat.vel[0], sim.mission.sat.vel[1]);
    const vNew = Math.max(0.1, vOld + dvSpeed);
    const scale = vNew / Math.max(0.001, vOld);
    sim.mission.sat.vel = [sim.mission.sat.vel[0] * scale, sim.mission.sat.vel[1] * scale];
    sim.mission.incDeg = clamp(sim.mission.incDeg + dInc, 0, 180);
    sim.mission.totalDv += combinedBurnDeltaV(vOld, vNew, dInc);
    sim.mission.burnCount += 1;
    sim.mission.stableTimeSec = 0;
    sim.params.plannedDv = 0;
    sim.params.deltaInc = 0;
    renderLessonControls();
  } else if (action === 'missionResetLaunch') {
    sim.mission.launched = false;
    sim.mission.stableTimeSec = 0;
    renderLessonControls();
  }

  updateReadouts(true);
}

/* ---------------- Scoped Workspace Popups (Welcome + Intro Carousel) ---------------- */
function isWorkspaceOverlayOpen() {
  return !dom.workspaceOverlay.hidden;
}

function hideWorkspaceOverlay() {
  dom.welcomePanel.hidden = true;
  dom.introPanel.hidden = true;
  dom.workspaceOverlay.hidden = true;
}

function openWelcomeModal() {
  dom.welcomeStartBtn.textContent =
    progress.activeLesson > 1 || progress.completedLessons.length > 0
      ? `Continue Lesson ${progress.activeLesson} >`
      : 'Start Lesson 1 >';
  dom.introPanel.hidden = true;
  dom.welcomePanel.hidden = false;
  dom.workspaceOverlay.hidden = false;
  dom.welcomeStartBtn.focus();
}

function dismissWelcomeModal(openSlidesAfter = false) {
  progress.seenWelcome = true;
  saveProgress(progress);
  hideWorkspaceOverlay();
  if (openSlidesAfter) {
    openIntroCarousel(getActiveLesson(), false);
  }
}

function openIntroCarousel(lesson, forceOpen = false) {
  if (!progress.seenWelcome && !forceOpen) return;
  if (!forceOpen && progress.viewedIntros.includes(lesson.id)) {
    hideWorkspaceOverlay();
    return;
  }
  const mod = MODULES.find((m) => m.id === lesson.moduleId);
  const slides = lesson.slides || [];
  if (!slides.length) return;

  dom.introKicker.textContent = mod ? mod.title : 'OrbitLab Edu';
  dom.introTitle.textContent = lesson.title;
  dom.introTrack.innerHTML = '';
  dom.introMarkers.innerHTML = '';
  introTotalSlides = slides.length;
  introSlideIdx = 0;
  introLastSettledIdx = 0;
  introPendingIdx = null;
  dom.introLiveStatus.textContent = '';

  slides.forEach((s, idx) => {
    const card = document.createElement('div');
    card.className = 'carousel-slide';
    card.setAttribute('role', 'group');
    card.setAttribute('aria-roledescription', 'slide');
    card.setAttribute('aria-label', `${idx + 1} of ${slides.length}`);
    card.dataset.markerName = `Go to slide ${idx + 1}`;

    const h2 = document.createElement('h2');
    h2.textContent = s.title;
    const p = document.createElement('p');
    p.textContent = s.body;
    card.append(h2, p);

    if (s.callout) {
      const box = document.createElement('div');
      box.className = 'slide-callout';
      box.textContent = s.callout;
      card.appendChild(box);
    }
    dom.introTrack.appendChild(card);

    const markerBtn = document.createElement('button');
    markerBtn.type = 'button';
    markerBtn.className = 'marker-btn';
    markerBtn.setAttribute('aria-label', `Slide ${idx + 1} of ${slides.length}`);
    if (idx === 0) markerBtn.setAttribute('aria-current', 'true');
    const dot = document.createElement('span');
    dot.className = 'marker-dot';
    dot.setAttribute('aria-hidden', 'true');
    markerBtn.appendChild(dot);
    markerBtn.addEventListener('click', () => scrollToSlide(idx));
    dom.introMarkers.appendChild(markerBtn);
  });

  syncCarouselButtons(0);
  dom.welcomePanel.hidden = true;
  dom.introPanel.hidden = false;
  dom.workspaceOverlay.hidden = false;
  dom.introTrack.scrollLeft = 0;
  dom.introNextBtn.focus();
}

function markIntroViewed(lessonId) {
  if (!progress.viewedIntros.includes(lessonId)) {
    progress.viewedIntros.push(lessonId);
    saveProgress(progress);
  }
}

function closeIntroCarousel() {
  markIntroViewed(getActiveLesson().id);
  hideWorkspaceOverlay();
}

function scrollToSlide(targetIdx) {
  const slides = dom.introTrack.children;
  if (!slides.length) return;
  const clamped = clamp(targetIdx, 0, slides.length - 1);
  introPendingIdx = clamped;
  introSlideIdx = clamped;
  syncCarouselButtons(clamped);
  const targetEl = slides[clamped];
  const offset = targetEl.offsetLeft - dom.introTrack.offsetLeft;
  dom.introTrack.scrollTo({ left: offset });
}

function syncCarouselButtons(activeIdx) {
  const markers = dom.introMarkers.querySelectorAll('.marker-btn');
  markers.forEach((btn, idx) => {
    if (idx === activeIdx) btn.setAttribute('aria-current', 'true');
    else btn.removeAttribute('aria-current');
  });
  const isLast = activeIdx >= introTotalSlides - 1;
  dom.introNextBtn.textContent = isLast ? 'Start Lesson' : 'Next >';
}

function nearestSlideIndex() {
  const track = dom.introTrack;
  const slides = track.children;
  if (!slides.length) return 0;
  const center = track.scrollLeft + track.clientWidth / 2;
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < slides.length; i += 1) {
    const sCenter = slides[i].offsetLeft - track.offsetLeft + slides[i].offsetWidth / 2;
    const dist = Math.abs(sCenter - center);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function handleCarouselSettle() {
  const settled = nearestSlideIndex();
  introPendingIdx = null;
  introSlideIdx = settled;
  syncCarouselButtons(settled);
  if (settled !== introLastSettledIdx) {
    introLastSettledIdx = settled;
    dom.introLiveStatus.textContent = `Slide ${settled + 1} of ${introTotalSlides}`;
  }
}

/* ---------------- Lesson Switching & UI Updates ---------------- */
function selectLesson(lessonId) {
  if (!dom.welcomePanel.hidden) {
    progress.seenWelcome = true;
    hideWorkspaceOverlay();
  }
  progress.activeLesson = lessonId;
  saveProgress(progress);
  sim = createInitialSimState(lessonId);
  loadLessonUI(true);
}

function loadLessonUI(shouldAutoOpenIntro = false) {
  const lesson = getActiveLesson();
  document.title = `${lesson.shortTitle} | OrbitLab Edu`;
  dom.lessonTitle.textContent = lesson.title;
  dom.lessonReading.textContent = lesson.reading;
  renderSidebar();
  renderDynamicLegend(lesson);
  renderWarpOptions(lesson);
  renderLessonControls();
  updatePlayPauseLabel();
  updateReadouts(true);
  if (shouldAutoOpenIntro) {
    openIntroCarousel(lesson, false);
  }
}

function updatePlayPauseLabel() {
  dom.playPauseBtn.textContent = sim.playing ? '⏸ Pause' : '▶ Play';
}

function updateReadouts(force = false) {
  const lesson = getActiveLesson();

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

  const mathHtml = lesson.getMath(sim);
  if (force || mathHtml !== lastMathHtml) {
    lastMathHtml = mathHtml;
    dom.mathContent.innerHTML = mathHtml;
  }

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
  sim.earthAngle += OMEGA_EARTH * simDt;

  // Always advance ISS target marker on launch-window missions (L15)
  if (MISSION_BRIEFS[lesson.id]?.requiresWindow) {
    sim.issTheta += ((2 * Math.PI) / orbitalPeriod(R_EARTH + 400)) * simDt;
  }

  if (lesson.id === 1 && sim.cannon.launched && !sim.cannon.impacted && !sim.cannon.escaped) {
    const step = stepGravity2D(sim.cannon.pos, sim.cannon.vel, simDt, 12);
    sim.cannon.pos = step.pos;
    sim.cannon.vel = step.vel;
    sim.cannon.impacted = step.impacted;

    const r = Math.hypot(step.pos[0], step.pos[1]);
    if (r > 75000) sim.cannon.escaped = true;

    const ang = Math.atan2(step.pos[1], step.pos[0]);
    let dAng = ang - sim.cannon.lastAngle;
    while (dAng > Math.PI) dAng -= 2 * Math.PI;
    while (dAng < -Math.PI) dAng += 2 * Math.PI;
    sim.cannon.sweptAngle += Math.abs(dAng);
    sim.cannon.lastAngle = ang;
    if (sim.cannon.sweptAngle >= Math.PI * 1.98) sim.cannon.completedOrbit = true;

    const lastPt = sim.cannon.trail[sim.cannon.trail.length - 1];
    if (!lastPt || Math.hypot(step.pos[0] - lastPt[0], step.pos[1] - lastPt[1]) > 180) {
      sim.cannon.trail.push([...step.pos]);
      if (sim.cannon.trail.length > 420) sim.cannon.trail.shift();
    }
  } else if (lesson.id === 2 || lesson.id === 3) {
    const r = R_EARTH + sim.params.altitude;
    const isGeo = lesson.id === 3 && Math.abs(sim.params.altitude - GEO_ALT_KM) <= 400;
    const omega = isGeo ? OMEGA_EARTH : (2 * Math.PI) / orbitalPeriod(r);
    const dTheta = omega * simDt;
    sim.theta += dTheta;

    const omegaLeo = (2 * Math.PI) / orbitalPeriod(R_EARTH + 400);
    sim.refTheta += omegaLeo * simDt;

    if (lesson.id === 2) {
      const hours = orbitalPeriod(r) / 3600;
      if (Math.abs(hours - 12.0) <= 0.25) {
        if (sim.angleSwept === 0) {
          // Anchor green verification sweep at the satellite's current angle when entering target band
          sim.sweepStartTheta = sim.theta - dTheta;
        }
        sim.angleSwept += dTheta;
      } else {
        sim.angleSwept = 0;
        sim.sweepStartTheta = sim.theta;
      }
    }

    if (lesson.id === 3) {
      const T = orbitalPeriod(r);
      const lonDiff = Math.abs(signedAngleDiffDeg(sim.theta, sim.earthAngle));
      if (Math.abs(sim.params.altitude - GEO_ALT_KM) <= 400 && Math.abs(T - 86164.09) <= 900 && lonDiff <= 45) {
        sim.observeTimeSec += realDtSec;
      } else {
        sim.observeTimeSec = 0;
      }
    }
  } else if (lesson.id === 4) {
    const rp = R_EARTH + 345;
    const orbit = orbitFromState2D([rp, 0], [0, sim.params.perigeeSpeed]);
    if (Number.isFinite(orbit.a) && orbit.e < 0.99) {
      const n = Math.sqrt(MU_EARTH / (orbit.a * orbit.a * orbit.a));
      const M0 = meanAnomalyFromTrue(sim.ellip4Angle, orbit.e);
      sim.ellip4Angle = trueAnomalyFromMean(M0 + n * simDt, orbit.e);
    }
  } else if (lesson.id === 5 || lesson.id === 6) {
    const next = advanceKeplerState(sim.sat.pos, sim.sat.vel, simDt, 0);
    sim.sat.pos = next.pos;
    sim.sat.vel = next.vel;
  } else if (lesson.id === 7) {
    const omega = (2 * Math.PI) / orbitalPeriod(R_EARTH + sim.params.altitude);
    sim.theta += omega * simDt;
    const latDeg = Math.abs(Math.asin(Math.sin((sim.params.inclination * Math.PI) / 180) * Math.sin(sim.theta)) * (180 / Math.PI));
    sim.maxLatObserved = Math.max(sim.maxLatObserved, latDeg);
  } else if (lesson.id === 8) {
    const omega = (2 * Math.PI) / orbitalPeriod(R_EARTH + sim.params.altitude);
    sim.theta += omega * simDt;
  } else if (lesson.id === 9) {
    const rp = R_EARTH + 600;
    const e = sim.params.eccentricity;
    const ra = rp * ((1 + e) / (1 - e));
    const a = (rp + ra) / 2;
    const n = Math.sqrt(MU_EARTH / (a * a * a));
    const M0 = meanAnomalyFromTrue(sim.ellip4Angle, e);
    sim.ellip4Angle = trueAnomalyFromMean(M0 + n * simDt, e);
  } else if (lesson.id === 10 && sim.launchAnim.launched) {
    sim.launchAnim.progress = Math.min(1, sim.launchAnim.progress + realDtSec * 0.45);
  } else if (lesson.id === 11 || lesson.id === 12) {
    const omega = (2 * Math.PI) / orbitalPeriod(R_EARTH + 400);
    sim.theta += omega * simDt;
    if (lesson.id === 12) {
      sim.params.scrubHours = ((sim.earthAngle / (2 * Math.PI)) * 24) % 24;
      const scrubSlider = document.getElementById('ctrl-scrubHours');
      if (scrubSlider) {
        scrubSlider.value = sim.params.scrubHours.toFixed(1);
        syncSliderVars(scrubSlider, scrubSlider.previousElementSibling?.querySelector('.control-value'), 'hrs');
      }
    }
  } else if (lesson.moduleId === 5) {
    const brief = MISSION_BRIEFS[lesson.id];
    if (sim.mission.launched) {
      const next = advanceKeplerState(sim.mission.sat.pos, sim.mission.sat.vel, simDt, sim.mission.incDeg);
      sim.mission.sat.pos = next.pos;
      sim.mission.sat.vel = next.vel;
      const orbit = orbitFromState2D(next.pos, next.vel);
      sim.theta = orbit.omega + orbit.nu;

      const status = evaluateMissionChecks(brief, sim);
      if (status && status.allMet) {
        sim.mission.stableTimeSec += realDtSec;
      } else {
        sim.mission.stableTimeSec = 0;
      }
    } else {
      sim.theta += ((2 * Math.PI) / 5500) * simDt;
      if (brief.requiresWindow) {
        sim.params.scrubHours = ((sim.earthAngle / (2 * Math.PI)) * 24) % 24;
        const scrubSlider = document.getElementById('ctrl-scrubHours');
        if (scrubSlider) {
          scrubSlider.value = sim.params.scrubHours.toFixed(1);
          syncSliderVars(scrubSlider, scrubSlider.previousElementSibling?.querySelector('.control-value'), 'hrs');
        }
      }
    }
  }
}

function loop(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
  lastFrameTime = now;

  stepSimulation(dt);

  const lesson = getActiveLesson();
  const { ctx, w, h } = prepareCanvas(dom.canvas);
  let scaleText = 'True 2D';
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

/* ---------------- Event Listeners ---------------- */
dom.playPauseBtn.addEventListener('click', () => {
  sim.playing = !sim.playing;
  updatePlayPauseLabel();
});

dom.resetSimBtn.addEventListener('click', () => {
  sim = createInitialSimState(progress.activeLesson);
  renderWarpOptions(getActiveLesson());
  renderLessonControls();
  updatePlayPauseLabel();
  updateReadouts(true);
});

dom.warpSelect.addEventListener('change', () => {
  sim.warp = Number(dom.warpSelect.value);
});

dom.openWelcomeBtn.addEventListener('click', openWelcomeModal);
dom.welcomeCloseBtn.addEventListener('click', () => dismissWelcomeModal(false));
dom.welcomeSkipBtn.addEventListener('click', () => dismissWelcomeModal(false));
dom.welcomeStartBtn.addEventListener('click', () => dismissWelcomeModal(true));

dom.openSlidesBtn.addEventListener('click', () => {
  openIntroCarousel(getActiveLesson(), true);
});

dom.introCloseBtn.addEventListener('click', closeIntroCarousel);
dom.introSkipBtn.addEventListener('click', closeIntroCarousel);
dom.introNextBtn.addEventListener('click', () => {
  if (introSlideIdx >= introTotalSlides - 1) {
    closeIntroCarousel();
  } else {
    scrollToSlide(introSlideIdx + 1);
  }
});

// Close scoped workspace overlay when clicking shaded area or pressing Escape
dom.workspaceOverlay.addEventListener('pointerdown', (e) => {
  if (e.target !== dom.workspaceOverlay) return;
  if (!dom.welcomePanel.hidden) dismissWelcomeModal(false);
  else if (!dom.introPanel.hidden) closeIntroCarousel();
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && isWorkspaceOverlayOpen()) {
    if (!dom.welcomePanel.hidden) dismissWelcomeModal(false);
    else if (!dom.introPanel.hidden) closeIntroCarousel();
  }
});

let markerRaf = 0;
dom.introTrack.addEventListener('scroll', () => {
  if (introPendingIdx === null && !markerRaf) {
    markerRaf = window.requestAnimationFrame(() => {
      markerRaf = 0;
      const idx = nearestSlideIndex();
      if (idx !== introSlideIdx) {
        introSlideIdx = idx;
        syncCarouselButtons(idx);
      }
    });
  }
  if (!('onscrollend' in window)) {
    window.clearTimeout(introScrollTimer);
    introScrollTimer = window.setTimeout(handleCarouselSettle, 120);
  }
});

if ('onscrollend' in window) {
  dom.introTrack.addEventListener('scrollend', handleCarouselSettle);
}

dom.completeBtn.addEventListener('click', () => {
  if (!currentChallengePassed) return;
  const lesson = getActiveLesson();
  if (!progress.completedLessons.includes(lesson.id)) {
    progress.completedLessons.push(lesson.id);
    progress.completedLessons.sort((a, b) => a - b);
  }
  if (lesson.id < LESSONS.length) {
    progress.activeLesson = lesson.id + 1;
    saveProgress(progress);
    sim = createInitialSimState(progress.activeLesson);
    loadLessonUI(true);
  } else {
    saveProgress(progress);
    renderSidebar();
    updateReadouts(true);
  }
});

// Reset Progress modal + light-dismiss fallback
dom.openResetBtn.addEventListener('click', () => {
  dom.resetDialog.showModal();
});

dom.resetDialog.addEventListener('close', () => {
  if (dom.resetDialog.returnValue === 'confirm') {
    progress = clearProgress();
    sim = createInitialSimState(1);
    loadLessonUI(false);
    openWelcomeModal();
  }
  dom.resetDialog.returnValue = '';
});

function installLightDismissFallback(dialogEl) {
  if ('closedBy' in HTMLDialogElement.prototype) return;
  let pressedOutside = false;
  const isOutside = (e) => {
    const r = dialogEl.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  dialogEl.addEventListener('pointerdown', (e) => {
    pressedOutside = isOutside(e);
  });
  dialogEl.addEventListener('pointerup', (e) => {
    if (pressedOutside && isOutside(e)) dialogEl.close('');
  });
}

installLightDismissFallback(dom.resetDialog);

// Initialize: show Welcome popup on first visit inside workspace, otherwise open lesson UI
loadLessonUI(progress.seenWelcome);
if (!progress.seenWelcome) {
  openWelcomeModal();
}
window.requestAnimationFrame(loop);
