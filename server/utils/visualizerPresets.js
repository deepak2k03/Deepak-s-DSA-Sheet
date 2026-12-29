const ALGORITHM_PREVIEW_PRESETS = Object.freeze([
  'binary-search',
  'linear-search',
  'bubble-sort',
  'merge-sort',
  'quick-sort',
  'bfs-graph',
  'bfs-tree',
  'selection-sort',
  'insertion-sort',
]);

const FALLBACK_PREVIEW_PRESETS = Object.freeze([
  'array',
  'stack',
  'queue',
  'linked-list',
  'tree',
  'graph',
  'sorting',
  'searching',
  'dp-grid',
]);

const ALLOWED_PREVIEW_PRESETS = Object.freeze([
  ...ALGORITHM_PREVIEW_PRESETS,
  ...FALLBACK_PREVIEW_PRESETS,
]);

const ALLOWED_PREVIEW_PRESET_SET = new Set(ALLOWED_PREVIEW_PRESETS);

/**
 * Normalizes and validates an optional Admin previewPreset value.
 * Empty string or `'auto'` clears any manual override so client auto-detection applies.
 */
function parsePreviewPreset(raw) {
  if (raw === undefined) {
    return { provided: false, valid: true, value: undefined };
  }
  const normalized = String(raw === null ? '' : raw).trim().toLowerCase();
  if (!normalized || normalized === 'auto') {
    return { provided: true, valid: true, value: '' };
  }
  if (!ALLOWED_PREVIEW_PRESET_SET.has(normalized)) {
    return { provided: true, valid: false, value: normalized };
  }
  return { provided: true, valid: true, value: normalized };
}

module.exports = {
  ALGORITHM_PREVIEW_PRESETS,
  FALLBACK_PREVIEW_PRESETS,
  ALLOWED_PREVIEW_PRESETS,
  parsePreviewPreset,
};
