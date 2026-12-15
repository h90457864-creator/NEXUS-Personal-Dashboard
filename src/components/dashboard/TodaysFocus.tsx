import { Link } from 'react-router-dom';
import { CalendarClock, ListChecks, Plus, Timer } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { taskService } from '@/services/db';
import { useAsync, todayISO, daysAgoISO } from '@/hooks/useAsync';
import { dueDateMeta } from '@/components/tasks/TaskFormDialog';
import type { Task } from '@/types';

export function TodaysFocus() {
  const tasksQuery = useAsync<Task[]>(() => taskService.list(), []);
  const tasks = tasksQuery.data ?? [];
  const today = todayISO();

  const dueToday = tasks.filter((t) => t.status !== 'completed' && (t.due_date ?? '') <= today);
  const upcoming = tasks.filter((t) => t.status !== 'completed' && t.due_date && t.due_date > today).slice(0, 3);

  return (
    <Card className="border-border/60 bg-card">
      <CardContent className="p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <ListChecks className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold">Today's Focus</h3>
              <p className="text-xs text-muted-foreground">Open tasks due today or overdue</p>
            </div>
          </div>
          <Button asChild size="sm" variant="default" className="gap-2">
            <Link to="/tasks"><Plus className="h-4 w-4" /> Add Task</Link>
          </Button>
        </div>

        <div className="mt-5">
          {tasksQuery.loading ? (
            <div className="space-y-2">
              {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-lg" />)}
            </div>
          ) : dueToday.length === 0 ? (
            <div className="flex flex-col items-center rounded-xl border border-dashed border-border px-6 py-12 text-center">
              <CalendarClock className="h-8 w-8 text-muted-foreground" />
              <p className="mt-3 text-sm font-medium">Nothing due today</p>
              <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                {tasks.length === 0
                  ? 'Create your first task from the Tasks page and it will appear here.'
                  : 'You are all caught up. Enjoy the clear runway.'}
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {dueToday.slice(0, 6).map((task) => {
                const overdue = task.due_date !== null && task.due_date < today;
                const meta = dueDateMeta(task.due_date, task.status);
                return (
                  <Link
                    key={task.id}
                    to="/tasks"
                    className="flex items-center gap-3 rounded-lg border border-border/60 px-3 py-2.5 transition-colors hover:border-primary/30"
                  >
                    <span className={`h-2 w-2 shrink-0 rounded-full ${overdue ? 'bg-destructive' : 'bg-primary'}`} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{task.title}</p>
                      {task.due_date && <p className="text-xs text-muted-foreground">{meta.label || task.due_date}</p>}
                    </div>
                    {task.priority === 'high' && (
                      <Badge variant="outline" className="shrink-0 border-destructive/40 text-[10px] text-destructive">High</Badge>
                    )}
                  </Link>
                );
              })}
              {dueToday.length > 6 && (
                <Link to="/tasks" className="block pt-1 text-center text-xs text-primary hover:underline">
                  View all {dueToday.length} tasks
                </Link>
              )}
            </div>
          )}
        </div>

        {!tasksQuery.loading && upcoming.length > 0 && (
          <div className="mt-4 border-t border-border/60 pt-4">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Timer className="h-3.5 w-3.5" /> Coming up
            </p>
            <div className="space-y-1">
              {upcoming.map((t) => (
                <p key={t.id} className="truncate text-xs text-muted-foreground">
                  {t.due_date} — {t.title}
                </p>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
