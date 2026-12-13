const STORAGE_KEY = 'orbitlab_edu_progress_v1';

const DEFAULT_PROGRESS = {
  version: 1,
  completedLessons: [],
  activeLesson: 1,
  viewedIntros: [],
  seenWelcome: false,
};

export function loadProgress() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_PROGRESS };
    const completedLessons = Array.isArray(parsed.completedLessons)
      ? [...new Set(parsed.completedLessons.filter((n) => Number.isInteger(n) && n >= 1 && n <= 17))]
      : [];
    const activeLesson =
      Number.isInteger(parsed.activeLesson) && parsed.activeLesson >= 1 && parsed.activeLesson <= 17
        ? parsed.activeLesson
        : 1;
    const viewedIntros = Array.isArray(parsed.viewedIntros)
      ? [...new Set(parsed.viewedIntros.filter((n) => Number.isInteger(n) && n >= 1 && n <= 17))]
      : [];
    return {
      version: 1,
      completedLessons,
      activeLesson,
      viewedIntros,
      seenWelcome: Boolean(parsed.seenWelcome),
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(progress) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function clearProgress() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return { ...DEFAULT_PROGRESS };
}
