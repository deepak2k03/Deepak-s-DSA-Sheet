import { apiUrl } from '../config';
import { defaultTopics, type TopicDefinition } from '../data/topics';

export const fetchPublicTopics = async (timeoutMs = 5000): Promise<TopicDefinition[]> => {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const response = await fetch(apiUrl('/api/topics'), {
      signal: controller?.signal,
    });

    if (!response.ok) {
      throw new Error('Failed to load topics');
    }

    const data = await response.json();

    if (!Array.isArray(data) || data.length === 0) {
      return defaultTopics;
    }

    return data;
  } finally {
    if (timer) clearTimeout(timer);
  }
};
