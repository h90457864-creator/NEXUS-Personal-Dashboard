import { CheckCircle2, CalendarClock, Target, Repeat, Flame, type LucideIcon } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { taskService, goalService, habitService, focusService } from '@/services/db';
import { useAsync, todayISO, daysAgoISO } from '@/hooks/useAsync';
import type { Task, Goal, Habit, HabitLog, FocusSession } from '@/types';

interface StatCardProps {
  label: string;
  value: number | string;
  icon: LucideIcon;
  accent: 'primary' | 'secondary' | 'success' | 'warning';
  hint: string;
}

const accentClass: Record<StatCardProps['accent'], string> = {
  primary: 'bg-primary/15 text-primary',
  secondary: 'bg-secondary/15 text-secondary',
  success: 'bg-success/15 text-success',
  warning: 'bg-warning/15 text-warning',
};

function StatCard({ label, value, icon: Icon, accent, hint }: StatCardProps) {
  return (
    <Card className="border-border/60 bg-card transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5">
      <CardContent className="flex items-start justify-between p-5">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight">{value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
        </div>
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${accentClass[accent]}`}>
          <Icon className="h-5 w-5" />
        </div>
      </CardContent>
    </Card>
  );
}

export function StatCards() {
  const tasksQuery = useAsync<Task[]>(() => taskService.list(), []);
  const goalsQuery = useAsync<Goal[]>(() => goalService.list(), []);
  const habitsQuery = useAsync<Habit[]>(() => habitService.list(), []);
  const logsQuery = useAsync<HabitLog[]>(() => habitService.listLogs(daysAgoISO(7)), []);
  const focusQuery = useAsync<FocusSession[]>(() => focusService.listSessions(daysAgoISO(0)), []);

  const loading = tasksQuery.loading || goalsQuery.loading || habitsQuery.loading || focusQuery.loading;
  const today = todayISO();

  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-36 w-full rounded-xl" />)}
      </div>
    );
  }

  const tasks = tasksQuery.data ?? [];
  const dueToday = tasks.filter((t) => t.status !== 'completed' && t.due_date === today).length;
  const completedToday = tasks.filter((t) => t.completed_at?.slice(0, 10) === today).length;
  const activeGoals = (goalsQuery.data ?? []).filter((g) => g.status !== 'completed' && g.status !== 'paused').length;

  const habits = habitsQuery.data ?? [];
  const logs = logsQuery.data ?? [];
  const habitsDoneToday = habits.filter((h) => logs.some((l) => l.habit_id === h.id && l.log_date === today)).length;
  const habitPct = habits.length ? Math.round((habitsDoneToday / habits.length) * 100) : 0;

  const focusMinutes = (focusQuery.data ?? []).reduce((a, s) => a + s.duration_minutes, 0);

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <StatCard label="Due Today" value={dueToday} icon={CalendarClock} accent="primary" hint={`${completedToday} completed today`} />
      <StatCard label="Completed Today" value={completedToday} icon={CheckCircle2} accent="success" hint="Across all your tasks" />
      <StatCard label="Active Goals" value={activeGoals} icon={Target} accent="warning" hint="In progress or queued" />
      <StatCard label="Habit Completion" value={habits.length ? `${habitsDoneToday}/${habits.length}` : '—'} icon={Flame} accent="secondary" hint={focusMinutes > 0 ? `${focusMinutes} focus min today` : 'No focus time yet today'} />
    </div>
  );
}
