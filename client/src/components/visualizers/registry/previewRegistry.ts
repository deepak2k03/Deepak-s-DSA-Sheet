import type React from 'react';
import { BinarySearchPreview, type PreviewComponentProps } from '../previews/BinarySearchPreview';
import { LinearSearchPreview } from '../previews/LinearSearchPreview';
import { BubbleSortPreview } from '../previews/BubbleSortPreview';
import { MergeSortPreview } from '../previews/MergeSortPreview';
import { QuickSortPreview } from '../previews/QuickSortPreview';
import { GraphBFSPreview } from '../previews/GraphBFSPreview';
import { TreeBFSPreview } from '../previews/TreeBFSPreview';
import { SelectionSortPreview } from '../previews/SelectionSortPreview';
import { InsertionSortPreview } from '../previews/InsertionSortPreview';
import { resolvePreviewKey, type PreviewKey } from './previewKey';

export type PreviewComponent = React.FC<PreviewComponentProps>;

/**
 * Central extensible registry mapping stable visualizer keys to interactive SVG previews.
 */
export const previewRegistry: Record<PreviewKey, PreviewComponent> = {
  'binary-search': BinarySearchPreview,
  'linear-search': LinearSearchPreview,
  'bubble-sort': BubbleSortPreview,
  'merge-sort': MergeSortPreview,
  'quick-sort': QuickSortPreview,
  'bfs-graph': GraphBFSPreview,
  'bfs-tree': TreeBFSPreview,
  'selection-sort': SelectionSortPreview,
  'insertion-sort': InsertionSortPreview,
};

export const getPreviewComponent = (
  slug?: string,
  category?: string,
  name?: string,
  previewPreset?: string
): PreviewComponent | null => {
  const key = resolvePreviewKey(slug, category, name, previewPreset);
  return key ? previewRegistry[key] : null;
};
