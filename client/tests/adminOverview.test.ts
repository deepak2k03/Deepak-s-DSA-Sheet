import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSparklinePaths,
  computeNiceAxisTicks,
  formatActivityTimestamp,
  formatChartDayLabel,
} from '../src/utils/adminOverview.ts';

describe('admin overview telemetry helpers', () => {
  test('computeNiceAxisTicks generates monotonic zero-anchored ticks covering maxValue', () => {
    const zeroResult = computeNiceAxisTicks(0);
    assert.deepEqual(zeroResult.ticks, [0, 20, 40, 60, 80, 100]);

    const result112 = computeNiceAxisTicks(112, 6);
    assert.equal(result112.ticks[0], 0);
    assert.ok(result112.maxTick >= 112);
    for (let i = 1; i < result112.ticks.length; i += 1) {
      assert.ok(result112.ticks[i] > result112.ticks[i - 1]);
    }
  });

  test('buildSparklinePaths builds valid non-NaN SVG path geometry for flat and varying series', () => {
    const flat = buildSparklinePaths([
      { date: '2026-12-20', value: 10 },
      { date: '2026-12-21', value: 10 },
    ]);
    assert.ok(flat.linePath.startsWith('M 0 '));
    assert.ok(!flat.linePath.includes('NaN'));
    assert.ok(flat.areaPath.endsWith('Z'));

    const rising = buildSparklinePaths([
      { date: '2026-12-20', value: 5 },
      { date: '2026-12-21', value: 15 },
      { date: '2026-12-22', value: 45 },
    ]);
    assert.ok(!rising.linePath.includes('NaN'));
    assert.ok(rising.linePath.includes('L '));
  });

  test('formats YYYY-MM-DD chart day labels and ISO timestamps cleanly', () => {
    const dayLabel = formatChartDayLabel('2026-12-29');
    assert.ok(dayLabel.includes('Dec'));
    assert.ok(dayLabel.includes('29'));

    assert.equal(formatActivityTimestamp(null), '—');
    const formatted = formatActivityTimestamp('2026-12-29T12:15:00.000Z');
    assert.ok(formatted.includes('2026'));
  });
});
