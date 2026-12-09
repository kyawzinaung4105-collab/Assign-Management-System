import assert from 'node:assert/strict';
import { formatLeaveUnits, leaveDurationUnits, sumLeaveUnits } from '../src/utils/leaveUtils.ts';

assert.equal(leaveDurationUnits({ duration: 'Full' }), 1, 'A full-day leave must count as 1');
assert.equal(leaveDurationUnits({ duration: 'Half' }), 0.5, 'A half-day leave must count as 0.5');
assert.equal(
  sumLeaveUnits([{ duration: 'Half' }, { duration: 'Half' }, { duration: 'Full' }]),
  2,
  'Half days must add up as 0.5 each',
);
assert.equal(formatLeaveUnits(0.5), '0.5', 'Half days must display as 0.5');
assert.equal(formatLeaveUnits(1.5), '1.5', 'Mixed half and full days must display one decimal');
assert.equal(formatLeaveUnits(2), '2', 'Whole days must display without decimals');

console.log('leave unit tests passed');
