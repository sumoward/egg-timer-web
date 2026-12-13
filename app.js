import { PRESETS, ICE_BATH, STORAGE_KEY, fresh, restore, reconcile, transition, secondsLeft, formatTime } from './timer.js';

const $ = id => document.getElementById(id);
const names = { soft: 'Soft & golden', medium: 'A jammy centre', hard: 'Firm all the way' };
let storageOK = true;
function readState() {
  try { return restore(localStorage.getItem(STORAGE_KEY)); }
  catch { storageOK = false; return state ?? fresh(); }
}
let state = fresh();
state = readState();
function saveState(next) {
  state = next;
  try {
    const raw = JSON.stringify(state);
    if (localStorage.getItem(STORAGE_KEY) !== raw) localStorage.setItem(STORAGE_KEY, raw);
  }
  catch { storageOK = false; }
}
// Web Locks serializes actions across tabs in supporting browsers.
function exclusive(work) {
  return navigator.locks ? navigator.locks.request(STORAGE_KEY, work) : Promise.resolve(work());
}

const bell = new Audio(new URL('./assets/bell.wav', import.meta.url));
bell.preload = 'auto';
let audioMode = 'silent';
let playPending = false;
let soundBlocked = false;
function stopSound() {
  bell.pause();
  bell.currentTime = 0;
  bell.loop = false;
  audioMode = 'silent';
  soundBlocked = false;
}
function primeSound() {
  if (audioMode === 'alarm') return;
  audioMode = 'prime';
  bell.volume = 0;
  bell.play().then(() => {
    if (audioMode === 'prime') stopSound();
    bell.volume = 1;
  }).catch(() => { bell.volume = 1; });
}
function soundAlarm(force = false) {
  if (playPending || (!bell.paused && audioMode === 'alarm') || (soundBlocked && !force)) return;
  audioMode = 'alarm';
  bell.volume = 1;
  bell.loop = true;
  playPending = true;
  bell.play().then(() => {
    soundBlocked = false;
    if (state.status !== 'alarm') stopSound();
  }).catch(() => { soundBlocked = true; }).finally(() => {
    playPending = false;
    $('sound-retry').hidden = state.status !== 'alarm' || !soundBlocked;
  });
}
bell.addEventListener('error', () => {
  soundBlocked = true;
  $('sound-retry').hidden = state.status !== 'alarm';
});
$('sound-retry').addEventListener('click', () => soundAlarm(true));
$('sound-test').addEventListener('click', () => {
  if (state.status === 'alarm') { soundAlarm(true); return; }
  audioMode = 'test';
  bell.loop = false;
  bell.volume = 1;
  bell.currentTime = 0;
  bell.play().catch(() => {
    $('announcement').textContent = 'Sound could not play. Check your browser sound settings.';
    $('start-hint').textContent = 'Sound unavailable. Check browser sound settings.';
  });
});

let wakeLock;
let wakePending = false;
async function syncWakeLock() {
  const wanted = $('keep-awake').checked && state.status === 'running' && document.visibilityState === 'visible';
  if (!wanted) { await wakeLock?.release().catch(() => {}); wakeLock = null; return; }
  if (wakeLock || wakePending) return;
  if (!navigator.wakeLock) {
    $('device-note').textContent = 'Screen wake lock isn’t supported here. Keep your device awake and this app open for an on-time alarm. The countdown catches up when you return.';
    return;
  }
  wakePending = true;
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener('release', () => { wakeLock = null; });
    if (!$('keep-awake').checked || state.status !== 'running') { await wakeLock.release(); wakeLock = null; }
  } catch {
    $('device-note').textContent = 'Couldn’t keep the screen awake. Keep your device awake manually and this app open for an on-time alarm. The countdown catches up when you return.';
  } finally { wakePending = false; }
}
$('keep-awake').addEventListener('change', syncWakeLock);

