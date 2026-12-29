import React from 'react';
import type { VisualizerAlgorithm } from '../../data/visualizers';
import { VisualizerCard } from './VisualizerCard';

interface VisualizerGridProps {
  items: VisualizerAlgorithm[];
}

export const VisualizerGrid: React.FC<VisualizerGridProps> = ({ items }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-[19px] auto-rows-fr">
      {items.map((item) => (
        <VisualizerCard key={item.id || item.slug} visualizer={item} layout="grid" />
      ))}
    </div>
  );
};
