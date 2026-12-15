import {
  LayoutDashboard,
  Sparkles,
  CheckSquare,
  GraduationCap,
  Target,
  Repeat,
  StickyNote,
  FolderKanban,
  Wallet,
  BarChart3,
  Timer,
  Settings,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  description: string;
  comingSoon?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Overview', to: '/', icon: LayoutDashboard, description: 'Your command center' },
  { label: 'AI Assistant', to: '/ai', icon: Sparkles, description: 'Your intelligent copilot' },
  { label: 'My Tasks', to: '/tasks', icon: CheckSquare, description: 'Capture and complete' },
  { label: 'Focus', to: '/focus', icon: Timer, description: 'Deep work timer' },
  { label: 'Study Hub', to: '/study', icon: GraduationCap, description: 'Learn and retain' },
  { label: 'Goals', to: '/goals', icon: Target, description: 'Set and achieve' },
  { label: 'Habits', to: '/habits', icon: Repeat, description: 'Build routines' },
  { label: 'Notes', to: '/notes', icon: StickyNote, description: 'Second brain' },
  { label: 'Projects', to: '/projects', icon: FolderKanban, description: 'Organize work' },
  { label: 'Finance', to: '/finance', icon: Wallet, description: 'Track money' },
  { label: 'Analytics', to: '/analytics', icon: BarChart3, description: 'Insights over time' },
  { label: 'Settings', to: '/settings', icon: Settings, description: 'Tune your system' },
];

export const PAGE_META: Record<string, { title: string; subtitle: string }> = Object.fromEntries(
  NAV_ITEMS.map((item) => [item.to, { title: item.label, subtitle: item.description }])
);