let lastView = '';
let lastAnnouncement = '';
function render() {
  const left = secondsLeft(state);
  const ice = state.phase === 'ice';
  const alarm = state.status === 'alarm';
  const finished = state.status === 'finished';
  const running = state.status === 'running';
  const paused = state.status === 'paused';
  const ready = state.status === 'ready';
  const view = `${state.phase}-${state.status}-${state.preset}`;
  const total = ice ? ICE_BATH : PRESETS[state.preset];
  $('countdown').textContent = formatTime(left);
  $('countdown').setAttribute('aria-label', `${Math.floor(left / 60)} minutes ${left % 60} seconds remaining`);
  $('progress').style.strokeDashoffset = 873.3628 * (1 - left / total);
  document.title = ready ? 'Egg, exactly — a little timer for a better breakfast' : `${formatTime(left)} · ${ice ? 'Ice bath' : state.preset} · Egg, exactly`;
  if (view !== lastView) {
    $('timer').classList.toggle('is-ice', ice);
    $('timer').classList.toggle('is-alarm', alarm);
    $('phase-label').textContent = ice ? 'THE ICE BATH' : 'THE BOIL';
    $('state-label').textContent = ({ ready: 'Ready when you are', running: 'A little patience…', paused: 'Timer paused', alarm: 'Time’s up!', finished: 'All done' })[state.status];
    $('timer-caption').textContent = ice ? 'Cool & easy' : names[state.preset];
    $('face-note').textContent = alarm || finished ? (ice ? 'Breakfast is served.' : 'Next stop: ice water.') : paused ? 'The eggs are still cooking.' : ice ? 'Stop the cooking. Keep the goodness.' : 'A little patience. A perfect yolk.';
    $('primary-label').textContent = alarm ? 'Stop alarm' : finished ? (ice ? 'Cook another egg' : 'Start 2-min ice bath') : running ? 'Pause timer' : paused ? 'Resume timer' : 'Start cooking';
    $('play-icon').toggleAttribute('hidden', !ready && !paused);
    $('reset').hidden = ready;
    $('reset').textContent = alarm || finished ? (ice ? 'Back to cooking' : 'Skip ice bath / cook again') : 'Cancel / reset timer';
    $('completion').hidden = !alarm && !finished;
    $('completion-title').textContent = ice ? 'Cool, calm & ready to eat.' : 'Your eggs are ready!';
    $('completion-copy').textContent = ice ? 'Take your eggs out of the ice water. Enjoy.'
      : finished ? 'Transfer your eggs to ice water, then start the 2-minute ice bath when you’re ready.'
        : 'Transfer your eggs to ice water. Stop the alarm, then start the 2-minute ice bath.';
    if (alarm && state.deadline) {
      $('completion-copy').textContent += ` Ready since ${new Date(state.deadline).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`;
    }
    $('start-hint').textContent = paused ? 'Pausing the timer does not pause the cooking.' : finished && !ice ? 'Start the ice bath only after transferring your eggs.' : running ? (ice ? 'Two cool minutes. Then you’re all set.' : 'We’re counting. You put the toast on.') : ready ? 'Start when your eggs go into the water.' : alarm ? 'The alert stays here until you stop it.' : 'Here’s to a very good breakfast.';
    $('preset-help').textContent = ready ? 'Pick your perfect yolk. We’ll do the rest.' : 'One timer at a time. Reset to change your eggs.';
    $('recipe-link').href = `#recipes-${state.preset}`;
    $('recipe-link').textContent = `Ideas for ${state.preset} eggs ↓`;
    document.querySelectorAll('[data-preset]').forEach(button => {
      const selected = button.dataset.preset === state.preset;
      button.disabled = !ready;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    syncWakeLock();
    lastView = view;
  }
  if (alarm) soundAlarm();
  else if (audioMode === 'alarm') stopSound();
  $('sound-retry').hidden = !alarm || !soundBlocked;
  $('storage-warning').hidden = storageOK;
  const announcement = alarm ? (ice ? 'Ice bath finished. Stop alarm.' : 'Eggs ready. Move them to ice water, then stop alarm.')
    : paused ? 'Timer paused. Your eggs are still cooking.'
      : running && (left % 60 === 0 || left <= 10) ? `${ice ? 'Ice bath' : 'Cooking'}: ${Math.floor(left / 60)} minutes ${left % 60} seconds remaining.` : '';
  if (announcement && announcement !== lastAnnouncement) {
    $('announcement').textContent = announcement;
    lastAnnouncement = announcement;
  }
}

async function act(action) {
  await exclusive(() => {
    const current = storageOK ? readState() : state;
    saveState(transition(current, action));
    render();
  });
}
document.querySelectorAll('[data-preset]').forEach(button => button.addEventListener('click', () => act({ type: 'select', preset: button.dataset.preset })));
$('primary').addEventListener('click', () => {
  // Unlock audio synchronously in this user gesture, before asynchronous cross-tab locking.
  if (['ready', 'paused', 'finished'].includes(state.status)) primeSound();
  const action = state.status === 'alarm' ? 'stop' : state.status === 'finished' ? (state.phase === 'cook' ? 'ice' : 'reset') : state.status === 'running' ? 'pause' : 'start';
  if (action === 'stop') stopSound();
  act({ type: action });
});
$('reset').addEventListener('click', () => {
  if (['running', 'paused', 'alarm'].includes(state.status) && !confirm('Cancel this timer and return to cooking?')) return;
  stopSound();
  act({ type: 'reset' });
});
async function refresh() {
  await exclusive(() => {
    const current = storageOK ? readState() : state;
    const next = reconcile(current);
    // Persist an expired timer as an unacknowledged alert, never auto-start the bath.
    if (next.status === 'alarm' && current.status !== 'finished') saveState(next);
    else state = next;
    render();
  });
}
window.addEventListener('storage', event => { if (event.key === STORAGE_KEY || event.key === null) refresh(); });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { soundBlocked = false; refresh(); syncWakeLock(); }
});
window.addEventListener('pageshow', () => { soundBlocked = false; refresh(); });
setInterval(refresh, 250);
render();

let installPrompt;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
  $('install-native').hidden = false;
});
$('install-open').addEventListener('click', () => $('install-dialog').showModal());
$('install-close').addEventListener('click', () => $('install-dialog').close());
$('install-dialog').addEventListener('click', event => { if (event.target === $('install-dialog')) {
  const bounds = event.target.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) event.target.close();
} });
$('install-native').addEventListener('click', async () => {
  if (!installPrompt) return;
  await installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  $('install-native').hidden = true;
});
window.addEventListener('appinstalled', () => {
  $('install-dialog').close();
  $('install-open').querySelector('span').textContent = 'App installed';
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then(async registration => {
    await navigator.serviceWorker.ready;
    const ready = () => {
      $('offline-status').textContent = navigator.onLine ? 'Ready offline' : 'You’re offline. All set.';
      $('offline-status').classList.add('ready');
    };
    ready();
    window.addEventListener('online', ready);
    window.addEventListener('offline', ready);
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) $('offline-status').textContent = 'Update ready. Close all app tabs to apply.';
      });
    });
  }).catch(() => { $('offline-status').textContent = 'Offline setup unavailable'; });
} else $('offline-status').textContent = 'Offline use needs a modern browser';
