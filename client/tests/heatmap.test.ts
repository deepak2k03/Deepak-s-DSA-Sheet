import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { buildMonthwiseHeatmap, getHeatmapIntensityLevel } from '../src/utils/heatmap.ts';

describe('monthwise heatmap utility', () => {
  test('generates 12 separated months with clean week boundaries in rolling mode', () => {
    const ref = new Date(2026, 11, 11); // Dec 11, 2026
    const result = buildMonthwiseHeatmap([], { referenceDate: ref });

    assert.equal(result.months.length, 12);
    assert.equal(result.months[0].key, '2026-01');
    assert.equal(result.months[11].key, '2026-12');

    for (const monthBlock of result.months) {
      for (const week of monthBlock.weeks) {
        assert.equal(week.length, 7);
        for (const day of week) {
          if (day) {
            assert.equal(day.month, monthBlock.month);
          }
        }
      }
    }
  });

  test('marks future days in current month as isFuture and zeroes future counts', () => {
    const ref = new Date(2026, 11, 11);
    const history = [
      { problemId: '1', solvedAt: new Date(2026, 11, 10, 12, 0).toISOString() },
      { problemId: '2', solvedAt: new Date(2026, 11, 10, 18, 0).toISOString() },
      { problemId: '3', solvedAt: new Date(2026, 11, 20, 10, 0).toISOString() },
    ];
    const result = buildMonthwiseHeatmap(history, { referenceDate: ref });
    const dec = result.months[11];

    const flatDays = dec.weeks.flat().filter((d): d is NonNullable<typeof d> => d !== null);
    const dec10 = flatDays.find((d) => d.key === '2026-12-10');
    const dec20 = flatDays.find((d) => d.key === '2026-12-20');

    assert.equal(dec10?.count, 2);
    assert.equal(dec10?.isFuture, false);
    assert.equal(dec20?.isFuture, true);
    assert.equal(dec20?.count, 0);
    assert.equal(dec.totalSubmissions, 2);
    assert.equal(dec.activeDays, 1);
  });

  test('computes currentStreak and maxStreak accurately', () => {
    const ref = new Date(2026, 11, 11);
    const history = [
      { problemId: '1', solvedAt: new Date(2026, 5, 1, 10, 0).toISOString() },
      { problemId: '2', solvedAt: new Date(2026, 5, 2, 10, 0).toISOString() },
      { problemId: '3', solvedAt: new Date(2026, 5, 3, 10, 0).toISOString() },
      { problemId: '4', solvedAt: new Date(2026, 5, 4, 10, 0).toISOString() },
      { problemId: '5', solvedAt: new Date(2026, 11, 10, 9, 0).toISOString() },
      { problemId: '6', solvedAt: new Date(2026, 11, 11, 9, 0).toISOString() },
    ];

    const result = buildMonthwiseHeatmap(history, { referenceDate: ref });
    assert.equal(result.currentStreak, 2);
    assert.equal(result.maxStreak, 4);
    assert.equal(result.totalSubmissions, 6);
    assert.equal(result.activeDays, 6);
  });

  test('supports explicit calendar year selection and year labels when spanning years', () => {
    const ref = new Date(2027, 1, 15); // Feb 15, 2027 -> Mar 2026 .. Feb 2027
    const rolling = buildMonthwiseHeatmap([], { referenceDate: ref, year: 'rolling' });
    assert.equal(rolling.months[0].shortLabel, "Mar '26");
    assert.equal(rolling.months[10].shortLabel, "Jan '27");

    const explicitYear = buildMonthwiseHeatmap([], { referenceDate: ref, year: 2026 });
    assert.equal(explicitYear.months[0].key, '2026-01');
    assert.equal(explicitYear.months[11].key, '2026-12');
    assert.equal(explicitYear.months[0].shortLabel, 'Jan');
  });

  test('maps submission counts to discrete intensity levels', () => {
    assert.equal(getHeatmapIntensityLevel(0, true), -1);
    assert.equal(getHeatmapIntensityLevel(0, false), 0);
    assert.equal(getHeatmapIntensityLevel(1, false), 1);
    assert.equal(getHeatmapIntensityLevel(3, false), 2);
    assert.equal(getHeatmapIntensityLevel(5, false), 3);
    assert.equal(getHeatmapIntensityLevel(7, false), 4);
  });

  test('combines manual and verified submissions into continuous streaks and heatmap counts', () => {
    const ref = new Date(2026, 11, 29);
    const mergedHistory = [
      // Day 1: manual solve
      { problemId: '201', solvedAt: new Date(2026, 11, 27, 11, 0).toISOString() },
      // Day 2: verified solve
      { problemId: '1', solvedAt: new Date(2026, 11, 28, 16, 0).toISOString() },
      // Day 3: both a manual solve and a verified solve
      { problemId: '202', solvedAt: new Date(2026, 11, 29, 9, 0).toISOString() },
      { problemId: '2', solvedAt: new Date(2026, 11, 29, 18, 0).toISOString() },
    ];

    const result = buildMonthwiseHeatmap(mergedHistory, { referenceDate: ref });
    const dec = result.months[11];
    const dec29 = dec.weeks.flat().find((d) => d?.key === '2026-12-29');

    assert.equal(result.currentStreak, 3);
    assert.equal(result.maxStreak, 3);
    assert.equal(result.activeDays, 3);
    assert.equal(result.totalSubmissions, 4);
    assert.equal(dec29?.count, 2);
  });
});
