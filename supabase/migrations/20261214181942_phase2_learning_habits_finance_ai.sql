/*
# Learning, habits, finance, focus, AI tables (Phase 2 part 2)

1. Purpose
Adds the remaining NEXUS Phase 2 tables: study hub (subjects/topics/sessions), habit tracker (habits/logs), personal finance (expenses/budgets), focus sessions, and AI conversations/messages.

2. New Tables
- `subjects`: id, user_id, name, color, description, timestamps. Unique (user_id, name) — no duplicate subjects per user.
- `study_topics`: id, user_id, subject_id (FK subjects cascade), title, completed, created/updated.
- `study_sessions`: id, user_id, subject_id (FK subjects, set null), duration_minutes (positive int), session_date, note, timestamps.
- `habits`: id, user_id, name, icon, color, frequency (daily|weekly), created_at/updated_at. Unique (user_id, name).
- `habit_logs`: id, user_id, habit_id (FK habits cascade), log_date, timestamps. UNIQUE (habit_id, log_date) — prevents duplicate completion for the same day.
- `expenses`: id, user_id, type (income|expense), amount numeric(12,2) positive, category, description, transaction_date, payment_method, timestamps.
- `budgets`: id, user_id, month (first day of month), amount_limit numeric(12,2) positive, timestamps. Unique (user_id, month).
- `focus_sessions`: id, user_id, duration_minutes positive, completed_at, session_date, timestamps.
- `ai_conversations`: id, user_id, title, created/updated.
- `ai_messages`: id, user_id, conversation_id (FK ai_conversations cascade), role (user|assistant), content, timestamps.

3. Security
- RLS enabled on all ten tables; user_id NOT NULL DEFAULT auth.uid().
- Grants CRUD to `authenticated` only.
- Four owner-scoped policies per table via auth.uid() = user_id.
- ai_messages additionally restricts insert payload: role must be 'user' (the assistant role is only ever written server-side is not required here since AI runs through edge function using user's own session; both roles allowed but ownership enforced).

4. Notes
- The unique constraint on habit_logs (habit_id, log_date) is what guarantees no duplicate daily completion, enforced by the database itself.
- Budgets use a `month` date (first day of month) so a user has at most one budget row per month.
*/

-- ============ subjects ============
CREATE TABLE IF NOT EXISTS public.subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  color text NOT NULL DEFAULT 'violet',
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, name)
);

-- ============ study_topics ============
CREATE TABLE IF NOT EXISTS public.study_topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  title text NOT NULL,
  completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============ study_sessions ============
CREATE TABLE IF NOT EXISTS public.study_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id uuid REFERENCES public.subjects(id) ON DELETE SET NULL,
  duration_minutes integer NOT NULL CHECK (duration_minutes > 0),
  session_date date NOT NULL DEFAULT (now() AT TIME ZONE 'UTC'),
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============ habits ============
CREATE TABLE IF NOT EXISTS public.habits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  icon text NOT NULL DEFAULT 'check',
  color text NOT NULL DEFAULT 'violet',
  frequency text NOT NULL DEFAULT 'daily' CHECK (frequency IN ('daily','weekly')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, name)
);

-- ============ habit_logs ============
CREATE TABLE IF NOT EXISTS public.habit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  habit_id uuid NOT NULL REFERENCES public.habits(id) ON DELETE CASCADE,
  log_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (habit_id, log_date)
);

-- ============ expenses ============
CREATE TABLE IF NOT EXISTS public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('income','expense')),
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  category text NOT NULL DEFAULT 'Other',
  description text NOT NULL DEFAULT '',
  transaction_date date NOT NULL DEFAULT (now() AT TIME ZONE 'UTC'),
  payment_method text NOT NULL DEFAULT 'upi' CHECK (payment_method IN ('cash','card','upi','netbanking','other')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============ budgets ============
CREATE TABLE IF NOT EXISTS public.budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  month date NOT NULL,
  amount_limit numeric(12,2) NOT NULL CHECK (amount_limit > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, month)
);

-- ============ focus_sessions ============
CREATE TABLE IF NOT EXISTS public.focus_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  duration_minutes integer NOT NULL CHECK (duration_minutes > 0),
  completed_at timestamptz NOT NULL DEFAULT now(),
  session_date date NOT NULL DEFAULT (now() AT TIME ZONE 'UTC'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============ ai_conversations ============
CREATE TABLE IF NOT EXISTS public.ai_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT 'New conversation',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============ ai_messages ============
CREATE TABLE IF NOT EXISTS public.ai_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user','assistant')),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============ triggers ============
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['subjects','study_topics','study_sessions','habits','habit_logs','expenses','budgets','focus_sessions','ai_conversations','ai_messages']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I_updated_at ON public.%I', t, t);
    EXECUTE format('CREATE TRIGGER %I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_timestamp()', t, t);
  END LOOP;
END $$;

-- ============ RLS ============
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.habits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.habit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.focus_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.subjects, public.study_topics, public.study_sessions,
  public.habits, public.habit_logs, public.expenses, public.budgets,
  public.focus_sessions, public.ai_conversations, public.ai_messages
TO authenticated;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['subjects','study_topics','study_sessions','habits','habit_logs','expenses','budgets','focus_sessions','ai_conversations','ai_messages']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "select own %1$s" ON public.%1$I', t);
    EXECUTE format('CREATE POLICY "select own %1$s" ON public.%1$I FOR SELECT TO authenticated USING (auth.uid() = user_id)', t);
    EXECUTE format('DROP POLICY IF EXISTS "insert own %1$s" ON public.%1$I', t);
    EXECUTE format('CREATE POLICY "insert own %1$s" ON public.%1$I FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id)', t);
    EXECUTE format('DROP POLICY IF EXISTS "update own %1$s" ON public.%1$I', t);
    EXECUTE format('CREATE POLICY "update own %1$s" ON public.%1$I FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)', t);
    EXECUTE format('DROP POLICY IF EXISTS "delete own %1$s" ON public.%1$I', t);
    EXECUTE format('CREATE POLICY "delete own %1$s" ON public.%1$I FOR DELETE TO authenticated USING (auth.uid() = user_id)', t);
  END LOOP;
END $$;

-- ============ Indexes ============
CREATE INDEX IF NOT EXISTS idx_subjects_user ON public.subjects(user_id);
CREATE INDEX IF NOT EXISTS idx_study_topics_user ON public.study_topics(user_id);
CREATE INDEX IF NOT EXISTS idx_study_topics_subject ON public.study_topics(subject_id);
CREATE INDEX IF NOT EXISTS idx_study_sessions_user_date ON public.study_sessions(user_id, session_date);
CREATE INDEX IF NOT EXISTS idx_habits_user ON public.habits(user_id);
CREATE INDEX IF NOT EXISTS idx_habit_logs_habit_date ON public.habit_logs(habit_id, log_date);
CREATE INDEX IF NOT EXISTS idx_habit_logs_user_date ON public.habit_logs(user_id, log_date);
CREATE INDEX IF NOT EXISTS idx_expenses_user_date ON public.expenses(user_id, transaction_date);
CREATE INDEX IF NOT EXISTS idx_budgets_user_month ON public.budgets(user_id, month);
CREATE INDEX IF NOT EXISTS idx_focus_sessions_user_date ON public.focus_sessions(user_id, session_date);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_user ON public.ai_conversations(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_messages_conversation ON public.ai_messages(conversation_id);
