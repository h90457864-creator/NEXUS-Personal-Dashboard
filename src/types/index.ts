export interface Profile {
  id: string;
  display_name: string;
  avatar_url: string | null;
  timezone: string;
  theme: string;
  created_at: string;
  updated_at: string;
}

export type TaskStatus = 'pending' | 'in_progress' | 'completed';
export type TaskPriority = 'low' | 'medium' | 'high';

export interface Task {
  id: string;
  user_id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  category: string;
  due_date: string | null;
  project_id: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: string;
  user_id: string;
  name: string;
  description: string;
  status: 'planning' | 'active' | 'on_hold' | 'completed';
  start_date: string | null;
  deadline: string | null;
  created_at: string;
  updated_at: string;
}

export interface Milestone {
  id: string;
  user_id: string;
  title: string;
  completed: boolean;
  due_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectMilestone extends Milestone {
  project_id: string;
}

export interface Note {
  id: string;
  user_id: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  pinned: boolean;
  archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface Goal {
  id: string;
  user_id: string;
  title: string;
  description: string;
  horizon: 'short' | 'long';
  status: 'not_started' | 'in_progress' | 'completed' | 'paused';
  progress: number;
  start_date: string | null;
  target_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface GoalMilestone extends Milestone {
  goal_id: string;
}

export type GoalStatus = Goal['status'];

export interface Habit {
  id: string;
  user_id: string;
  name: string;
  icon: string;
  color: string;
  frequency: 'daily' | 'weekly';
  created_at: string;
  updated_at: string;
}

export interface HabitLog {
  id: string;
  user_id: string;
  habit_id: string;
  log_date: string; // YYYY-MM-DD
  created_at: string;
  updated_at: string;
}

export interface Subject {
  id: string;
  user_id: string;
  name: string;
  color: string;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface StudyTopic {
  id: string;
  user_id: string;
  subject_id: string;
  title: string;
  completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface StudySession {
  id: string;
  user_id: string;
  subject_id: string | null;
  duration_minutes: number;
  session_date: string; // YYYY-MM-DD
  note: string;
  created_at: string;
  updated_at: string;
}

export type ExpenseType = 'income' | 'expense';

export interface Expense {
  id: string;
  user_id: string;
  type: ExpenseType;
  amount: number;
  category: string;
  description: string;
  transaction_date: string; // YYYY-MM-DD
  payment_method: 'cash' | 'card' | 'upi' | 'netbanking' | 'other';
  created_at: string;
  updated_at: string;
}

export interface Budget {
  id: string;
  user_id: string;
  month: string; // YYYY-MM-01
  amount_limit: number;
  created_at: string;
  updated_at: string;
}

export interface FocusSession {
  id: string;
  user_id: string;
  duration_minutes: number;
  completed_at: string;
  session_date: string;
  created_at: string;
  updated_at: string;
}

export interface AIConversation {
  id: string;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface AIMessage {
  id: string;
  user_id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
  updated_at: string;
}
