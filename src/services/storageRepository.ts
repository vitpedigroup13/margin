import { WorkspaceState } from '../types/margin';
import { createDemoWorkspace as createSeedWorkspace } from './workspaceDefaults';

const STORAGE_KEY = 'margin_workspace_v1';

/**
 * Storage Repository abstraction.
 * Currently backed by localStorage for offline-first prototype persistence.
 * Structured around normalized domain collections (profiles, subjects, chapters,
 * tasks, timetable_sessions, study_sessions, exams, study_groups, saved_resources)
 * so it can be swapped for a Supabase PostgreSQL repository cleanly.
 */
export interface MarginRepository {
  loadWorkspace(): WorkspaceState;
  saveWorkspace(state: WorkspaceState): void;
  resetWorkspace(): WorkspaceState;
}

class LocalStorageMarginRepository implements MarginRepository {
  loadWorkspace(): WorkspaceState {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = createSeedWorkspace();
        this.saveWorkspace(seed);
        return seed;
      }
      const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
      const fallback = createSeedWorkspace();
      return {
        ...fallback,
        ...parsed,
        profile: { ...fallback.profile, ...(parsed.profile ?? {}) },
        preferences: { ...fallback.preferences, ...(parsed.preferences ?? {}) },
        activeTimer: { ...fallback.activeTimer, ...(parsed.activeTimer ?? {}) },
        subjects: Array.isArray(parsed.subjects) ? parsed.subjects : fallback.subjects,
        chapters: Array.isArray(parsed.chapters) ? parsed.chapters : fallback.chapters,
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : fallback.tasks,
        timetableSessions: Array.isArray(parsed.timetableSessions)
          ? parsed.timetableSessions
          : fallback.timetableSessions,
        studySessions: Array.isArray(parsed.studySessions)
          ? parsed.studySessions
          : fallback.studySessions,
        exams: Array.isArray(parsed.exams) ? parsed.exams : fallback.exams,
        studyGroups: Array.isArray(parsed.studyGroups) ? parsed.studyGroups : fallback.studyGroups,
        joinableDirectoryGroups: Array.isArray(parsed.joinableDirectoryGroups)
          ? parsed.joinableDirectoryGroups
          : fallback.joinableDirectoryGroups,
        savedResources: Array.isArray(parsed.savedResources)
          ? parsed.savedResources
          : fallback.savedResources,
        recentResourceSearches: Array.isArray(parsed.recentResourceSearches)
          ? parsed.recentResourceSearches
          : fallback.recentResourceSearches,
        recentlyOpenedResourceIds: Array.isArray(parsed.recentlyOpenedResourceIds)
          ? parsed.recentlyOpenedResourceIds
          : fallback.recentlyOpenedResourceIds,
        recentlyOpenedResources: Array.isArray(parsed.recentlyOpenedResources)
          ? parsed.recentlyOpenedResources
          : fallback.recentlyOpenedResources,
        restPassDates: Array.isArray(parsed.restPassDates)
          ? parsed.restPassDates
          : fallback.restPassDates,
        stampUnlockedAt:
          parsed.stampUnlockedAt && typeof parsed.stampUnlockedAt === 'object'
            ? parsed.stampUnlockedAt
            : fallback.stampUnlockedAt,
      };
    } catch {
      const seed = createSeedWorkspace();
      this.saveWorkspace(seed);
      return seed;
    }
  }

  saveWorkspace(state: WorkspaceState): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota or private browsing guard
    }
  }

  resetWorkspace(): WorkspaceState {
    const fresh = createSeedWorkspace();
    this.saveWorkspace(fresh);
    return fresh;
  }
}

export const marginRepository: MarginRepository = new LocalStorageMarginRepository();
