import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Plus, Target, Trash2, Pencil, Milestone as MilestoneIcon, CheckCircle2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { goalService } from '@/services/db';
import { useAsync } from '@/hooks/useAsync';
import type { Goal, GoalMilestone, GoalStatus } from '@/types';

const STATUS_META: Record<GoalStatus, { label: string; badge: string }> = {
  not_started: { label: 'Not Started', badge: 'bg-muted text-muted-foreground' },
  in_progress: { label: 'In Progress', badge: 'bg-secondary/15 text-secondary' },
  completed: { label: 'Completed', badge: 'bg-success/15 text-success' },
  paused: { label: 'Paused', badge: 'bg-destructive/15 text-destructive' },
};

interface GoalFormState {
  title: string; description: string; horizon: 'short' | 'long';
  status: GoalStatus; progress: number; start_date: string; target_date: string;
}

const emptyForm: GoalFormState = {
  title: '', description: '', horizon: 'short', status: 'not_started', progress: 0, start_date: '', target_date: '',
};

export function GoalsPage() {
  const goalsQuery = useAsync<Goal[]>(() => goalService.list(), []);
  const [milestones, setMilestones] = useState<Record<string, GoalMilestone[]>>({});
  const [expanded, setExpanded] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [form, setForm] = useState<GoalFormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingGoal, setDeletingGoal] = useState<Goal | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | GoalStatus>('all');
  const [newMilestone, setNewMilestone] = useState('');

  const goals = goalsQuery.data ?? [];
  const filtered = useMemo(
    () => (statusFilter === 'all' ? goals : goals.filter((g) => g.status === statusFilter)),
    [goals, statusFilter]
  );

  const openForm = (goal?: Goal) => {
    setEditing(goal ?? null);
    setForm(goal ? {
      title: goal.title, description: goal.description, horizon: goal.horizon,
      status: goal.status, progress: goal.progress,
      start_date: goal.start_date ?? '', target_date: goal.target_date ?? '',
    } : emptyForm);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async () => {
    if (!form.title.trim()) { setFormError('Please give the goal a title.'); return; }
    setSaving(true);
    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      horizon: form.horizon,
      status: form.status,
      progress: Math.min(100, Math.max(0, form.progress)),
      start_date: form.start_date || null,
      target_date: form.target_date || null,
    };
    const { error } = editing ? await goalService.update(editing.id, payload) : await goalService.create(payload);
    setSaving(false);
    if (error) { setFormError(error); return; }
    toast.success(editing ? 'Goal updated' : 'Goal created');
    setFormOpen(false);
    goalsQuery.refresh();
  };

  const handleDelete = async () => {
    if (!deletingGoal) return;
    setDeleteBusy(true);
    const { error } = await goalService.delete(deletingGoal.id);
    setDeleteBusy(false);
    if (error) { toast.error(`Could not delete goal: ${error}`); return; }
    toast.success('Goal deleted');
    setDeletingGoal(null);
    goalsQuery.refresh();
  };

  const toggleMilestone = async (goal: Goal, m: GoalMilestone) => {
    const { error } = await goalService.updateMilestone(m.id, { completed: !m.completed });
    if (error) { toast.error(`Could not update milestone: ${error}`); return; }
    // Recompute progress from milestones if the goal has any
    const list = (milestones[goal.id] ?? []).map((x) => (x.id === m.id ? { ...x, completed: !m.completed } : x));
    setMilestones((prev) => ({ ...prev, [goal.id]: list }));
    if (list.length > 0) {
      const pct = Math.round((list.filter((x) => x.completed).length / list.length) * 100);
      await goalService.update(goal.id, { progress: pct, status: pct === 100 ? 'completed' : goal.status === 'not_started' ? 'in_progress' : goal.status });
      goalsQuery.refresh();
    }
  };

  const addMilestone = async (goal: Goal) => {
    const title = newMilestone.trim();
    if (!title) { toast.error('Please describe the milestone.'); return; }
    const { data, error } = await goalService.createMilestone({ goal_id: goal.id, title });
    if (error || !data) { toast.error(error ?? 'Could not add milestone.'); return; }
    setNewMilestone('');
    setMilestones((prev) => ({ ...prev, [goal.id]: [...(prev[goal.id] ?? []), data as GoalMilestone] }));
  };

  const loadMilestones = async (goalId: string) => {
    const { data } = await goalService.listMilestones(goalId);
    setMilestones((prev) => ({ ...prev, [goalId]: data ?? [] }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
          <SelectTrigger className="sm:w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All goals</SelectItem>
            <SelectItem value="not_started">Not Started</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="paused">Paused</SelectItem>
          </SelectContent>
        </Select>
        <Button onClick={() => openForm()} className="gap-2">
          <Plus className="h-4 w-4" /> New goal
        </Button>
      </div>

      {goalsQuery.loading ? (
        <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-28 w-full rounded-xl" />)}</div>
      ) : goalsQuery.error ? (
        <Card className="border-destructive/40"><CardContent className="p-6 text-sm text-destructive">Could not load goals: {goalsQuery.error}</CardContent></Card>
      ) : filtered.length === 0 ? (
        <Card className="border-dashed"><CardContent className="flex flex-col items-center px-6 py-14 text-center">
          <Target className="h-8 w-8 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium">{statusFilter === 'all' ? 'No goals yet' : 'No goals with this status'}</p>
          <p className="mt-1 max-w-xs text-xs text-muted-foreground">Set a personal or academic goal and track it with milestones.</p>
          <Button className="mt-4 gap-2" onClick={() => openForm()}><Plus className="h-4 w-4" /> New goal</Button>
        </CardContent></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((goal) => {
            const ms = milestones[goal.id];
            const isOpen = expanded === goal.id;
            return (
              <Card key={goal.id} className="border-border/60 bg-card transition-colors hover:border-primary/30">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <button className="min-w-0 flex-1 text-left" onClick={() => {
                      if (isOpen) { setExpanded(null); return; }
                      setExpanded(goal.id);
                      if (!ms) void loadMilestones(goal.id);
                    }}>
                      <p className="truncate text-sm font-semibold">{goal.title}</p>
                      {goal.description && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{goal.description}</p>}
                    </button>
                    <div className="flex shrink-0 gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openForm(goal)} aria-label="Edit goal"><Pencil className="h-3.5 w-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeletingGoal(goal)} aria-label="Delete goal"><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className={`text-[10px] ${STATUS_META[goal.status].badge}`}>{STATUS_META[goal.status].label}</Badge>
                    <Badge variant="outline" className="text-[10px] text-muted-foreground">{goal.horizon === 'short' ? 'Short-term' : 'Long-term'}</Badge>
                    {goal.target_date && <Badge variant="outline" className="text-[10px] text-muted-foreground">By {goal.target_date}</Badge>}
                  </div>

                  <div className="mt-4">
                    <div className="mb-1.5 flex justify-between text-xs text-muted-foreground">
                      <span>Progress</span><span>{goal.progress}%</span>
                    </div>
                    <Progress value={goal.progress} className="h-1.5" />
                  </div>

                  {isOpen && (
                    <div className="mt-4 space-y-2 border-t border-border/60 pt-4">
                      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <MilestoneIcon className="h-3.5 w-3.5" /> Milestones
                      </p>
                      {(ms ?? []).map((m) => (
                        <div key={m.id} className="flex items-center gap-2.5">
                          <Checkbox checked={m.completed} onCheckedChange={() => void toggleMilestone(goal, m)} aria-label={m.title} />
                          <span className={`flex-1 text-sm ${m.completed && 'text-muted-foreground line-through'}`}>{m.title}</span>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground" onClick={async () => { await goalService.deleteMilestone(m.id); await loadMilestones(goal.id); goalsQuery.refresh(); }} aria-label="Delete milestone">
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ))}
                      {ms && ms.length === 0 && <p className="text-xs text-muted-foreground">No milestones yet — break the goal into steps below.</p>}
                      <div className="flex gap-2 pt-1">
                        <Input value={newMilestone} onChange={(e) => setNewMilestone(e.target.value)} placeholder="Add milestone..." className="h-9 text-sm" />
                        <Button variant="outline" size="sm" className="gap-1" onClick={() => void addMilestone(goal)}><Plus className="h-3.5 w-3.5" /> Add</Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Goal form */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit goal' : 'New goal'}</DialogTitle>
            <DialogDescription>Define what you want to achieve and by when.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {formError && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{formError}</p>}
            <div className="space-y-1.5">
              <Label htmlFor="goal-title">Title</Label>
              <Input id="goal-title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="e.g. Master linear algebra" maxLength={150} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="goal-desc">Description</Label>
              <Textarea id="goal-desc" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} rows={3} placeholder="Why does this matter?" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Horizon</Label>
                <Select value={form.horizon} onValueChange={(v) => setForm((f) => ({ ...f, horizon: v as 'short' | 'long' }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="short">Short-term</SelectItem>
                    <SelectItem value="long">Long-term</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v as GoalStatus }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="not_started">Not Started</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="paused">Paused</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Start date</Label>
                <Input type="date" value={form.start_date} onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Target date</Label>
                <Input type="date" value={form.target_date} onChange={(e) => setForm((f) => ({ ...f, target_date: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Progress — {form.progress}%</Label>
              <input
                type="range" min={0} max={100} value={form.progress}
                onChange={(e) => setForm((f) => ({ ...f, progress: Number(e.target.value) }))}
                className="w-full accent-[hsl(var(--primary))]"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={() => void handleSubmit()} disabled={saving} className="gap-1.5">
              {saving ? <MilestoneIcon className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              {editing ? 'Save changes' : 'Create goal'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deletingGoal} onOpenChange={(o) => !o && setDeletingGoal(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete goal?</DialogTitle>
            <DialogDescription>"{deletingGoal?.title}" and its milestones will be permanently removed.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setDeletingGoal(null)} disabled={deleteBusy}>Cancel</Button>
            <Button variant="destructive" onClick={() => void handleDelete()} disabled={deleteBusy}>
              {deleteBusy ? <MilestoneIcon className="mr-1 h-4 w-4 animate-spin" /> : <Trash2 className="mr-1 h-4 w-4" />} Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
