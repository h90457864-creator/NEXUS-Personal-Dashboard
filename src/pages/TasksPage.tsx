import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Plus, Search, ListChecks, CheckCircle2, Clock, AlertCircle, Pencil, Trash2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { taskService, projectService } from '@/services/db';
import { useAsync, todayISO } from '@/hooks/useAsync';
import type { Task, TaskPriority, TaskStatus } from '@/types';
import { TaskFormDialog, DeleteConfirmDialog, dueDateMeta, DueIndicator } from '@/components/tasks/TaskFormDialog';

type Filter = 'today' | 'upcoming' | 'overdue' | 'completed' | 'all';
type SortKey = 'created' | 'due' | 'priority';

const PRIORITY_META: Record<TaskPriority, { label: string; dot: string; badge: string }> = {
  high: { label: 'High', dot: 'bg-destructive', badge: 'bg-destructive/15 text-destructive' },
  medium: { label: 'Medium', dot: 'bg-warning', badge: 'bg-warning/15 text-warning' },
  low: { label: 'Low', dot: 'bg-success', badge: 'bg-success/15 text-success' },
};

const STATUS_META: Record<TaskStatus, { label: string; badge: string }> = {
  pending: { label: 'Pending', badge: 'bg-muted text-muted-foreground' },
  in_progress: { label: 'In Progress', badge: 'bg-secondary/15 text-secondary' },
  completed: { label: 'Completed', badge: 'bg-success/15 text-success' },
};

