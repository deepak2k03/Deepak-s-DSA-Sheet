import React from 'react';
import type { VisualizerAlgorithm } from '../../data/visualizers';
import { VisualizerCard } from './VisualizerCard';

interface VisualizerListProps {
  items: VisualizerAlgorithm[];
}

export const VisualizerList: React.FC<VisualizerListProps> = ({ items }) => {
  return (
    <div className="overflow-hidden rounded-[16px] border border-[var(--vis-border-default)] bg-[var(--vis-card-bg)] divide-y divide-[var(--vis-divider)]">
      {items.map((item) => (
        <VisualizerCard key={item.id || item.slug} visualizer={item} layout="list" />
      ))}
    </div>
  );
};
