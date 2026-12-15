import { Link } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip as ChartTooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { Sparkles, GraduationCap, Repeat, FolderKanban } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { taskService, goalService, habitService, focusService, projectService } from '@/services/db';
import { useAsync, todayISO, daysAgoISO } from '@/hooks/useAsync';
import type { Task, Goal, Habit, HabitLog, FocusSession, Project } from '@/types';

export function ProductivityOverview() {
  const tasksQuery = useAsync<Task[]>(() => taskService.list(), []);
  const goalsQuery = useAsync<Goal[]>(() => goalService.list(), []);
  const habitsQuery = useAsync<Habit[]>(() => habitService.list(), []);
  const logsQuery = useAsync<HabitLog[]>(() => habitService.listLogs(daysAgoISO(6)), []);
  const focusQuery = useAsync<FocusSession[]>(() => focusService.listSessions(daysAgoISO(6)), []);
  const projectsQuery = useAsync<Project[]>(() => projectService.list(), []);

  const loading =
    tasksQuery.loading || goalsQuery.loading || habitsQuery.loading ||
    focusQuery.loading || projectsQuery.loading;

  const tasks = tasksQuery.data ?? [];
  const goals = goalsQuery.data ?? [];
  const habits = habitsQuery.data ?? [];
  const logs = logsQuery.data ?? [];
  const focusSessions = focusQuery.data ?? [];
  const projects = projectsQuery.data ?? [];

  const chartData = [...Array(7)].map((_, i) => {
    const d = daysAgoISO(6 - i);
    return {
      day: new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short' }),
      tasks: tasks.filter((t) => t.completed_at?.slice(0, 10) === d).length,
      focus: focusSessions.filter((s) => s.session_date === d).reduce((a, s) => a + s.duration_minutes, 0),
    };
  });

  const weekFocus = focusSessions.reduce((a, s) => a + s.duration_minutes, 0);
  const weekTasks = tasks.filter((t) => (t.completed_at ?? '').slice(0, 10) >= daysAgoISO(6)).length;
  const weekLogs = logs.length;
  const activeProjects = projects.filter((p) => p.status === 'active').length;
  const activeGoals = goals.filter((g) => g.status === 'in_progress' || g.status === 'not_started').length;
  const hasAnyData = tasks.length + goals.length + habits.length + projects.length > 0;

  if (loading) {
    return <Skeleton className="h-64 w-full rounded-xl" />;
  }

  return (
    <Card className="border-border/60 bg-card">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <h3 className="text-sm font-semibold">Weekly Productivity</h3>
          </div>
          <Link to="/analytics" className="text-xs text-primary hover:underline">Full analytics</Link>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Link to="/tasks" className="rounded-xl border border-border/60 p-3 transition-colors hover:border-primary/30">
            <p className="text-xs text-muted-foreground">Tasks done (7d)</p>
            <p className="text-xl font-bold">{weekTasks}</p>
          </Link>
          <Link to="/focus" className="rounded-xl border border-border/60 p-3 transition-colors hover:border-primary/30">
            <p className="text-xs text-muted-foreground">Focus time (7d)</p>
            <p className="text-xl font-bold">{Math.floor(weekFocus / 60)}h {weekFocus % 60}m</p>
          </Link>
          <Link to="/habits" className="rounded-xl border border-border/60 p-3 transition-colors hover:border-primary/30">
            <p className="text-xs text-muted-foreground">Habit check-ins (7d)</p>
            <p className="text-xl font-bold">{weekLogs}</p>
          </Link>
          <Link to="/goals" className="rounded-xl border border-border/60 p-3 transition-colors hover:border-primary/30">
            <p className="text-xs text-muted-foreground">Active goals</p>
            <p className="text-xl font-bold">{activeGoals}</p>
          </Link>
        </div>

        <div className="mt-4">
          {hasAnyData ? (
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="day" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} width={24} />
                <ChartTooltip
                  contentStyle={{ backgroundColor: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }}
                  formatter={(value, name) => [name === 'focus' ? `${value} min` : value, name === 'focus' ? 'Focus' : 'Tasks done']}
                />
                <Bar dataKey="tasks" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-32 flex-col items-center justify-center rounded-xl border border-dashed border-border px-6 text-center">
              <div className="flex items-center gap-4 text-muted-foreground">
                <GraduationCap className="h-5 w-5" />
                <Repeat className="h-5 w-5" />
                <FolderKanban className="h-5 w-5" />
              </div>
              <p className="mt-3 max-w-sm text-xs text-muted-foreground">
                Your week at a glance appears once you start using tasks, goals, habits or projects. Everything you add is charted here automatically.
              </p>
            </div>
          )}
        </div>

        <p className="mt-3 text-center text-[11px] text-muted-foreground">
          {activeProjects} active {activeProjects === 1 ? 'project' : 'projects'} — manage them from the <Link to="/projects" className="text-primary hover:underline">Projects</Link> page
        </p>
      </CardContent>
    </Card>
  );
}
