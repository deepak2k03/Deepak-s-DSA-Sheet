import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveAvatarSource,
  hasCustomProfilePicture,
  getAvatarInitial,
  getDeterministicAvatarColor,
} from '../src/utils/avatar.ts';
import { validateImageHeaderBytes } from '../src/utils/imageCrop.ts';
import {
  AUTH_STATE_EVENT,
  setAuthSession,
  updateStoredUser,
  clearAuthSession,
} from '../src/utils/auth.ts';

describe('client profile picture validation, priority, and synchronization', () => {
  test('validates binary image signatures and rejects SVG, GIF, and animated WebP headers', () => {
    // Valid JPEG FF D8 FF ...
    const jpegHeader = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    assert.deepEqual(validateImageHeaderBytes(jpegHeader), { valid: true });

    // Valid PNG 89 50 4E 47 0D 0A 1A 0A ...
    const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    assert.deepEqual(validateImageHeaderBytes(pngHeader), { valid: true });

    // Valid static WebP (RIFF....WEBP VP8 )
    const staticWebp = new Uint8Array([
      82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80, 86, 80, 56, 32,
    ]);
    assert.deepEqual(validateImageHeaderBytes(staticWebp), { valid: true });

    // Reject animated WebP (VP8X with animation flag bit 0x02 at byte 20)
    const animWebp = new Uint8Array([
      82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80, 86, 80, 56, 88, 0, 0, 0, 0, 0x02,
    ]);
    const animRes = validateImageHeaderBytes(animWebp);
    assert.equal(animRes.valid, false);
    assert.equal(animRes.message, 'Animated images are not supported.');

    // Reject GIF
    const gifHeader = new TextEncoder().encode('GIF89a000000');
    const gifRes = validateImageHeaderBytes(gifHeader);
    assert.equal(gifRes.valid, false);
    assert.equal(gifRes.message, 'Animated images are not supported.');

    // Reject SVG
    const svgHeader = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    const svgRes = validateImageHeaderBytes(svgHeader);
    assert.equal(svgRes.valid, false);
    assert.equal(svgRes.message, 'Please select a JPG, PNG or WebP image.');
  });

  test('resolves avatar priority (custom upload > OAuth URL > initials fallback)', () => {
    const customUrl = 'https://cdn.careerquant.in/profile-pictures/u1/v1.webp';
    const googleUrl = 'https://lh3.googleusercontent.com/a/photo';

    assert.equal(
      resolveAvatarSource({
        username: 'alice',
        avatarUrl: googleUrl,
        profilePicture: { url: customUrl },
      }),
      customUrl
    );
    assert.equal(hasCustomProfilePicture({ profilePicture: { url: customUrl } }), true);

    // After removing custom picture, reverts cleanly to Google OAuth URL
    assert.equal(
      resolveAvatarSource({
        username: 'alice',
        avatarUrl: googleUrl,
        profilePicture: null,
      }),
      googleUrl
    );
    assert.equal(hasCustomProfilePicture({ avatarUrl: googleUrl, profilePicture: null }), false);

    // User without custom or OAuth image falls back cleanly to initials
    assert.equal(resolveAvatarSource({ username: 'alice', avatarUrl: null, profilePicture: null }), null);
    assert.equal(getAvatarInitial({ username: 'alice' }), 'A');
    assert.equal(getAvatarInitial({ username: '' }), 'U');

    // Deterministic fallback colors
    assert.equal(getDeterministicAvatarColor('alice'), getDeterministicAvatarColor('ALICE'));
  });

  test('dispatches auth sync event when profile picture is updated or removed in stored user', () => {
    const storage = new Map<string, string>();
    const dispatchedEvents: string[] = [];

    (globalThis as any).localStorage = {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => storage.set(k, v),
      removeItem: (k: string) => storage.delete(k),
    };
    (globalThis as any).window = {
      dispatchEvent: (evt: Event) => {
        dispatchedEvents.push(evt.type);
        return true;
      },
    };

    try {
      setAuthSession('jwt-token', {
        username: 'alice',
        email: 'alice@example.com',
        avatarUrl: 'https://lh3.googleusercontent.com/a/photo',
        profilePicture: null,
      });

      const updated = updateStoredUser((u) => ({
        ...u,
        profilePicture: { url: 'https://cdn.careerquant.in/profile-pictures/u1/v1.webp' },
      }));
      assert.equal(
        updated?.profilePicture?.url,
        'https://cdn.careerquant.in/profile-pictures/u1/v1.webp'
      );
      assert.ok(dispatchedEvents.filter((e) => e === AUTH_STATE_EVENT).length >= 2);

      const reverted = updateStoredUser((u) => ({
        ...u,
        profilePicture: null,
      }));
      assert.equal(reverted?.profilePicture, null);
      assert.equal(resolveAvatarSource(reverted), 'https://lh3.googleusercontent.com/a/photo');
    } finally {
      clearAuthSession();
    }
  });
});
