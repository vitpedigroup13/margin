import {
  AcademicResource,
  EducationLevel,
  ResourceCategory,
  ResourceSortBy,
} from '../types/margin';

export const RESOURCE_CATEGORIES: ResourceCategory[] = [
  'YouTube video lectures',
  'YouTube playlists',
  'Educational platforms and courses',
  'PDF notes and study material',
  'Reference books and documentation',
  'Practice questions',
  'Question banks',
  'Previous examination papers',
  'Interactive simulations',
  'Quick revision material',
];

export interface GroundingSource {
  title: string;
  url: string;
}

export interface ResourceSearchParams {
  query?: string;
  category?: ResourceCategory | 'all';
  level?: EducationLevel;
  language?: string | 'all';
  sortBy?: ResourceSortBy;
}

export interface ResourceSearchResponse {
  items: AcademicResource[];
  total: number;
  sourceMode: 'internet';
  normalizedQuery: string;
  groundingSources: GroundingSource[];
}

const CUSTOM_API_BASE_URL =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_RESOURCE_API_URL
    ? String(import.meta.env.VITE_RESOURCE_API_URL).replace(/\/$/, '')
    : '';

export const resourceApi = {
  async searchResources(params: ResourceSearchParams): Promise<ResourceSearchResponse> {
    const trimmedQuery = (params.query ?? '').trim();
    if (!trimmedQuery) {
      return {
        items: [],
        total: 0,
        sourceMode: 'internet',
        normalizedQuery: '',
        groundingSources: [],
      };
    }

    let res: Response;
    if (CUSTOM_API_BASE_URL) {
      const searchParams = new URLSearchParams({ q: trimmedQuery });
      if (params.category && params.category !== 'all') {
        searchParams.set('category', params.category);
      }
      if (params.language && params.language !== 'all') {
        searchParams.set('language', params.language);
      }
      res = await fetch(
        `${CUSTOM_API_BASE_URL}/api/resources/search?${searchParams.toString()}`,
        { method: 'GET' }
      );
    } else {
      res = await fetch('/api/resources/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: trimmedQuery,
          category: params.category ?? 'all',
          level: params.level ?? 'all',
          language: params.language ?? 'all',
          sortBy: params.sortBy ?? 'popularity',
        }),
      });
    }

    if (!res.ok) {
      let message = `Search request failed (${res.status}).`;
      try {
        const errBody = (await res.json()) as { error?: string };
        if (errBody?.error) {
          message = errBody.error;
        }
      } catch {
        // Ignore JSON parse failure
      }
      throw new Error(message);
    }

    const data = (await res.json()) as {
      items?: AcademicResource[];
      total?: number;
      normalizedQuery?: string;
      normalized_query?: string;
      groundingSources?: GroundingSource[];
    };

    const items = Array.isArray(data.items) ? data.items : [];
    return {
      items,
      total: typeof data.total === 'number' ? data.total : items.length,
      sourceMode: 'internet',
      normalizedQuery:
        data.normalizedQuery ?? data.normalized_query ?? trimmedQuery.toLowerCase(),
      groundingSources: Array.isArray(data.groundingSources) ? data.groundingSources : [],
    };
  },

  getCategories(): ResourceCategory[] {
    return RESOURCE_CATEGORIES;
  },
};
