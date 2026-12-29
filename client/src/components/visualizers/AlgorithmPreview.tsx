import React, { useMemo } from 'react';
import type { VisualizerAlgorithm } from '../../data/visualizers';
import { PreviewBackground } from './primitives/PreviewBackground';
import { DefaultPreview } from './previews/DefaultPreview';
import { getPreviewComponent } from './registry/previewRegistry';

interface AlgorithmPreviewProps {
  visualizer: VisualizerAlgorithm;
  isActive: boolean;
  reducedMotion: boolean;
  inView?: boolean;
  variant?: 'card' | 'compact';
}

/**
 * Renders either the dedicated animated SVG algorithm preview from the registry
 * or a matching theme-aware category/pillar fallback diagram on a subtle dotted grid.
 */
export const AlgorithmPreview: React.FC<AlgorithmPreviewProps> = React.memo(
  ({ visualizer, isActive, reducedMotion, inView = true, variant = 'card' }) => {
    const CustomPreview = useMemo(
      () =>
        getPreviewComponent(
          visualizer.slug,
          visualizer.category,
          visualizer.name,
          visualizer.previewPreset
        ),
      [visualizer.slug, visualizer.category, visualizer.name, visualizer.previewPreset]
    );

    return (
      <PreviewBackground variant={variant}>
        {CustomPreview ? (
          <CustomPreview
            isActive={isActive}
            reducedMotion={reducedMotion}
            inView={inView}
          />
        ) : (
          <DefaultPreview
            visualizer={visualizer}
            isActive={isActive}
            reducedMotion={reducedMotion}
            inView={inView}
          />
        )}
      </PreviewBackground>
    );
  }
);

AlgorithmPreview.displayName = 'AlgorithmPreview';
