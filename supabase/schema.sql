-- MARGIN: Complete Supabase PostgreSQL Schema
-- Run this once in your Supabase project's SQL Editor (Dashboard -> SQL Editor -> New Query).

-- 1. Users table (authentication & academic profile)
CREATE TABLE IF NOT EXISTS public.margin_users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  institution TEXT NOT NULL DEFAULT 'University',
  program TEXT NOT NULL DEFAULT 'Undergraduate Studies',
  semester TEXT NOT NULL DEFAULT 'Semester 1',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_margin_users_email_lower
  ON public.margin_users (LOWER(email));

-- 2. Workspaces table (subjects, chapters, tasks, timetable, study sessions, exams, merits, preferences)
CREATE TABLE IF NOT EXISTS public.margin_workspaces (
  user_id TEXT PRIMARY KEY REFERENCES public.margin_users(id) ON DELETE CASCADE,
  state_json JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Study Groups table
CREATE TABLE IF NOT EXISTS public.margin_study_groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  invite_code TEXT UNIQUE NOT NULL,
  goal_type TEXT NOT NULL CHECK (goal_type IN ('daily', 'weekly')),
  goal_minutes INTEGER NOT NULL CHECK (goal_minutes >= 15 AND goal_minutes <= 5000),
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_margin_study_groups_invite_upper
  ON public.margin_study_groups (UPPER(invite_code));

-- 4. Study Group Memberships & Live Telemetry
CREATE TABLE IF NOT EXISTS public.margin_study_group_members (
  group_id TEXT NOT NULL REFERENCES public.margin_study_groups(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'member')),
  share_status BOOLEAN NOT NULL DEFAULT TRUE,
  share_duration BOOLEAN NOT NULL DEFAULT FALSE,
  current_status TEXT NOT NULL DEFAULT 'Offline',
  current_subject_label TEXT,
  today_studied_minutes INTEGER NOT NULL DEFAULT 0,
  weekly_studied_minutes INTEGER NOT NULL DEFAULT 0,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (group_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_margin_group_members_user
  ON public.margin_study_group_members (user_id);

-- 5. Study Group Activity Feed
CREATE TABLE IF NOT EXISTS public.margin_study_group_activity (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL REFERENCES public.margin_study_groups(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  member_name TEXT NOT NULL,
  summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_margin_group_activity_group_time
  ON public.margin_study_group_activity (group_id, created_at DESC);

-- Enable Row-Level Security on all tables so direct anon/public client access is denied by default.
-- The Node/Express backend uses SUPABASE_SERVICE_ROLE_KEY over TLS.
ALTER TABLE public.margin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.margin_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.margin_study_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.margin_study_group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.margin_study_group_activity ENABLE ROW LEVEL SECURITY;
