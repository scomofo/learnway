import test from 'node:test';
import assert from 'node:assert/strict';
import fs, { writeFile } from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';

test('the retired pin command neither fetches nor replaces the local viewer', async t => {
  const request = t.mock.method(globalThis, 'fetch', async () =>
    new Response('Service unavailable', { status: 503 }));
  const writer = t.mock.method(fs, 'writeFile', async () => {});
  // The old script imports writeFile by name. Route that binding to the spy too.
  syncBuiltinESMExports();
  t.after(() => {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  });
  assert.equal(writeFile, writer);
  await import('../scripts/pin-views.mjs');
  assert.deepEqual(writer.mock.calls.map(call => call.arguments), []);
  assert.equal(request.mock.callCount(), 0);
});
