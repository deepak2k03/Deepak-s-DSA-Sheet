import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  copyTextToClipboard,
  findCreatorAvatarProfile,
  SUPPORT_CREATOR_NAME,
  SUPPORT_CREATOR_ROLE,
  SUPPORT_IMPACT_ITEMS,
  SUPPORT_QR_ASSET_PATH,
  SUPPORT_UPI_ID,
} from '../src/utils/supportConfig.ts';

describe('Support Creator Configuration & Helpers', () => {
  test('preserves original static QR code asset, UPI ID, and creator identity', () => {
    assert.equal(SUPPORT_QR_ASSET_PATH, '/assets/deepak-singh-upi-qr.jpeg');
    assert.equal(SUPPORT_UPI_ID, '9569467784@slc');
    assert.equal(SUPPORT_CREATOR_NAME, 'Deepak Singh');
    assert.equal(SUPPORT_CREATOR_ROLE, 'Builder of CareerQuant');
  });

  test('defines exact three support impact highlights in required order', () => {
    assert.deepEqual(
      SUPPORT_IMPACT_ITEMS.map((item) => [item.icon, item.title]),
      [
        ['server', 'Cover hosting costs'],
        ['code', 'Write more solutions'],
        ['visualizer', 'Build interactive visualizers'],
      ]
    );
  });

  test('resolves matching creator profile case-insensitively without returning unrelated users', () => {
    const matched = findCreatorAvatarProfile([
      { username: 'someone_else', avatarUrl: 'https://example.com/a.png' },
      { username: 'Deepak_2k03', profilePicture: { url: 'https://cdn.careerquant.in/p.webp' } },
    ]);
    assert.ok(matched);
    assert.equal(matched?.username, 'Deepak_2k03');

    const fallbackHandle = findCreatorAvatarProfile([
      { username: 'deepak2k03', avatarUrl: 'https://example.com/b.png' },
    ]);
    assert.ok(fallbackHandle);
    assert.equal(fallbackHandle?.username, 'deepak2k03');

    assert.equal(findCreatorAvatarProfile([{ username: 'random_user' }]), null);
  });

  test('copyTextToClipboard handles empty strings and missing clipboard globals safely', async () => {
    assert.equal(await copyTextToClipboard(''), false);
    assert.equal(await copyTextToClipboard(SUPPORT_UPI_ID), false);
  });
});
