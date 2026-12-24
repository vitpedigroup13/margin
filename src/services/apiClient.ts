import { StudyGroup, UserProfile, WorkspaceState } from '../types/margin';

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export interface AuthResponse {
  user: UserProfile;
  workspace: WorkspaceState;
  studyGroups: StudyGroup[];
  directoryGroups: StudyGroup[];
}

export interface GroupsResponse {
  studyGroups: StudyGroup[];
  directoryGroups: StudyGroup[];
}

interface ApiRequestOptions extends RequestInit {
  skipUnauthorizedHandler?: boolean;
}

let unauthorizedHandler: (() => void) | null = null;
let inFlightMePromise: Promise<{ user: UserProfile }> | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { skipUnauthorizedHandler = false, ...fetchOptions } = options;
  const headers = new Headers(fetchOptions.headers ?? {});
  if (fetchOptions.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (!headers.has('X-Requested-With')) {
    headers.set('X-Requested-With', 'XMLHttpRequest');
  }

  const response = await fetch(path, {
    ...fetchOptions,
    credentials: 'include',
    headers,
  });

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    // Non-JSON response
  }

  if (!response.ok) {
    if (response.status === 401 && !skipUnauthorizedHandler && unauthorizedHandler) {
      unauthorizedHandler();
    }
    const errObj = data as { error?: string; message?: string } | null;
    throw new ApiError(
      errObj?.error || errObj?.message || `Request failed (${response.status}).`,
      response.status
    );
  }

  return data as T;
}

export const marginApi = {
  getMe(): Promise<{ user: UserProfile }> {
    if (!inFlightMePromise) {
      inFlightMePromise = apiRequest<{ user: UserProfile }>('/api/auth/me', {
        skipUnauthorizedHandler: true,
        cache: 'no-store',
      }).finally(() => {
        inFlightMePromise = null;
      });
    }
    return inFlightMePromise;
  },

  register(payload: {
    name: string;
    email: string;
    password: string;
    institution?: string;
    semester?: string;
  }): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/api/auth/register', {
      method: 'POST',
      skipUnauthorizedHandler: true,
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/api/auth/login', {
      method: 'POST',
      skipUnauthorizedHandler: true,
      body: JSON.stringify(payload),
    });
  },

  loginDemo(): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/api/auth/demo', {
      method: 'POST',
      skipUnauthorizedHandler: true,
    });
  },

  async logout(): Promise<void> {
    await apiRequest<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
      skipUnauthorizedHandler: true,
    });
  },

  getWorkspace(): Promise<{
    workspace: WorkspaceState;
    studyGroups: StudyGroup[];
    directoryGroups: StudyGroup[];
  }> {
    return apiRequest('/api/workspace', { cache: 'no-store' });
  },

  async saveWorkspace(workspace: WorkspaceState): Promise<WorkspaceState> {
    const res = await apiRequest<{ workspace: WorkspaceState }>('/api/workspace', {
      method: 'PUT',
      body: JSON.stringify({ workspace }),
    });
    return res.workspace;
  },

  async resetWorkspace(): Promise<WorkspaceState> {
    const res = await apiRequest<{ workspace: WorkspaceState }>('/api/workspace/reset', {
      method: 'POST',
    });
    return res.workspace;
  },

  getGroups(): Promise<GroupsResponse> {
    return apiRequest('/api/groups', { cache: 'no-store' });
  },

  createGroup(payload: {
    name: string;
    description: string;
    goalType: 'daily' | 'weekly';
    goalMinutes: number;
    shareStatus: boolean;
    shareDuration: boolean;
  }): Promise<{ group: StudyGroup } & GroupsResponse> {
    return apiRequest('/api/groups', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async joinGroup(payload: {
    inviteCode: string;
    shareStatus: boolean;
    shareDuration: boolean;
  }): Promise<{
    ok: boolean;
    message: string;
    group?: StudyGroup;
    studyGroups?: StudyGroup[];
    directoryGroups?: StudyGroup[];
  }> {
    const response = await fetch('/api/groups/join', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify(payload),
    });

    let data: {
      ok?: boolean;
      message?: string;
      error?: string;
      group?: StudyGroup;
      studyGroups?: StudyGroup[];
      directoryGroups?: StudyGroup[];
    } = {};

    try {
      data = (await response.json()) as typeof data;
    } catch {
      // Non-JSON response
    }

    if (response.status === 401) {
      if (unauthorizedHandler) {
        unauthorizedHandler();
      }
      throw new ApiError(
        data.error || data.message || 'Session expired or invalid. Please sign in again.',
        401
      );
    }

    return {
      ok: response.ok && Boolean(data.ok),
      message: data.message || data.error || 'Unable to join study group.',
      group: data.group,
      studyGroups: data.studyGroups,
      directoryGroups: data.directoryGroups,
    };
  },

  leaveGroup(groupId: string): Promise<{ ok: boolean } & GroupsResponse> {
    return apiRequest(`/api/groups/${encodeURIComponent(groupId)}/leave`, {
      method: 'POST',
    });
  },

  updateGroupPrivacy(
    groupId: string,
    patch: { shareStatus?: boolean; shareDuration?: boolean }
  ): Promise<{ group: StudyGroup } & GroupsResponse> {
    return apiRequest(`/api/groups/${encodeURIComponent(groupId)}/privacy`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  removeGroupMember(
    groupId: string,
    memberId: string
  ): Promise<{ ok: boolean; group: StudyGroup } & GroupsResponse> {
    return apiRequest(
      `/api/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(memberId)}`,
      { method: 'DELETE' }
    );
  },

  postGroupActivity(summary: string, groupId?: string): Promise<{ ok: boolean } & GroupsResponse> {
    return apiRequest('/api/groups/activity', {
      method: 'POST',
      body: JSON.stringify({ summary, groupId }),
    });
  },
};
