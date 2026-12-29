import { apiUrl } from '../config';

export type LearningState =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'CONTINUE_NEXT_TOPIC'
  | 'COMPLETED'
  | 'EMPTY';

export interface OverallProgressSummary {
  solved: number;
  total: number;
  percentage: number;
}

export interface ResumeTopicEntry {
  id: string;
  slug: string;
  rawSlug: string;
  name: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  iconKey: string;
  order: number;
  solved: number;
  total: number;
  percentage: number;
  lastSolvedAt: string | null;
  lastSolvedProblemId: number | null;
  nextProblemId: number | null;
  isLastActive: boolean;
  targetPath: string;
}

export interface TopicProgressMetric {
  solved: number;
  total: number;
  percentage: number;
}

export interface ResumeProgressResponse {
  overallProgress: OverallProgressSummary;
  learningState: LearningState;
  ctaLabel: string;
  hasReliableActivity: boolean;
  recommendedTopic: ResumeTopicEntry | null;
  recentTopics: ResumeTopicEntry[];
  topicProgress: Record<string, TopicProgressMetric>;
}

export class ProgressFetchError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.status = status;
  }
}

export const fetchResumeProgress = async (
  token: string,
  signal?: AbortSignal
): Promise<ResumeProgressResponse> => {
  const response = await fetch(apiUrl('/api/progress/resume'), {
    method: 'GET',
    headers: {
      'x-auth-token': token,
      Authorization: `Bearer ${token}`,
    },
    signal,
  });

  if (!response.ok) {
    const errBody = await response.json().catch(() => null);
    throw new ProgressFetchError(
      errBody?.msg || 'Unable to load learning progress',
      response.status
    );
  }

  return await response.json();
};
