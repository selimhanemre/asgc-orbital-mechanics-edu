const STORAGE_KEY = 'asgc_orbital_progress_v1';

const DEFAULT_PROGRESS = {
  version: 1,
  completedLessons: [],
  activeLesson: 1,
  showMath: false,
  capstoneCompletedBriefs: [],
};

export function loadProgress() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_PROGRESS };
    const completedLessons = Array.isArray(parsed.completedLessons)
      ? [...new Set(parsed.completedLessons.filter((n) => Number.isInteger(n) && n >= 1 && n <= 15))]
      : [];
    const activeLesson =
      Number.isInteger(parsed.activeLesson) && parsed.activeLesson >= 1 && parsed.activeLesson <= 15
        ? parsed.activeLesson
        : 1;
    const showMath = Boolean(parsed.showMath);
    const capstoneCompletedBriefs = Array.isArray(parsed.capstoneCompletedBriefs)
      ? [...new Set(parsed.capstoneCompletedBriefs.filter((id) => typeof id === 'string'))]
      : [];
    return {
      version: 1,
      completedLessons,
      activeLesson,
      showMath,
      capstoneCompletedBriefs,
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
