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
    caches: { open: async () => cache, keys: async () => ['egg-exactly-web-shell-v0', 'egg-exactly-web-shell-v6', 'other-app-cache'], delete: async key => deleted.push(key) },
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

test('offline alarm serves byte ranges, including Safari probes and suffixes', async () => {
  const listeners = {};
  const bytes = new Uint8Array([82, 73, 70, 70, 1, 2, 3, 4]);
  const sandbox = {
    URL, Response, Headers,
    self: { location: { origin: 'https://sumoward.github.io' }, registration: { scope: 'https://sumoward.github.io/egg-timer-web/' },
      addEventListener: (type, callback) => { listeners[type] = callback; } },
    caches: { open: async () => ({ match: async () => new Response(bytes, { headers: { 'Content-Type': 'audio/wav' } }) }) },
    fetch: async () => { throw new Error('offline'); }
  };
  vm.runInNewContext(await readFile(new URL('../sw.js', import.meta.url), 'utf8'), sandbox);
  async function request(range) {
    let response;
    listeners.fetch({ request: { url: 'https://sumoward.github.io/egg-timer-web/assets/bell.wav', method: 'GET', headers: new Headers(range ? { Range: range } : {}) },
      respondWith: promise => { response = promise; } });
    return response;
  }
  for (const [range, contentRange, expected] of [
    ['bytes=0-1', 'bytes 0-1/8', [82, 73]],
    ['bytes=4-', 'bytes 4-7/8', [1, 2, 3, 4]],
    ['bytes=-2', 'bytes 6-7/8', [3, 4]],
    ['bytes=6-99', 'bytes 6-7/8', [3, 4]]
  ]) {
    const response = await request(range);
    assert.equal(response.status, 206, range);
    assert.equal(response.headers.get('Content-Range'), contentRange);
    assert.equal(response.headers.get('Content-Length'), String(expected.length));
    assert.equal(response.headers.get('Content-Type'), 'audio/wav');
    assert.deepEqual([...new Uint8Array(await response.arrayBuffer())], expected);
  }
  for (const range of ['bytes=99-', 'bytes=-0']) {
    const response = await request(range);
    assert.equal(response.status, 416);
    assert.equal(response.headers.get('Content-Range'), 'bytes */8');
  }
  for (const range of [undefined, 'invalid', 'bytes=0-1,4-5']) {
    const response = await request(range);
    assert.equal(response.status, 200);
    assert.deepEqual([...new Uint8Array(await response.arrayBuffer())], [...bytes]);
  }
});
