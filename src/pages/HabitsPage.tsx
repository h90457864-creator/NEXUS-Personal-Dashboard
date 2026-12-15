import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Plus, Repeat, Trash2, Flame, CalendarDays, Pencil, ChevronLeft, ChevronRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { habitService } from '@/services/db';
import { useAsync, todayISO, daysAgoISO } from '@/hooks/useAsync';
import type { Habit, HabitLog } from '@/types';

function isoAddDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function computeStreaks(logs: HabitLog[], habitId: string): { current: number; longest: number; total: number } {
  const dates = logs
    .filter((l) => l.habit_id === habitId)
    .map((l) => l.log_date)
    .sort();
  if (dates.length === 0) return { current: 0, longest: 0, total: 0 };
  const set = new Set(dates);
  // longest run
  let longest = 1;
  let run = 1;
  for (let i = 1; i < dates.length; i++) {
    const prev = new Date(`${dates[i - 1]}T00:00:00`);
    prev.setDate(prev.getDate() + 1);
    if (dates[i] === prev.toISOString().slice(0, 10)) { run += 1; longest = Math.max(longest, run); }
    else run = 1;
  }
  // current streak: walk back from today (or yesterday if today not done yet)
  const today = todayISO();
  let current = 0;
  let cursor = set.has(today) ? today : isoAddDays(today, -1);
  if (set.has(cursor)) {
    while (set.has(cursor)) { current += 1; cursor = isoAddDays(cursor, -1); }
  }
  return { current, longest, total: dates.length };
}

