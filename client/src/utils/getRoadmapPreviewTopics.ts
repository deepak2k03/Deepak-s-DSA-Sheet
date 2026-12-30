import { getCanonicalTopicSlug } from './topics.ts';
import type { ResumeProgressResponse, TopicProgressMetric } from './progressApi.ts';

export interface RoadmapTopicSource {
  id?: string;
  slug: string;
  name: string;
  order?: number;
  problemCount?: number;
}

export type RoadmapPreviewNodeStatus = 'completed' | 'current' | 'upcoming';

export interface RoadmapPreviewNode {
  slug: string;
  name: string;
  status: RoadmapPreviewNodeStatus;
  solved: number;
  total: number;
  percentage: number;
  isRecommended: boolean;
  targetPath: string;
}

export interface RoadmapPreviewResult {
  nodes: RoadmapPreviewNode[];
  isAllCompleted: boolean;
  completedTopicCount: number;
  totalTopicCount: number;
  totalSolvedProblems: number;
  totalProblems: number;
}

const DEFAULT_FALLBACK_TOPICS: RoadmapTopicSource[] = [
  { slug: 'basics', name: 'Basics', order: 1, problemCount: 30 },
  { slug: 'arrays', name: 'Arrays', order: 2, problemCount: 40 },
  { slug: 'two-pointers', name: 'Two Pointers', order: 3, problemCount: 16 },
];

const lookupTopicProgress = (
  topic: RoadmapTopicSource,
  progressMap?: Record<string, TopicProgressMetric>
): TopicProgressMetric => {
  const fallbackTotal = Number(topic.problemCount) || 0;
  if (!progressMap) {
    return { solved: 0, total: fallbackTotal, percentage: 0 };
  }

  const canonical = getCanonicalTopicSlug(topic.slug);
  const entry =
    progressMap[topic.slug] ||
    (canonical ? progressMap[canonical] : undefined) ||
    progressMap[topic.name];

  if (!entry) {
    return { solved: 0, total: fallbackTotal, percentage: 0 };
  }

  const total = Number.isFinite(entry.total) && entry.total >= 0 ? entry.total : fallbackTotal;
  const solved = Math.max(0, Number(entry.solved) || 0);
  const percentage =
    total > 0 ? Math.min(100, Math.round((solved / total) * 100)) : 0;

  return { solved, total, percentage };
};

const isTopicCompleted = (metric: TopicProgressMetric): boolean =>
  metric.total > 0 && metric.solved >= metric.total;

/**
 * Selects a focused 3-topic progression window around an authenticated learner's
 * current or next recommended topic without ever fabricating completions.
 */
export const getRoadmapPreviewTopics = (
  topicsInput: RoadmapTopicSource[] = [],
  resumeData?: ResumeProgressResponse | null
): RoadmapPreviewResult => {
  const baseTopics =
    Array.isArray(topicsInput) && topicsInput.length > 0
      ? [...topicsInput]
      : [...DEFAULT_FALLBACK_TOPICS];

  const orderedTopics = baseTopics
    .map((topic, idx) => ({ topic, idx }))
    .sort((a, b) => (a.topic.order ?? a.idx) - (b.topic.order ?? b.idx))
    .map(({ topic }) => topic);

  const progressMap = resumeData?.topicProgress;

  const enriched = orderedTopics.map((topic) => {
    const metric = lookupTopicProgress(topic, progressMap);
    const completed = isTopicCompleted(metric);
    const targetPath =
      resumeData?.recommendedTopic &&
      (getCanonicalTopicSlug(resumeData.recommendedTopic.slug) === getCanonicalTopicSlug(topic.slug) ||
        resumeData.recommendedTopic.rawSlug === topic.slug)
        ? resumeData.recommendedTopic.targetPath || `/topic/${topic.slug}`
        : `/topic/${topic.slug}`;

    return {
      topic,
      metric,
      completed,
      targetPath,
    };
  });

  const completedTopicCount = enriched.filter((item) => item.completed).length;
  const totalTopicCount = enriched.length;
  const isAllCompleted =
    resumeData?.learningState === 'COMPLETED' ||
    (totalTopicCount > 0 && enriched.every((item) => item.metric.total > 0 && item.completed));

  let activeIndex = -1;

  if (resumeData?.recommendedTopic) {
    const recCanonical = getCanonicalTopicSlug(resumeData.recommendedTopic.slug);
    activeIndex = enriched.findIndex(
      ({ topic }) =>
        topic.slug === resumeData.recommendedTopic?.slug ||
        topic.slug === resumeData.recommendedTopic?.rawSlug ||
        (topic.id && topic.id === resumeData.recommendedTopic?.id) ||
        (recCanonical && getCanonicalTopicSlug(topic.slug) === recCanonical)
    );
  }

  if (activeIndex < 0) {
    activeIndex = enriched.findIndex((item) => !item.completed);
  }

  if (activeIndex < 0) {
    activeIndex = Math.max(0, enriched.length - 1);
  }

  let startIdx = 0;
  if (enriched.length > 3) {
    if (isAllCompleted) {
      startIdx = enriched.length - 3;
    } else if (activeIndex <= 0) {
      startIdx = 0;
    } else if (activeIndex >= enriched.length - 1) {
      startIdx = enriched.length - 3;
    } else {
      startIdx = activeIndex - 1;
    }
  }

  const windowSlice = enriched.slice(startIdx, startIdx + 3);

  const nodes: RoadmapPreviewNode[] = windowSlice.map((item, offset) => {
    const globalIndex = startIdx + offset;
    const isRecommended = globalIndex === activeIndex;
    let status: RoadmapPreviewNodeStatus = 'upcoming';

    if (item.completed) {
      status = 'completed';
    } else if (isRecommended) {
      status = 'current';
    }

    return {
      slug: item.topic.slug,
      name: item.topic.name,
      status,
      solved: item.metric.solved,
      total: item.metric.total,
      percentage: item.metric.percentage,
      isRecommended,
      targetPath: item.targetPath,
    };
  });

  const totalSolvedProblems =
    resumeData?.overallProgress?.solved ??
    enriched.reduce((sum, item) => sum + item.metric.solved, 0);
  const totalProblems =
    resumeData?.overallProgress?.total ??
    enriched.reduce((sum, item) => sum + item.metric.total, 0);

  return {
    nodes,
    isAllCompleted,
    completedTopicCount,
    totalTopicCount,
    totalSolvedProblems,
    totalProblems,
  };
};
