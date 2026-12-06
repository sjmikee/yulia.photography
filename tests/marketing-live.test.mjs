import test from 'node:test';
import assert from 'node:assert/strict';
import { liveDemo } from '../src/lib/marketing/live-demo.ts';

test('live fixture is stable within a minute and shows overlapping user windows', () => {
  const data = liveDemo(new Date('2026-10-01T09:00:01Z'));
  assert.deepEqual(data, liveDemo(new Date('2026-10-01T09:00:58Z')));
  assert.ok(data.five > 0 && data.five <= data.thirty);
});
