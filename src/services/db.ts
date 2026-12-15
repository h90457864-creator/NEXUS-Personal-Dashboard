import { supabase } from '@/lib/supabase';
import type {
  Task, Project, ProjectMilestone, Note, Goal, GoalMilestone,
  Habit, HabitLog, Subject, StudyTopic, StudySession,
  Expense, Budget, FocusSession, AIConversation, AIMessage,
} from '@/types';

// Thin wrappers around supabase queries, kept out of components so pages
// only deal with typed data. Every call is user-scoped via RLS.

// ---------- tasks ----------
export const taskService = {
  list: async (): Promise<{ data: Task[] | null; error: string | null }> => {
    const { data, error } = await supabase.from('tasks').select('*').order('created_at', { ascending: false });
    return { data, error: error?.message ?? null };
  },
  create: async (input: Partial<Task>): Promise<{ data: Task | null; error: string | null }> => {
    const { data, error } = await supabase.from('tasks').insert(input).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
  update: async (id: string, updates: Partial<Task>): Promise<{ data: Task | null; error: string | null }> => {
    const { data, error } = await supabase.from('tasks').update(updates).eq('id', id).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
  delete: async (id: string): Promise<{ error: string | null }> => {
    const { error } = await supabase.from('tasks').delete().eq('id', id);
    return { error: error?.message ?? null };
  },
};

// ---------- projects ----------
export const projectService = {
  list: async () => {
    const { data, error } = await supabase.from('projects').select('*').order('created_at', { ascending: false });
    return { data, error: error?.message ?? null };
  },
  create: async (input: Partial<Project>) => {
    const { data, error } = await supabase.from('projects').insert(input).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
  update: async (id: string, updates: Partial<Project>) => {
    const { data, error } = await supabase.from('projects').update(updates).eq('id', id).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
  delete: async (id: string) => {
    const { error } = await supabase.from('projects').delete().eq('id', id);
    return { error: error?.message ?? null };
  },
  listMilestones: async (projectId: string) => {
    const { data, error } = await supabase
      .from('project_milestones').select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: true });
    return { data, error: error?.message ?? null };
  },
  createMilestone: async (input: Partial<ProjectMilestone>) => {
    const { data, error } = await supabase.from('project_milestones').insert(input).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
  updateMilestone: async (id: string, updates: Partial<ProjectMilestone>) => {
    const { data, error } = await supabase.from('project_milestones').update(updates).eq('id', id).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
  deleteMilestone: async (id: string) => {
    const { error } = await supabase.from('project_milestones').delete().eq('id', id);
    return { error: error?.message ?? null };
  },
};

// ---------- notes ----------
export const noteService = {
  list: async () => {
    const { data, error } = await supabase.from('notes').select('*').order('updated_at', { ascending: false });
    return { data, error: error?.message ?? null };
  },
  create: async (input: Partial<Note>) => {
    const { data, error } = await supabase.from('notes').insert(input).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
  update: async (id: string, updates: Partial<Note>) => {
    const { data, error } = await supabase.from('notes').update(updates).eq('id', id).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
  delete: async (id: string) => {
    const { error } = await supabase.from('notes').delete().eq('id', id);
    return { error: error?.message ?? null };
  },
};

// ---------- goals ----------
export const goalService = {
  list: async () => {
    const { data, error } = await supabase.from('goals').select('*').order('created_at', { ascending: false });
    return { data, error: error?.message ?? null };
  },
  create: async (input: Partial<Goal>) => {
    const { data, error } = await supabase.from('goals').insert(input).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
  update: async (id: string, updates: Partial<Goal>) => {
    const { data, error } = await supabase.from('goals').update(updates).eq('id', id).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
  delete: async (id: string) => {
    const { error } = await supabase.from('goals').delete().eq('id', id);
    return { error: error?.message ?? null };
  },
  listMilestones: async (goalId: string) => {
    const { data, error } = await supabase
      .from('goal_milestones').select('*')
      .eq('goal_id', goalId)
      .order('created_at', { ascending: true });
    return { data, error: error?.message ?? null };
  },
  createMilestone: async (input: Partial<GoalMilestone>) => {
    const { data, error } = await supabase.from('goal_milestones').insert(input).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
  updateMilestone: async (id: string, updates: Partial<GoalMilestone>) => {
    const { data, error } = await supabase.from('goal_milestones').update(updates).eq('id', id).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
  deleteMilestone: async (id: string) => {
    const { error } = await supabase.from('goal_milestones').delete().eq('id', id);
    return { error: error?.message ?? null };
  },
};

// ---------- habits ----------
export const habitService = {
  list: async () => {
    const { data, error } = await supabase.from('habits').select('*').order('created_at', { ascending: true });
    return { data, error: error?.message ?? null };
  },
  create: async (input: Partial<Habit>) => {
    const { data, error } = await supabase.from('habits').insert(input).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
  update: async (id: string, updates: Partial<Habit>) => {
    const { data, error } = await supabase.from('habits').update(updates).eq('id', id).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
  delete: async (id: string) => {
    const { error } = await supabase.from('habits').delete().eq('id', id);
    return { error: error?.message ?? null };
  },
  listLogs: async (sinceDate?: string) => {
    let query = supabase.from('habit_logs').select('*').order('log_date', { ascending: false });
    if (sinceDate) query = query.gte('log_date', sinceDate);
    const { data, error } = await query;
    return { data, error: error?.message ?? null };
  },
  toggleLog: async (habitId: string, logDate: string): Promise<{ completed: boolean; error: string | null }> => {
    const { data: existing, error: fetchErr } = await supabase
      .from('habit_logs').select('id')
      .eq('habit_id', habitId).eq('log_date', logDate)
      .maybeSingle();
    if (fetchErr) return { completed: false, error: fetchErr.message };
    if (existing) {
      const { error } = await supabase.from('habit_logs').delete().eq('id', existing.id);
      return { completed: false, error: error?.message ?? null };
    }
    const { error } = await supabase.from('habit_logs').insert({ habit_id: habitId, log_date: logDate });
    return { completed: true, error: error?.message ?? null };
  },
};

// ---------- study ----------
export const studyService = {
  listSubjects: async () => {
    const { data, error } = await supabase.from('subjects').select('*').order('created_at', { ascending: true });
    return { data, error: error?.message ?? null };
  },
  createSubject: async (input: Partial<Subject>) => {
    const { data, error } = await supabase.from('subjects').insert(input).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
  updateSubject: async (id: string, updates: Partial<Subject>) => {
    const { data, error } = await supabase.from('subjects').update(updates).eq('id', id).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
  deleteSubject: async (id: string) => {
    const { error } = await supabase.from('subjects').delete().eq('id', id);
    return { error: error?.message ?? null };
  },
  listTopics: async (subjectId?: string) => {
    let query = supabase.from('study_topics').select('*').order('created_at', { ascending: true });
    if (subjectId) query = query.eq('subject_id', subjectId);
    const { data, error } = await query;
    return { data, error: error?.message ?? null };
  },
  createTopic: async (input: Partial<StudyTopic>) => {
    const { data, error } = await supabase.from('study_topics').insert(input).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
  updateTopic: async (id: string, updates: Partial<StudyTopic>) => {
    const { data, error } = await supabase.from('study_topics').update(updates).eq('id', id).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
  deleteTopic: async (id: string) => {
    const { error } = await supabase.from('study_topics').delete().eq('id', id);
    return { error: error?.message ?? null };
  },
  listSessions: async (sinceDate?: string) => {
    let query = supabase.from('study_sessions').select('*').order('session_date', { ascending: false });
    if (sinceDate) query = query.gte('session_date', sinceDate);
    const { data, error } = await query;
    return { data, error: error?.message ?? null };
  },
  createSession: async (input: Partial<StudySession>) => {
    const { data, error } = await supabase.from('study_sessions').insert(input).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
  deleteSession: async (id: string) => {
    const { error } = await supabase.from('study_sessions').delete().eq('id', id);
    return { error: error?.message ?? null };
  },
};

// ---------- finance ----------
export const financeService = {
  listExpenses: async () => {
    const { data, error } = await supabase.from('expenses').select('*').order('transaction_date', { ascending: false });
    return { data, error: error?.message ?? null };
  },
  createExpense: async (input: Partial<Expense>) => {
    const { data, error } = await supabase.from('expenses').insert(input).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
  updateExpense: async (id: string, updates: Partial<Expense>) => {
    const { data, error } = await supabase.from('expenses').update(updates).eq('id', id).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
  deleteExpense: async (id: string) => {
    const { error } = await supabase.from('expenses').delete().eq('id', id);
    return { error: error?.message ?? null };
  },
  getBudget: async (month: string) => {
    const { data, error } = await supabase.from('budgets').select('*').eq('month', month).maybeSingle();
    return { data, error: error?.message ?? null };
  },
  upsertBudget: async (month: string, amount_limit: number): Promise<{ error: string | null }> => {
    const { data: existing, error: fetchErr } = await supabase
      .from('budgets').select('id').eq('month', month).maybeSingle();
    if (fetchErr) return { error: fetchErr.message };
    if (existing) {
      const { error } = await supabase.from('budgets').update({ amount_limit }).eq('id', existing.id);
      return { error: error?.message ?? null };
    }
    const { error } = await supabase.from('budgets').insert({ month, amount_limit });
    return { error: error?.message ?? null };
  },
};

// ---------- focus ----------
export const focusService = {
  listSessions: async (sinceDate?: string) => {
    let query = supabase.from('focus_sessions').select('*').order('completed_at', { ascending: false });
    if (sinceDate) query = query.gte('session_date', sinceDate);
    const { data, error } = await query;
    return { data, error: error?.message ?? null };
  },
  createSession: async (duration_minutes: number, session_date: string) => {
    const { data, error } = await supabase.from('focus_sessions').insert({ duration_minutes, session_date }).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
};

// ---------- ai ----------
export const aiService = {
  listConversations: async () => {
    const { data, error } = await supabase.from('ai_conversations').select('*').order('updated_at', { ascending: false });
    return { data, error: error?.message ?? null };
  },
  createConversation: async (title: string) => {
    const { data, error } = await supabase.from('ai_conversations').insert({ title }).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
  updateConversation: async (id: string, updates: Partial<AIConversation>) => {
    const { data, error } = await supabase.from('ai_conversations').update(updates).eq('id', id).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
  deleteConversation: async (id: string) => {
    const { error } = await supabase.from('ai_conversations').delete().eq('id', id);
    return { error: error?.message ?? null };
  },
  listMessages: async (conversationId: string) => {
    const { data, error } = await supabase
      .from('ai_messages').select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });
    return { data, error: error?.message ?? null };
  },
  createMessage: async (conversationId: string, role: 'user' | 'assistant', content: string) => {
    const { data, error } = await supabase
      .from('ai_messages').insert({ conversation_id: conversationId, role, content }).select().maybeSingle();
    return { data, error: error?.message ?? null };
  },
};