export function HabitsPage() {
  const habitsQuery = useAsync<Habit[]>(() => habitService.list(), []);
  const logsQuery = useAsync<HabitLog[]>(() => habitService.listLogs(daysAgoISO(120)), []);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Habit | null>(null);
  const [name, setName] = useState('');
  const [frequency, setFrequency] = useState<'daily' | 'weekly'>('daily');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Habit | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [weekStart, setWeekStart] = useState(() => {
    const t = new Date(`${todayISO()}T00:00:00`);
    t.setDate(t.getDate() - ((t.getDay() + 6) % 7)); // Monday
    return t.toISOString().slice(0, 10);
  });
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const habits = habitsQuery.data ?? [];
  const logs = logsQuery.data ?? [];
  const today = todayISO();

  const weekDays = useMemo(() => [...Array(7)].map((_, i) => isoAddDays(weekStart, i)), [weekStart]);
  const doneToday = useMemo(
    () => habits.filter((h) => logs.some((l) => l.habit_id === h.id && l.log_date === today)).length,
    [habits, logs, today]
  );

  const openForm = (habit?: Habit) => {
    setEditing(habit ?? null);
    setName(habit?.name ?? '');
    setFrequency(habit?.frequency ?? 'daily');
    setFormOpen(true);
  };

  const handleSubmit = async () => {
    if (!name.trim()) { toast.error('Please give the habit a name.'); return; }
    setSaving(true);
    const payload = { name: name.trim(), frequency };
    const { error } = editing ? await habitService.update(editing.id, payload) : await habitService.create(payload);
    setSaving(false);
    if (error) { toast.error(error.includes('duplicate') ? 'You already have a habit with this name.' : `Could not save habit: ${error}`); return; }
    toast.success(editing ? 'Habit updated' : 'Habit created');
    setFormOpen(false);
    habitsQuery.refresh();
  };

  const toggle = async (habit: Habit, date: string) => {
    if (date > today) return; // cannot complete future days
    setTogglingId(`${habit.id}:${date}`);
    const { error } = await habitService.toggleLog(habit.id, date);
    setTogglingId(null);
    if (error) { toast.error(`Could not update habit: ${error}`); return; }
    logsQuery.refresh();
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    const { error } = await habitService.delete(deleting.id);
    setDeleteBusy(false);
    if (error) { toast.error(`Could not delete habit: ${error}`); return; }
    toast.success('Habit deleted');
    setDeleting(null);
    habitsQuery.refresh();
    logsQuery.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Habits', value: habits.length, icon: Repeat },
          { label: 'Done today', value: `${doneToday}/${habits.length}`, icon: CalendarDays },
          { label: 'Best streak', value: `${Math.max(0, ...habits.map((h) => computeStreaks(logs, h.id).current))}d`, icon: Flame },
        ].map(({ label, value, icon: Icon }) => (
          <Card key={label} className="border-border/60 bg-card">
            <CardContent className="flex items-center gap-3 p-4">
              <Icon className="h-5 w-5 text-primary" />
              <div>
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-xl font-bold">{value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex justify-end">
        <Button onClick={() => openForm()} className="gap-2"><Plus className="h-4 w-4" /> New habit</Button>
      </div>

      {habitsQuery.loading ? (
        <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}</div>
      ) : habits.length === 0 ? (
        <Card className="border-dashed"><CardContent className="flex flex-col items-center px-6 py-14 text-center">
          <Repeat className="h-8 w-8 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium">No habits yet</p>
          <p className="mt-1 max-w-xs text-xs text-muted-foreground">Create a daily habit and build your streak, one day at a time.</p>
          <Button className="mt-4 gap-2" onClick={() => openForm()}><Plus className="h-4 w-4" /> New habit</Button>
        </CardContent></Card>
      ) : (
        <div className="space-y-3">
          {habits.map((habit) => {
            const streaks = computeStreaks(logs, habit.id);
            const done = new Set(logs.filter((l) => l.habit_id === habit.id).map((l) => l.log_date));
            const weekDone = weekDays.filter((d) => done.has(d)).length;
            return (
              <Card key={habit.id} className="border-border/60 bg-card">
                <CardContent className="p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => void toggle(habit, today)}
                        disabled={togglingId === `${habit.id}:${today}`}
                        className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-all ${
                          done.has(today)
                            ? 'border-success/50 bg-success/15 text-success'
                            : 'border-border text-muted-foreground hover:border-primary/50 hover:text-primary'
                        }`}
                        aria-label={done.has(today) ? `Undo ${habit.name} today` : `Complete ${habit.name} today`}
                      >
                        {done.has(today) ? <Flame className="h-5 w-5" /> : <Repeat className="h-5 w-5" />}
                      </button>
                      <div>
                        <p className="text-sm font-medium">{habit.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {streaks.current > 0 ? `${streaks.current}-day streak` : 'No active streak'} · {streaks.total} completions
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openForm(habit)} aria-label="Edit habit"><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleting(habit)} aria-label="Delete habit"><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </div>

                  {/* Week strip */}
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setWeekStart(isoAddDays(weekStart, -7))} aria-label="Previous week"><ChevronLeft className="h-4 w-4" /></Button>
                    <div className="flex flex-1 justify-between">
                      {weekDays.map((d) => {
                        const isFuture = d > today;
                        const isDone = done.has(d);
                        const day = new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { weekday: 'narrow' });
                        return (
                          <button
                            key={d}
                            onClick={() => void toggle(habit, d)}
                            disabled={isFuture || togglingId === `${habit.id}:${d}`}
                            className={`flex h-9 flex-1 flex-col items-center justify-center rounded-lg border text-[10px] transition-colors ${
                              isDone ? 'border-success/40 bg-success/15 text-success'
                                : isFuture ? 'cursor-not-allowed border-border/40 text-muted-foreground/40'
                                : 'border-border text-muted-foreground hover:border-primary/40 hover:text-primary'
                            }`}
                          >
                            <span>{day}</span>
                            <span className="font-medium">{new Date(`${d}T00:00:00`).getDate()}</span>
                          </button>
                        );
                      })}
                    </div>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setWeekStart(isoAddDays(weekStart, 7))} aria-label="Next week" disabled={isoAddDays(weekStart, 7) > today}><ChevronRight className="h-4 w-4" /></Button>
                  </div>
                  <p className="mt-2 text-right text-xs text-muted-foreground">{weekDone}/7 this week · longest streak {streaks.longest}d</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit habit' : 'New habit'}</DialogTitle>
            <DialogDescription>Small consistent actions compound into big results.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="habit-name">Habit name</Label>
              <Input id="habit-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Read 30 minutes" maxLength={80} />
            </div>
            <div className="space-y-1.5">
              <Label>Frequency</Label>
              <Select value={frequency} onValueChange={(v) => setFrequency(v as 'daily' | 'weekly')}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={() => void handleSubmit()} disabled={saving}>
              {editing ? 'Save changes' : 'Create habit'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete habit?</DialogTitle>
            <DialogDescription>"{deleting?.name}" and all its completion history will be permanently removed.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setDeleting(null)} disabled={deleteBusy}>Cancel</Button>
            <Button variant="destructive" onClick={() => void handleDelete()} disabled={deleteBusy}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
