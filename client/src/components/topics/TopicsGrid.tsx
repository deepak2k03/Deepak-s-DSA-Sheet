import React from 'react';
import type { TopicDefinition } from '../../data/topics';
import { TopicCard } from './TopicCard';

interface TopicsGridProps {
  topics: TopicDefinition[];
  getProgress: (topic: TopicDefinition) => { solved: number; total: number };
}

export const TopicsGrid: React.FC<TopicsGridProps> = ({ topics, getProgress }) => (
  <div className="topics-grid">
    {topics.map((topic) => {
      const { solved, total } = getProgress(topic);
      return (
        <TopicCard
          key={topic.id || topic.slug}
          topic={topic}
          solvedCount={solved}
          totalCount={total}
        />
      );
    })}
  </div>
);
