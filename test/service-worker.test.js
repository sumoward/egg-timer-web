import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

test('offline worker is project-scoped and never deletes sibling app caches', async () => {
  const listeners = {};
  const deleted = [];
  let claimed = false;
  const cache = {
    addAll: async paths => { assert.ok(paths.includes('./assets/bell.wav')); assert.ok(paths.includes('./timer.js')); },
    match: async url => url.includes('app.js') ? new Response('cached app') : url === './index.html' ? new Response('cached page') : undefined
  };
  const sandbox = {
    URL, Response,
    self: { location: { origin: 'https://sumoward.github.io' }, registration: { scope: 'https://sumoward.github.io/egg-timer-web/' },
      clients: { claim: async () => { claimed = true; } }, addEventListener: (type, cb) => { listeners[type] = cb; } },
    caches: { open: async () => cache, keys: async () => ['egg-exactly-web-shell-v0', 'egg-exactly-web-shell-v3', 'other-app-cache'], delete: async key => deleted.push(key) },
    fetch: async () => { throw new Error('offline'); }
  };
  vm.runInNewContext(await readFile(new URL('../sw.js', import.meta.url), 'utf8'), sandbox);
  let done;
  listeners.install({ waitUntil: promise => { done = promise; } });
  await done;
  listeners.activate({ waitUntil: promise => { done = promise; } });
  await done;
  assert.deepEqual(deleted, ['egg-exactly-web-shell-v0']);
  assert.ok(claimed);
  let response;
  const event = (url, mode) => ({ request: { url, method: 'GET', mode }, respondWith: promise => { response = promise; } });
  listeners.fetch(event('https://sumoward.github.io/egg-timer-site/', 'navigate'));
  assert.equal(response, undefined);
  listeners.fetch(event('https://sumoward.github.io/egg-timer-web/app.js?x=1'));
  assert.equal(await (await response).text(), 'cached app');
  listeners.fetch(event('https://sumoward.github.io/egg-timer-web/unknown', 'navigate'));
  assert.equal(await (await response).text(), 'cached page');
});
