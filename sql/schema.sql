-- Supabase PostgreSQL schema for problem statement preference submissions

CREATE TABLE IF NOT EXISTS public.problem_preference_submissions (
  team_id TEXT PRIMARY KEY,
  submitted_by TEXT NOT NULL,
  first_preference TEXT NOT NULL,
  second_preference TEXT NOT NULL,
  third_preference TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT preferences_must_be_unique CHECK (
    first_preference <> second_preference
    AND first_preference <> third_preference
    AND second_preference <> third_preference
  )
);

-- Explicit index on team_id (already indexed by PRIMARY KEY, kept for clarity requirement).
-- This statement is safe if index already exists.
CREATE UNIQUE INDEX IF NOT EXISTS idx_problem_preference_team_id
  ON public.problem_preference_submissions(team_id);

-- Optional index to speed up reverse chronological reads.
CREATE INDEX IF NOT EXISTS idx_problem_preference_created_at
  ON public.problem_preference_submissions(created_at DESC);
