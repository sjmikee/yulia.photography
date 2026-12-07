import assert from 'node:assert/strict';
import test from 'node:test';
import { ReportCache } from '../src/lib/marketing/report-cache.ts';
test('cache caps work and stored keys, rejects stale after grace, and invalidates permission failures', async () => {
  let time = 0,
    release;
  const c = new ReportCache(2, () => time, 1),
    val = (n) => async () => n;
  await c.read('a', 10, val(1));
  const held = c.read(
    'b',
    10,
    () =>
      new Promise((r) => {
        release = r;
      })
  );
  await assert.rejects(c.read('c', 10, val(3)), /busy/);
  release(2);
  await held;
  await c.read('c', 10, val(3));
  assert.equal((await c.read('a', 10, val(4))).value, 4);
  time = 12;
  await assert.rejects(
    c.read('a', 10, async () => {
      throw { response: { status: 403 } };
    })
  );
  await assert.rejects(
    c.read('a', 10, async () => {
      throw { code: 503 };
    })
  );
  await c.read('a', 10, val(5));
  time = 23;
  await assert.rejects(
    c.read(
      'a',
      10,
      async () => {
        time = 50;
        throw { code: 503 };
      },
      10
    )
  );
});
