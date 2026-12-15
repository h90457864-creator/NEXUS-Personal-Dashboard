import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  Play, Pause, Square, BookOpen, Plus, Trash2, GraduationCap, Clock, TrendingUp,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip as ChartTooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { studyService } from '@/services/db';
import { useAsync, todayISO, daysAgoISO } from '@/hooks/useAsync';
import type { Subject, StudyTopic } from '@/types';

const SUBJECT_COLORS = ['violet', 'cyan', 'emerald', 'amber', 'rose'];
const COLOR_CLASSES: Record<string, string> = {
  violet: 'bg-primary',
  cyan: 'bg-secondary',
  emerald: 'bg-success',
  amber: 'bg-warning',
  rose: 'bg-destructive',
};

export function StudyHubPage() {
  const subjectsQuery = useAsync<Subject[]>(() => studyService.listSubjects(), []);
  const topicsQuery = useAsync<StudyTopic[]>(() => studyService.listTopics(), []);
  const sessionsQuery = useAsync<import('@/types').StudySession[]>(() => studyService.listSessions(daysAgoISO(27)), []);
  const [newSubject, setNewSubject] = useState('');
  const [creating, setCreating] = useState(false);
  const [topicInputs, setTopicInputs] = useState<Record<string, string>>({});
  const [activeSubject, setActiveSubject] = useState<string | null>(null);
  const [deleteSubject, setDeleteSubject] = useState<Subject | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  // session timer
  const [timerSubject, setTimerSubject] = useState<string>('none');
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const intervalRef = useRef<number | null>(null);
  const [savingSession, setSavingSession] = useState(false);

  useEffect(() => {
    if (running) {
      intervalRef.current = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    }
    return () => { if (intervalRef.current) window.clearInterval(intervalRef.current); };
  }, [running]);

  const subjects = subjectsQuery.data ?? [];
  const topics = topicsQuery.data ?? [];
  const sessions = sessionsQuery.data ?? [];

  const stats = useMemo(() => {
    const bySubject = new Map<string, { completed: number; total: number }>();
    subjects.forEach((s) => bySubject.set(s.id, { completed: 0, total: 0 }));
    topics.forEach((t) => {
      const entry = bySubject.get(t.subject_id);
      if (entry) { entry.total += 1; if (t.completed) entry.completed += 1; }
    });
    const minutesByDate = new Map<string, number>();
    sessions.forEach((s) => minutesByDate.set(s.session_date, (minutesByDate.get(s.session_date) ?? 0) + s.duration_minutes));
    const today = todayISO();
    const todayMinutes = minutesByDate.get(today) ?? 0;
    const totalMinutes = sessions.reduce((acc, s) => acc + s.duration_minutes, 0);
    const weekMinutes = sessions
      .filter((s) => s.session_date >= daysAgoISO(6))
      .reduce((acc, s) => acc + s.duration_minutes, 0);
    const chartData = [...Array(7)].map((_, i) => {
      const date = daysAgoISO(6 - i);
      return {
        day: new Date(date).toLocaleDateString(undefined, { weekday: 'short' }),
        minutes: minutesByDate.get(date) ?? 0,
      };
    });
    const completedTopics = topics.filter((t) => t.completed).length;
    return {
      bySubject, todayMinutes, totalMinutes, weekMinutes, chartData,
      overall: topics.length ? Math.round((completedTopics / topics.length) * 100) : 0,
      completedTopics, totalTopics: topics.length,
    };
  }, [subjects, topics, sessions]);

  const fmt = (mins: number) => (mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`);
  const fmtTimer = (s: number) =>
    `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  const handleCreateSubject = async () => {
    const name = newSubject.trim();
    if (!name) { toast.error('Please give the subject a name.'); return; }
    setCreating(true);
    const usedColors = subjects.map((s) => s.color);
    const color = SUBJECT_COLORS.find((c) => !usedColors.includes(c)) ?? 'violet';
    const { error } = await studyService.createSubject({ name, color });
    setCreating(false);
    if (error) { toast.error(error.includes('duplicate') ? 'You already have a subject with this name.' : `Could not create subject: ${error}`); return; }
    toast.success('Subject created');
    setNewSubject('');
    subjectsQuery.refresh();
  };

  const handleAddTopic = async (subjectId: string) => {
    const title = (topicInputs[subjectId] ?? '').trim();
    if (!title) { toast.error('Please enter a topic title.'); return; }
    const { error } = await studyService.createTopic({ subject_id: subjectId, title });
    if (error) { toast.error(`Could not add topic: ${error}`); return; }
    setTopicInputs((prev) => ({ ...prev, [subjectId]: '' }));
    topicsQuery.refresh();
  };

  const handleToggleTopic = async (topic: StudyTopic) => {
    const { error } = await studyService.updateTopic(topic.id, { completed: !topic.completed });
    if (error) { toast.error(`Could not update topic: ${error}`); return; }
    topicsQuery.refresh();
  };

  const handleDeleteSubject = async () => {
    if (!deleteSubject) return;
    setDeleteBusy(true);
    const { error } = await studyService.deleteSubject(deleteSubject.id);
    setDeleteBusy(false);
    if (error) { toast.error(`Could not delete subject: ${error}`); return; }
    toast.success('Subject deleted');
    setDeleteSubject(null);
    subjectsQuery.refresh();
    topicsQuery.refresh();
  };

  const handleStopAndSave = async () => {
    if (seconds < 60) { toast.error('Session too short to save — study for at least a minute.'); return; }
    setSavingSession(true);
    const minutes = Math.round(seconds / 60);
    const { error } = await studyService.createSession({
      subject_id: timerSubject === 'none' ? null : timerSubject,
      duration_minutes: minutes,
      session_date: todayISO(),
    });
    setSavingSession(false);
    if (error) { toast.error(`Could not save session: ${error}`); return; }
    toast.success(`Saved ${fmt(minutes)} study session`);
    setSeconds(0);
    setRunning(false);
    sessionsQuery.refresh();
  };

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Today', value: fmt(stats.todayMinutes), icon: Clock, cls: 'text-primary' },
          { label: 'This week', value: fmt(stats.weekMinutes), icon: TrendingUp, cls: 'text-secondary' },
          { label: 'Topics done', value: `${stats.completedTopics}/${stats.totalTopics}`, icon: BookOpen, cls: 'text-success' },
          { label: 'Overall progress', value: `${stats.overall}%`, icon: GraduationCap, cls: 'text-warning' },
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

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Subjects */}
        <div className="space-y-4 lg:col-span-2">
          <Card className="border-border/60 bg-card">
            <CardHeader>
              <CardTitle className="text-base">Subjects</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Input
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder="Add a subject (e.g. Mathematics)"
                  maxLength={80}
                  onKeyDown={(e) => e.key === 'Enter' && void handleCreateSubject()}
                />
                <Button onClick={() => void handleCreateSubject()} disabled={creating} className="gap-1.5 shrink-0">
                  {creating ? <Clock className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Add
                </Button>
              </div>

              {subjectsQuery.loading ? (
                <div className="space-y-2">{[...Array(2)].map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}</div>
              ) : subjects.length === 0 ? (
                <div className="flex flex-col items-center rounded-xl border border-dashed border-border px-6 py-10 text-center">
                  <BookOpen className="h-7 w-7 text-muted-foreground" />
                  <p className="mt-2 text-sm font-medium">No subjects yet</p>
                  <p className="mt-1 text-xs text-muted-foreground">Add your first subject above to start tracking study progress.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {subjects.map((subject) => {
                    const stat = stats.bySubject.get(subject.id) ?? { completed: 0, total: 0 };
                    const pct = stat.total ? Math.round((stat.completed / stat.total) * 100) : 0;
                    const isOpen = activeSubject === subject.id;
                    const subjectTopics = topics.filter((t) => t.subject_id === subject.id);
                    return (
                      <div key={subject.id} className="rounded-xl border border-border/70 p-4">
                        <div className="flex items-center gap-3">
                          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${COLOR_CLASSES[subject.color] ?? 'bg-primary'}`} />
                          <button className="min-w-0 flex-1 text-left" onClick={() => setActiveSubject(isOpen ? null : subject.id)}>
                            <p className="truncate text-sm font-medium">{subject.name}</p>
                            <p className="text-xs text-muted-foreground">{stat.completed}/{stat.total} topics</p>
                          </button>
                          <span className="text-xs font-medium text-muted-foreground">{pct}%</span>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteSubject(subject)} aria-label={`Delete ${subject.name}`}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                        <Progress value={pct} className="mt-3 h-1.5" />

                        {isOpen && (
                          <div className="mt-4 space-y-2 border-t border-border/60 pt-4">
                            {subjectTopics.map((topic) => (
                              <div key={topic.id} className="flex items-center gap-2.5">
                                <Checkbox checked={topic.completed} onCheckedChange={() => void handleToggleTopic(topic)} aria-label={topic.title} />
                                <span className={`flex-1 text-sm ${topic.completed && 'text-muted-foreground line-through'}`}>{topic.title}</span>
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground" onClick={async () => { await studyService.deleteTopic(topic.id); topicsQuery.refresh(); }} aria-label="Delete topic">
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            ))}
                            <div className="flex gap-2 pt-1">
                              <Input
                                value={topicInputs[subject.id] ?? ''}
                                onChange={(e) => setTopicInputs((p) => ({ ...p, [subject.id]: e.target.value }))}
                                placeholder="Add topic..."
                                className="h-9 text-sm"
                                onKeyDown={(e) => e.key === 'Enter' && void handleAddTopic(subject.id)}
                              />
                              <Button variant="outline" size="sm" className="gap-1" onClick={() => void handleAddTopic(subject.id)}>
                                <Plus className="h-3.5 w-3.5" /> Topic
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Weekly chart */}
          <Card className="border-border/60 bg-card">
            <CardHeader>
              <CardTitle className="text-base">Study time — last 7 days</CardTitle>
            </CardHeader>
            <CardContent>
              {sessions.length === 0 ? (
                <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-border text-sm text-muted-foreground">
                  Saved sessions will chart here.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={stats.chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis dataKey="day" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} width={32} />
                    <ChartTooltip
                      contentStyle={{ backgroundColor: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: 8 }}
                      formatter={(value) => [`${value} min`, 'Study time']}
                    />
                    <Bar dataKey="minutes" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Timer */}
        <div>
          <Card className="border-border/60 bg-card lg:sticky lg:top-20">
            <CardHeader>
              <CardTitle className="text-base">Study session</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-center">
                <p className="font-mono text-4xl font-bold tabular-nums tracking-tight">{fmtTimer(seconds)}</p>
                <p className="mt-1 text-xs text-muted-foreground">{running ? 'Recording...' : 'Paused'}</p>
              </div>
              <Select value={timerSubject} onValueChange={setTimerSubject}>
                <SelectTrigger aria-label="Subject"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">General study</SelectItem>
                  {subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1 gap-1.5" onClick={() => setRunning((r) => !r)} disabled={savingSession}>
                  {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {running ? 'Pause' : seconds > 0 ? 'Resume' : 'Start'}
                </Button>
                <Button className="flex-1 gap-1.5" onClick={() => void handleStopAndSave()} disabled={seconds === 0 || savingSession}>
                  {savingSession ? <Clock className="h-4 w-4 animate-spin" /> : <Square className="h-4 w-4" />} Save
                </Button>
              </div>
              <Button variant="ghost" size="sm" className="w-full text-muted-foreground" onClick={() => { setRunning(false); setSeconds(0); }} disabled={seconds === 0}>
                Reset timer
              </Button>

              {sessions.length > 0 && (
                <div className="border-t border-border/60 pt-4">
                  <p className="mb-2 text-xs font-medium text-muted-foreground">Recent sessions</p>
                  <div className="space-y-1.5">
                    {sessions.slice(0, 5).map((s) => (
                      <div key={s.id} className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">{s.session_date}</span>
                        <Badge variant="outline" className="text-[10px]">{fmt(s.duration_minutes)}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={!!deleteSubject} onOpenChange={(o) => !o && setDeleteSubject(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete subject?</DialogTitle>
            <DialogDescription>
              "{deleteSubject?.name}" and all its topics will be permanently removed. Study session records are kept.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setDeleteSubject(null)} disabled={deleteBusy}>Cancel</Button>
            <Button variant="destructive" onClick={() => void handleDeleteSubject()} disabled={deleteBusy}>
              {deleteBusy ? <Clock className="mr-1 h-4 w-4 animate-spin" /> : <Trash2 className="mr-1 h-4 w-4" />} Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