export function TasksPage() {
  const tasksQuery = useAsync<Task[]>(() => taskService.list(), []);
  const projectsQuery = useAsync<{ id: string; name: string }[]>(
    () => projectService.list().then((r) => ({ data: r.data?.map((p) => ({ id: p.id, name: p.name })) ?? null, error: r.error })),
    []
  );
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<SortKey>('created');
  const [busyId, setBusyId] = useState<string | null>(null);

  const tasks = tasksQuery.data ?? [];
  const projects = projectsQuery.data ?? [];
  const today = todayISO();

  const counts = useMemo(() => ({
    total: tasks.length,
    completed: tasks.filter((t) => t.status === 'completed').length,
    pending: tasks.filter((t) => t.status !== 'completed').length,
    overdue: tasks.filter((t) => t.status !== 'completed' && t.due_date && t.due_date < today).length,
  }), [tasks, today]);

  const filtered = useMemo(() => {
    let list = tasks;
    const q = search.trim().toLowerCase();
    if (q) list = list.filter((t) => t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q));
    switch (filter) {
      case 'today': list = list.filter((t) => t.due_date === today && t.status !== 'completed'); break;
      case 'upcoming': list = list.filter((t) => t.due_date && t.due_date > today && t.status !== 'completed'); break;
      case 'overdue': list = list.filter((t) => t.status !== 'completed' && t.due_date && t.due_date < today); break;
      case 'completed': list = list.filter((t) => t.status === 'completed'); break;
    }
    const priorityRank: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };
    return [...list].sort((a, b) => {
      if (sort === 'due') return (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999');
      if (sort === 'priority') return priorityRank[a.priority] - priorityRank[b.priority];
      return b.created_at.localeCompare(a.created_at);
    });
  }, [tasks, search, filter, sort, today]);

  const handleSubmit = async (payload: Parameters<typeof taskService.create>[0]) => {
    if (editing) {
      const { error } = await taskService.update(editing.id, payload);
      if (error) return { error };
      toast.success('Task updated');
      tasksQuery.refresh();
      return { error: null };
    }
    const { error } = await taskService.create(payload);
    if (error) return { error };
    toast.success('Task created');
    tasksQuery.refresh();
    return { error: null };
  };

  const toggleComplete = async (task: Task) => {
    const completed = task.status === 'completed';
    setBusyId(task.id);
    const { error } = await taskService.update(task.id, {
      status: completed ? 'pending' : 'completed',
      completed_at: completed ? null : new Date().toISOString(),
    });
    setBusyId(null);
    if (error) { toast.error(`Could not update task: ${error}`); return; }
    tasksQuery.refresh();
  };

  const handleDelete = async () => {
    if (!deletingTask) return;
    setDeleteBusy(true);
    const { error } = await taskService.delete(deletingTask.id);
    setDeleteBusy(false);
    if (error) { toast.error(`Could not delete task: ${error}`); return; }
    toast.success('Task deleted');
    setDeletingTask(null);
    tasksQuery.refresh();
  };

  return (
    <div className="space-y-6">
      {/* Stat strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Total', value: counts.total, icon: ListChecks, cls: 'text-primary' },
          { label: 'Pending', value: counts.pending, icon: Clock, cls: 'text-warning' },
          { label: 'Overdue', value: counts.overdue, icon: AlertCircle, cls: 'text-destructive' },
          { label: 'Completed', value: counts.completed, icon: CheckCircle2, cls: 'text-success' },
        ].map(({ label, value, icon: Icon, cls }) => (
          <Card key={label} className="border-border/60 bg-card">
            <CardContent className="flex items-center gap-3 p-4">
              <Icon className={`h-5 w-5 ${cls}`} />
              <div>
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-xl font-bold">{value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tasks..." className="pl-9" />
        </div>
        <Select value={filter} onValueChange={(v) => setFilter(v as Filter)}>
          <SelectTrigger className="sm:w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All tasks</SelectItem>
            <SelectItem value="today">Today</SelectItem>
            <SelectItem value="upcoming">Upcoming</SelectItem>
            <SelectItem value="overdue">Overdue</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
          <SelectTrigger className="sm:w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="created">Newest first</SelectItem>
            <SelectItem value="due">By due date</SelectItem>
            <SelectItem value="priority">By priority</SelectItem>
          </SelectContent>
        </Select>
        <Button onClick={() => { setEditing(null); setFormOpen(true); }} className="gap-2">
          <Plus className="h-4 w-4" /> New task
        </Button>
      </div>

      {/* List */}
      {tasksQuery.loading ? (
        <div className="space-y-2">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}</div>
      ) : tasksQuery.error ? (
        <Card className="border-destructive/40 bg-destructive/5"><CardContent className="p-6 text-sm text-destructive">Could not load tasks: {tasksQuery.error}</CardContent></Card>
      ) : filtered.length === 0 ? (
        <Card className="border-dashed"><CardContent className="flex flex-col items-center px-6 py-14 text-center">
          <ListChecks className="h-8 w-8 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium">{search || filter !== 'all' ? 'No tasks match your filters' : 'No tasks yet'}</p>
          <p className="mt-1 max-w-xs text-xs text-muted-foreground">
            {search || filter !== 'all' ? 'Try clearing the search or switching filters.' : 'Create your first task to start building momentum.'}
          </p>
          <Button className="mt-4 gap-2" onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Plus className="h-4 w-4" /> New task
          </Button>
        </CardContent></Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((task) => {
            const done = task.status === 'completed';
            const dueMeta = dueDateMeta(task.due_date, task.status);
            const projectName = projects.find((p) => p.id === task.project_id)?.name;
            return (
              <Card key={task.id} className={`group border-border/60 bg-card transition-colors hover:border-primary/30 ${done && 'opacity-60'}`}>
                <CardContent className="flex items-start gap-3 p-4">
                  <Checkbox
                    checked={done}
                    onCheckedChange={() => void toggleComplete(task)}
                    disabled={busyId === task.id}
                    className="mt-0.5"
                    aria-label={done ? 'Reopen task' : 'Complete task'}
                  />
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-medium ${done && 'line-through'}`}>{task.title}</p>
                    {task.description && <p className="mt-0.5 truncate text-xs text-muted-foreground">{task.description}</p>}
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className={`gap-1 text-[10px] ${PRIORITY_META[task.priority].badge}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${PRIORITY_META[task.priority].dot}`} />
                        {PRIORITY_META[task.priority].label}
                      </Badge>
                      <Badge variant="outline" className={`text-[10px] ${STATUS_META[task.status].badge}`}>
                        {STATUS_META[task.status].label}
                      </Badge>
                      {task.category && <Badge variant="outline" className="text-[10px] text-muted-foreground">{task.category}</Badge>}
                      {projectName && <Badge variant="outline" className="text-[10px] text-secondary">{projectName}</Badge>}
                      <DueIndicator meta={dueMeta} />
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => { setEditing(task); setFormOpen(true); }} aria-label="Edit task">
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeletingTask(task)} aria-label="Delete task">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <TaskFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        onSubmit={handleSubmit}
        initial={editing}
        projects={projects}
      />
      <DeleteConfirmDialog
        open={!!deletingTask}
        onOpenChange={(o) => !o && setDeletingTask(null)}
        onConfirm={() => void handleDelete()}
        title="Delete this task?"
        description={`"${deletingTask?.title}" will be permanently removed. This cannot be undone.`}
        deleting={deleteBusy}
      />
    </div>
  );
}
