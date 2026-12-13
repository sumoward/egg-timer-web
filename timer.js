export const PRESETS = Object.freeze({ soft: 360, medium: 480, hard: 660 });
export const ICE_BATH = 120;
export const STORAGE_KEY = 'egg-exactly-web-v1';

export function fresh(preset = 'soft') {
  return { version: 1, preset, phase: 'cook', status: 'ready', remaining: PRESETS[preset], deadline: null };
}

export function secondsLeft(state, now = Date.now()) {
  return state.status === 'running' ? Math.max(0, Math.ceil((state.deadline - now) / 1000)) : Math.ceil(state.remaining);
}

export function reconcile(state, now = Date.now()) {
  return state.status === 'running' && secondsLeft(state, now) === 0
    ? { ...state, status: 'alarm', remaining: 0 } : state;
}

export function transition(input, action, now = Date.now()) {
  const state = reconcile(input, now);
  switch (action.type) {
    case 'select': return state.status === 'ready' && Object.hasOwn(PRESETS, action.preset) ? fresh(action.preset) : state;
    case 'start':
    case 'resume': return ['ready', 'paused'].includes(state.status)
      ? { ...state, status: 'running', deadline: now + state.remaining * 1000 } : state;
    case 'pause': return state.status === 'running'
      ? { ...state, status: 'paused', remaining: Math.max(0, (state.deadline - now) / 1000), deadline: null } : state;
    case 'stop': return state.status === 'alarm' ? { ...state, status: 'finished' } : state;
    case 'ice': return state.phase === 'cook' && ['alarm', 'finished'].includes(state.status)
      ? { ...state, phase: 'ice', status: 'running', remaining: ICE_BATH, deadline: now + ICE_BATH * 1000 } : state;
    case 'reset': return fresh(state.preset);
    default: return state;
  }
}

export function restore(raw, now = Date.now()) {
  try {
    const s = JSON.parse(raw);
    if (s?.version !== 1 || !Object.hasOwn(PRESETS, s.preset) || !['cook', 'ice'].includes(s.phase) ||
      !['ready', 'running', 'paused', 'alarm', 'finished'].includes(s.status) ||
      !Number.isFinite(s.remaining) || s.remaining < 0 || s.remaining > (s.phase === 'ice' ? ICE_BATH : PRESETS[s.preset]) ||
      (s.status === 'running' && (!Number.isFinite(s.deadline) || s.deadline <= 0)) ||
      (['alarm', 'finished'].includes(s.status) && s.remaining !== 0) ||
      (s.status === 'ready' && (s.phase !== 'cook' || s.remaining !== PRESETS[s.preset]))) return fresh();
    return reconcile(s, now);
  } catch { return fresh(); }
}

export function formatTime(seconds) {
  return `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
}
