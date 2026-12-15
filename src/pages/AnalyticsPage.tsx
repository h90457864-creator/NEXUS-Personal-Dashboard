import { useMemo, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip as ChartTooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, Legend, LineChart, Line, AreaChart, Area,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SquareCheck as CheckSquare, BookOpen, Target, FolderKanban, Repeat, Wallet, TrendingUp, CircleAlert as AlertCircle } from 'lucide-react';
import { taskService, studyService, goalService, habitService, projectService, financeService, focusService } from '@/services/db';
import { useAsync, todayISO, daysAgoISO } from '@/hooks/useAsync';
import { inrSmall } from '@/lib/format';

type Range = 'week' | 'month';

export function AnalyticsPage() {
  const [range, setRange] = useState<Range>('week');
  const tasksQ = useAsync(() => taskService.list(), []);
  const goalsQ = useAsync(() => goalService.list(), []);
  const habitsQ = useAsync(() => habitService.list(), []);
  const logsQ = useAsync(() => habitService.listLogs(daysAgoISO(30)), []);
  const subjectsQ = useAsync(() => studyService.listSubjects(), []);
  const topicsQ = useAsync(() => studyService.listTopics(), []);
  const studySessionsQ = useAsync(() => studyService.listSessions(daysAgoISO(30)), []);
  const focusQ = useAsync(() => focusService.listSessions(daysAgoISO(30)), []);
  const projectsQ = useAsync(() => projectService.list(), []);
  const expensesQ = useAsync(() => financeService.listExpenses(), []);

  const loading = tasksQ.loading || goalsQ.loading || habitsQ.loading;

  const analytics = useMemo(() => {
    const today = todayISO();
    const rangeDays = range === 'week' ? 7 : 30;
    const since = daysAgoISO(rangeDays - 1);

    // PRODUCTIVITY
    const tasks = tasksQ.data ?? [];
    const completed = tasks.filter((t) => t.status === 'completed').length;
    const overdue = tasks.filter((t) => t.status !== 'completed' && t.due_date && t.due_date < today).length;
    const completion = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
    const taskTrend = [...Array(rangeDays)].map((_, i) => {
      const d = daysAgoISO(rangeDays - 1 - i);
      return {
        day: new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        completed: tasks.filter((t) => t.completed_at?.slice(0, 10) === d).length,
      };
    });

    // STUDY
    const studySessions = (studySessionsQ.data ?? []).filter((s) => s.session_date >= since);
    const studyMinutes = studySessions.reduce((a, s) => a + s.duration_minutes, 0);
    const topics = topicsQ.data ?? [];
    const subjects = subjectsQ.data ?? [];
    const subjectProgress = subjects.map((s) => {
      const st = topics.filter((t) => t.subject_id === s.id);
      const done = st.filter((t) => t.completed).length;
      return { name: s.name, progress: st.length ? Math.round((done / st.length) * 100) : 0 };
    });

    // HABITS
    const habits = habitsQ.data ?? [];
    const logs = (logsQ.data ?? []).filter((l) => l.log_date >= since);
    const dailyCompletion = [...Array(rangeDays)].map((_, i) => {
      const d = daysAgoISO(rangeDays - 1 - i);
      const done = new Set(logs.filter((l) => l.log_date === d).map((l) => l.habit_id)).size;
      return {
        day: new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        completed: habits.length ? Math.round((done / habits.length) * 100) : 0,
      };
    });

    // FOCUS
    const focusSessions = (focusQ.data ?? []).filter((s) => s.session_date >= since);
    const focusMinutes = focusSessions.reduce((a, s) => a + s.duration_minutes, 0);

    // GOALS
    const goals = goalsQ.data ?? [];
    const activeGoals = goals.filter((g) => g.status === 'in_progress' || g.status === 'not_started').length;
    const completedGoals = goals.filter((g) => g.status === 'completed').length;
    const avgGoalProgress = goals.length ? Math.round(goals.reduce((a, g) => a + g.progress, 0) / goals.length) : 0;

    // PROJECTS
    const projects = projectsQ.data ?? [];
    const activeProjects = projects.filter((p) => p.status === 'active').length;
    const completedProjects = projects.filter((p) => p.status === 'completed').length;

    // FINANCE
    const expenses = (expensesQ.data ?? []).filter((e) => e.transaction_date >= since);
    const income = expenses.filter((e) => e.type === 'income').reduce((a, e) => a + Number(e.amount), 0);
    const spent = expenses.filter((e) => e.type === 'expense').reduce((a, e) => a + Number(e.amount), 0);
    const spendingTrend = [...Array(rangeDays)].map((_, i) => {
      const d = daysAgoISO(rangeDays - 1 - i);
      return {
        day: new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        amount: expenses.filter((e) => e.type === 'expense' && e.transaction_date === d).reduce((a, e) => a + Number(e.amount), 0),
      };
    });

    return {
      tasks: { total: tasks.length, completed, overdue, completion, trend: taskTrend },
      study: { minutes: studyMinutes, subjectProgress },
      habits: { dailyCompletion, logged: logs.length },
      focus: { minutes: focusMinutes, sessions: focusSessions.length },
      goals: { active: activeGoals, completed: completedGoals, avg: avgGoalProgress, total: goals.length },
      projects: { active: activeProjects, completed: completedProjects, total: projects.length },
      finance: { income, spent, trend: spendingTrend },
    };
  }, [tasksQ.data, goalsQ.data, habitsQ.data, logsQ.data, subjectsQ.data, topicsQ.data, studySessionsQ.data, focusQ.data, projectsQ.data, expensesQ.data, range]);

  const hasAnyData =
    (tasksQ.data?.length ?? 0) + (goalsQ.data?.length ?? 0) + (habitsQ.data?.length ?? 0) +
    (subjectsQ.data?.length ?? 0) + (projectsQ.data?.length ?? 0) + (expensesQ.data?.length ?? 0) > 0;

  if (loading) {
    return <div className="grid gap-4 sm:grid-cols-2">{[...Array(6)].map((_, i) => <Skeleton key={i} className="h-64 w-full rounded-xl" />)}</div>;
  }

  if (!hasAnyData) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center px-6 py-16 text-center">
          <TrendingUp className="h-8 w-8 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium">Nothing to analyze yet</p>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            Analytics fill in automatically as you use tasks, study sessions, habits, goals, projects and finance.
            Start by adding a few tasks or logging a study session.
          </p>
        </CardContent>
      </Card>
    );
  }

  const chartHeight = 200;
  const tooltipStyle = { backgroundColor: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 };
  const axisStyle = { stroke: 'hsl(var(--muted-foreground))', fontSize: 11, tickLine: false, axisLine: false } as const;

  return (
    <div className="space-y-6">
      <Tabs value={range} onValueChange={(v) => setRange(v as Range)}>
        <TabsList>
          <TabsTrigger value="week" className="text-xs">Last 7 days</TabsTrigger>
          <TabsTrigger value="month" className="text-xs">Last 30 days</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* PRODUCTIVITY */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total tasks', value: analytics.tasks.total, icon: CheckSquare, cls: 'text-primary' },
          { label: 'Completed', value: analytics.tasks.completed, icon: CheckSquare, cls: 'text-success' },
          { label: 'Completion rate', value: `${analytics.tasks.completion}%`, icon: TrendingUp, cls: 'text-secondary' },
          { label: 'Overdue', value: analytics.tasks.overdue, icon: AlertCircle, cls: 'text-destructive' },
        ].map(({ label, value, icon: Icon, cls }) => (
          <Card key={label} className="border-border/60 bg-card">
            <CardContent className="flex items-center gap-3 p-4">
              <Icon className={`h-5 w-5 ${cls}`} />
              <div><p className="text-xs text-muted-foreground">{label}</p><p className="text-xl font-bold">{value}</p></div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-border/60 bg-card">
          <CardHeader><CardTitle className="text-base">Tasks completed</CardTitle></CardHeader>
          <CardContent>
            {analytics.tasks.trend.every((d) => d.completed === 0) ? (
              <EmptyChart message="Complete tasks to see this chart fill in." />
            ) : (
              <ResponsiveContainer width="100%" height={chartHeight}>
                <BarChart data={analytics.tasks.trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="day" {...axisStyle} />
                  <YAxis allowDecimals={false} {...axisStyle} width={28} />
                  <ChartTooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="completed" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card">
          <CardHeader><CardTitle className="text-base">Habit completion — % of habits done daily</CardTitle></CardHeader>
          <CardContent>
            {analytics.habits.logged === 0 ? (
              <EmptyChart message="Log habits to see consistency here." />
            ) : (
              <ResponsiveContainer width="100%" height={chartHeight}>
                <LineChart data={analytics.habits.dailyCompletion}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="day" {...axisStyle} />
                  <YAxis domain={[0, 100]} {...axisStyle} width={32} />
                  <ChartTooltip contentStyle={tooltipStyle} formatter={(v) => [`${v}%`, 'Completed']} />
                  <Line type="monotone" dataKey="completed" stroke="hsl(var(--chart-2))" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card">
          <CardHeader><CardTitle className="text-base">Study & focus time (minutes)</CardTitle></CardHeader>
          <CardContent>
            {analytics.study.minutes === 0 && analytics.focus.minutes === 0 ? (
              <EmptyChart message="Save a study or focus session to see time tracked." />
            ) : (
              <ResponsiveContainer width="100%" height={chartHeight}>
                <BarChart data={[
                  { name: 'Study', minutes: analytics.study.minutes },
                  { name: 'Focus', minutes: analytics.focus.minutes },
                ]}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="name" {...axisStyle} />
                  <YAxis {...axisStyle} width={36} />
                  <ChartTooltip contentStyle={tooltipStyle} formatter={(v) => [`${v} min`]} />
                  <Bar dataKey="minutes" radius={[4, 4, 0, 0]}>
                    <Cell fill="hsl(var(--chart-1))" />
                    <Cell fill="hsl(var(--chart-2))" />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
            <div className="mt-3 space-y-2">
              {analytics.study.subjectProgress.map((s) => (
                <div key={s.name}>
                  <div className="mb-1 flex justify-between text-xs text-muted-foreground"><span>{s.name}</span><span>{s.progress}%</span></div>
                  <Progress value={s.progress} className="h-1.5" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card">
          <CardHeader><CardTitle className="text-base">Spending trend</CardTitle></CardHeader>
          <CardContent>
            {analytics.finance.spent === 0 ? (
              <EmptyChart message="Log expenses to see spending trends." />
            ) : (
              <ResponsiveContainer width="100%" height={chartHeight}>
                <AreaChart data={analytics.finance.trend}>
                  <defs>
                    <linearGradient id="gSpend" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--destructive))" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="hsl(var(--destructive))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="day" {...axisStyle} />
                  <YAxis {...axisStyle} width={44} />
                  <ChartTooltip contentStyle={tooltipStyle} formatter={(v) => [inrSmall(Number(v)), 'Spent']} />
                  <Area type="monotone" dataKey="amount" stroke="hsl(var(--destructive))" fill="url(#gSpend)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            )}
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg border border-border/60 p-3">
                <p className="text-xs text-muted-foreground">Income</p>
                <p className="font-semibold text-success">{inrSmall(analytics.finance.income)}</p>
              </div>
              <div className="rounded-lg border border-border/60 p-3">
                <p className="text-xs text-muted-foreground">Spent</p>
                <p className="font-semibold text-destructive">{inrSmall(analytics.finance.spent)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card">
          <CardHeader><CardTitle className="text-base">Goals & projects</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg border border-border/60 p-3">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Target className="h-3.5 w-3.5" /> Active goals</p>
              <p className="mt-1 text-xl font-bold">{analytics.goals.active}</p>
              <p className="text-xs text-muted-foreground">{analytics.goals.completed} completed · avg {analytics.goals.avg}%</p>
            </div>
            <div className="rounded-lg border border-border/60 p-3">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><FolderKanban className="h-3.5 w-3.5" /> Active projects</p>
              <p className="mt-1 text-xl font-bold">{analytics.projects.active}</p>
              <p className="text-xs text-muted-foreground">{analytics.projects.completed} completed</p>
            </div>
            <div className="col-span-2 rounded-lg border border-border/60 p-3">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Repeat className="h-3.5 w-3.5" /> Habit completions in range</p>
              <p className="mt-1 text-xl font-bold">{analytics.habits.logged}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card">
          <CardHeader><CardTitle className="text-base">Study subject progress</CardTitle></CardHeader>
          <CardContent>
            {analytics.study.subjectProgress.length === 0 ? (
              <EmptyChart message="Add subjects in the Study Hub to track progress." />
            ) : (
              <ResponsiveContainer width="100%" height={chartHeight}>
                <PieChart>
                  <Pie data={analytics.study.subjectProgress.map((s) => ({ name: s.name, value: s.progress }))} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={3}>
                    {analytics.study.subjectProgress.map((_, i) => (
                      <Cell key={i} fill={['#8B5CF6', '#22D3EE', '#34D399', '#FBBF24', '#FB7185', '#60A5FA'][i % 6]} />
                    ))}
                  </Pie>
                  <ChartTooltip contentStyle={tooltipStyle} formatter={(v) => [`${v}%`, 'Progress']} />
                  <Legend formatter={(v) => <span style={{ color: 'hsl(var(--muted-foreground))', fontSize: 12 }}>{v}</span>} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-border px-6 text-center text-xs text-muted-foreground">
      {message}
    </div>
  );
}
