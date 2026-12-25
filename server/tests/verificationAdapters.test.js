const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  generateVerificationChallengeToken,
  matchesChallengeTokenHash,
} = require('../utils/verificationTokens');
const { LeetCodeVerificationAdapter } = require('../services/verification/adapters/LeetCodeVerificationAdapter');
const {
  GFGVerificationAdapter,
  parseGfgTimestamp,
} = require('../services/verification/adapters/GFGVerificationAdapter');

describe('verification tokens and platform adapters (mocked fixtures)', () => {
  it('generates CSPRNG CQ-VERIFY tokens and verifies SHA-256 hash in bio text', () => {
    const { plainToken, tokenHash, tokenHint } = generateVerificationChallengeToken();
    assert.match(plainToken, /^CQ-VERIFY-[A-F0-9]{6}$/);
    assert.ok(tokenHint.startsWith('CQ-VERIFY-'));
    assert.notEqual(tokenHash, plainToken);

    assert.equal(
      matchesChallengeTokenHash(`Competitive programmer | ${plainToken} | CS`, tokenHash),
      true
    );
    assert.equal(matchesChallengeTokenHash('CQ-VERIFY-000000', tokenHash), false);
  });

  it('LeetCode adapter verifies bio token and normalizes recent AC submissions', async () => {
    const { plainToken, tokenHash } = generateVerificationChallengeToken();
    const adapter = new LeetCodeVerificationAdapter({
      isEnabledFn: async () => true,
      httpFetch: async (_url, init) => {
        const parsedBody = JSON.parse(init.body);
        if (parsedBody.query.includes('userPublicProfile')) {
          return {
            ok: true,
            status: 200,
            text: JSON.stringify({
              data: {
                matchedUser: {
                  username: 'alice_lc',
                  profile: { realName: 'Alice', aboutMe: `Bio ${plainToken}` },
                },
              },
            }),
          };
        }
        return {
          ok: true,
          status: 200,
          text: JSON.stringify({
            data: {
              recentAcSubmissionList: [
                { id: '991', title: 'Two Sum', titleSlug: 'two-sum', timestamp: '1735000000' },
                { id: '992', title: '3Sum', titleSlug: '3sum', timestamp: '1735000500' },
              ],
            },
          }),
        };
      },
    });

    const ownership = await adapter.verifyOwnership('alice_lc', tokenHash);
    assert.equal(ownership.verified, true);

    const subs = await adapter.fetchSolvedSubmissions('alice_lc');
    assert.equal(subs.records.length, 2);
    assert.equal(subs.records[0].problemSlug, 'two-sum');
    assert.equal(subs.records[0].externalSubmissionId, '991');
    assert.ok(subs.historyWindowNote.includes('20'));
  });

  it('LeetCode adapter surfaces rate limits, disabled flags, and upstream blocks accurately', async () => {
    const disabledAdapter = new LeetCodeVerificationAdapter({ isEnabledFn: async () => false });
    await assert.rejects(
      () => disabledAdapter.fetchSolvedSubmissions('alice_lc'),
      (err) => err.errorCode === 'PROVIDER_UNAVAILABLE'
    );

    const rateLimitedAdapter = new LeetCodeVerificationAdapter({
      isEnabledFn: async () => true,
      httpFetch: async () => ({ ok: false, status: 429, text: '' }),
    });
    await assert.rejects(
      () => rateLimitedAdapter.fetchSolvedSubmissions('alice_lc'),
      (err) => err.errorCode === 'RATE_LIMITED'
    );

    const blockedAdapter = new LeetCodeVerificationAdapter({
      isEnabledFn: async () => true,
      httpFetch: async () => ({ ok: false, status: 403, text: '<html>Cloudflare</html>' }),
    });
    await assert.rejects(
      () => blockedAdapter.getPublicProfile('alice_lc'),
      (err) => err.errorCode === 'PROVIDER_UNAVAILABLE'
    );
  });

  it('GFG adapter normalizes solved records, supports historical periods, and rejects aggregate-only JSON', async () => {
    let callIdx = 0;
    const gfgAdapter = new GFGVerificationAdapter({
      isEnabledFn: async () => true,
      httpFetch: async () => {
        callIdx += 1;
        if (callIdx === 1) {
          return {
            ok: true,
            status: 200,
            text: JSON.stringify({
              results: [
                {
                  id: 101,
                  pname: 'Kadane Algorithm',
                  slug: 'kadanes-algorithm-1587115620',
                  status: 'Correct',
                  user_subtime: '2026-10-01T10:00:00Z',
                },
                {
                  id: 102,
                  pname: 'Wrong one',
                  slug: 'should-skip',
                  status: 'Wrong Answer',
                },
              ],
            }),
          };
        }
        return {
          ok: true,
          status: 200,
          text: JSON.stringify({
            results: [
              {
                id: 103,
                problem: 'Key Pair',
                problem_url: '/problems/key-pair5616/1',
                status: 'Correct',
                timestamp: '2026-09-12T10:00:00Z',
              },
            ],
          }),
        };
      },
    });

    const res = await gfgAdapter.fetchSolvedSubmissions('alice_gfg', {
      periods: [{ year: 2026, month: 10 }, { year: 2026, month: 9 }],
    });
    assert.equal(res.records.length, 2);
    assert.equal(res.records[0].problemSlug, 'kadanes-algorithm-1587115620');
    assert.equal(res.records[1].problemSlug, 'key-pair5616');

    // Naive GFG timestamps without offset parse cleanly as IST (+05:30)
    const istDate = parseGfgTimestamp('2026-12-25 09:30:00');
    assert.equal(istDate.toISOString(), '2026-12-25T04:00:00.000Z');

    const countOnlyAdapter = new GFGVerificationAdapter({
      isEnabledFn: async () => true,
      httpFetch: async () => ({
        ok: true,
        status: 200,
        text: JSON.stringify({ total_problems_solved: 250 }),
      }),
    });
    await assert.rejects(
      () => countOnlyAdapter.fetchSolvedSubmissions('alice_gfg'),
      (err) => err.errorCode === 'PROVIDER_UNAVAILABLE'
    );
  });
});
