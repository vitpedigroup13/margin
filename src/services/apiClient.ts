import { StudyGroup, UserProfile, WorkspaceState } from '../types/margin';

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
  workspace: WorkspaceState;
  studyGroups: StudyGroup[];
  directoryGroups: StudyGroup[];
}

export interface GroupsResponse {
  studyGroups: StudyGroup[];
  directoryGroups: StudyGroup[];
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers ?? {});
  if (options.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    // Non-JSON response
  }

  if (!response.ok) {
    const errObj = data as { error?: string; message?: string } | null;
    throw new Error(
      errObj?.error || errObj?.message || `Request failed (${response.status}).`
    );
  }

  return data as T;
}

export const marginApi = {
  async register(payload: {
    name: string;
    email: string;
    password: string;
    institution?: string;
    semester?: string;
  }): Promise<AuthResponse> {
    const res = await apiRequest<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res;
  },

  async login(payload: { email: string; password: string }): Promise<AuthResponse> {
    const res = await apiRequest<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res;
  },

  async loginDemo(): Promise<AuthResponse> {
    const res = await apiRequest<AuthResponse>('/api/auth/demo', {
      method: 'POST',
    });
    setAuthToken(res.token);
    return res;
  },

  async logout(): Promise<void> {
    try {
      if (inMemoryToken) {
        await apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
      }
    } finally {
      setAuthToken(null);
    }
  },

  getWorkspace(): Promise<{
    workspace: WorkspaceState;
    studyGroups: StudyGroup[];
    directoryGroups: StudyGroup[];
  }> {
    return apiRequest('/api/workspace');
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
    return apiRequest('/api/groups');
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
    const headers = new Headers({ 'Content-Type': 'application/json' });
    if (inMemoryToken) {
      headers.set('Authorization', `Bearer ${inMemoryToken}`);
    }
    const response = await fetch('/api/groups/join', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = (await response.json()) as {
      ok?: boolean;
      message?: string;
      error?: string;
      group?: StudyGroup;
      studyGroups?: StudyGroup[];
      directoryGroups?: StudyGroup[];
    };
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
