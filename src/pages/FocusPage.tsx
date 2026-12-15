import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Play, Pause, RotateCcw, CheckCircle2, Timer, Flame, Clock } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useFocusTimer, FOCUS_PRESETS, type FocusMode } from '@/contexts/FocusContext';
import { focusService } from '@/services/db';
import { useAsync, todayISO, daysAgoISO } from '@/hooks/useAsync';
import { AreaChart, Area, XAxis, YAxis, Tooltip as ChartTooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

const fmt = (s: number) =>
  `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export function FocusPage() {
  const timer = useFocusTimer();
  const sessionsQuery = useAsync<import('@/types').FocusSession[]>(() => focusService.listSessions(daysAgoISO(27)), []);
  const [customInput, setCustomInput] = useState('');
  const [completing, setCompleting] = useState(false);

  // refresh history when a session is saved anywhere in the app
  useEffect(() => {
    const handler = () => sessionsQuery.refresh();
    window.addEventListener('nexus-focus-saved', handler);
    return () => window.removeEventListener('nexus-focus-saved', handler);
  }, [sessionsQuery]);

  const sessions = sessionsQuery.data ?? [];
  const today = todayISO();
  const totalMinutes = sessions.reduce((a, s) => a + s.duration_minutes, 0);
  const todayMinutes = sessions.filter((s) => s.session_date === today).reduce((a, s) => a + s.duration_minutes, 0);
  const chartData = [...Array(7)].map((_, i) => {
    const d = daysAgoISO(6 - i);
    return {
      day: new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short' }),
      minutes: sessions.filter((s) => s.session_date === d).reduce((a, s) => a + s.duration_minutes, 0),
    };
  });

  const applyCustom = () => {
    const m = Number(customInput);
    if (!customInput.trim() || Number.isNaN(m) || m < 1 || m > 180) {
      toast.error('Enter a duration between 1 and 180 minutes.');
      return;
    }
    timer.setCustomMinutes(m);
    toast.success(`Timer set to ${m} minutes`);
  };

  const handleComplete = async () => {
    setCompleting(true);
    await timer.complete();
    setCompleting(false);
    sessionsQuery.refresh();
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* Timer card */}
      <Card className="border-border/60 bg-card lg:col-span-1">
        <CardHeader><CardTitle className="text-base">Focus timer</CardTitle></CardHeader>
        <CardContent className="space-y-5">
          <Tabs value={timer.mode} onValueChange={(v) => timer.setMode(v as FocusMode)}>
            <TabsList className="w-full">
              <TabsTrigger value="focus" className="flex-1 text-xs">Focus</TabsTrigger>
              <TabsTrigger value="short_break" className="flex-1 text-xs">Short</TabsTrigger>
              <TabsTrigger value="long_break" className="flex-1 text-xs">Long</TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="text-center">
            <p className={`font-mono text-5xl font-bold tabular-nums tracking-tight ${timer.running ? 'text-primary' : ''}`}>
              {fmt(timer.remaining)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {timer.running ? timer.mode === 'focus' ? 'Deep work in progress' : 'On break' : `${FOCUS_PRESETS[timer.mode].label}${timer.customMinutes ? ` — custom ${timer.customMinutes}m` : ''}`}
            </p>
          </div>

          <div className="flex gap-2">
            {timer.running ? (
              <Button variant="outline" className="flex-1 gap-1.5" onClick={timer.pause}><Pause className="h-4 w-4" /> Pause</Button>
            ) : (
              <Button className="flex-1 gap-1.5" onClick={timer.remaining > 0 && timer.remaining < FOCUS_PRESETS[timer.mode].minutes * 60 * (timer.customMinutes ?? 1) ? timer.resume : timer.start}>
                <Play className="h-4 w-4" /> {timer.remaining < (timer.customMinutes ?? FOCUS_PRESETS[timer.mode].minutes) * 60 && timer.remaining > 0 ? 'Resume' : 'Start'}
              </Button>
            )}
            <Button variant="outline" className="gap-1.5" onClick={timer.reset} aria-label="Reset"><RotateCcw className="h-4 w-4" /></Button>
          </div>
          <Button variant="ghost" className="w-full gap-1.5 text-success" onClick={() => void handleComplete()} disabled={completing || timer.remaining === (timer.customMinutes ?? FOCUS_PRESETS[timer.mode].minutes) * 60}>
            <CheckCircle2 className="h-4 w-4" /> Complete session early
          </Button>

          <div className="space-y-1.5 border-t border-border/60 pt-4">
            <Label htmlFor="custom-min">Custom duration (minutes)</Label>
            <div className="flex gap-2">
              <Input id="custom-min" type="number" min="1" max="180" value={customInput} onChange={(e) => setCustomInput(e.target.value)} placeholder="e.g. 45" />
              <Button variant="outline" onClick={applyCustom}>Set</Button>
            </div>
            {timer.customMinutes && <p className="text-xs text-muted-foreground">Custom {timer.customMinutes}m active. <button className="text-primary hover:underline" onClick={() => { timer.setCustomMinutes(null); toast.success('Back to presets'); }}>Reset to preset</button></p>}
          </div>
        </CardContent>
      </Card>

      {/* History */}
      <div className="space-y-6 lg:col-span-2">
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Total focus time', value: `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m`, icon: Timer },
            { label: 'Sessions completed', value: sessions.length, icon: CheckCircle2 },
            { label: 'Today', value: `${todayMinutes}m`, icon: Flame },
          ].map(({ label, value, icon: Icon }) => (
            <Card key={label} className="border-border/60 bg-card">
              <CardContent className="flex items-center gap-3 p-4">
                <Icon className="h-5 w-5 shrink-0 text-primary" />
                <div className="min-w-0">
                  <p className="truncate text-xs text-muted-foreground">{label}</p>
                  <p className="text-lg font-bold">{value}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="border-border/60 bg-card">
          <CardHeader><CardTitle className="text-base">Focus minutes — last 7 days</CardTitle></CardHeader>
          <CardContent>
            {sessionsQuery.loading ? (
              <Skeleton className="h-52 w-full rounded-xl" />
            ) : sessions.length === 0 ? (
              <div className="flex h-52 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border text-center">
                <Clock className="h-7 w-7 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">Completed focus sessions will chart here.</p>
                <p className="text-xs text-muted-foreground">Start the timer and complete a session to see your first entry.</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="gFocus" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="day" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} width={32} />
                  <ChartTooltip contentStyle={{ backgroundColor: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: 8 }} formatter={(v) => [`${v} min`, 'Focus']} />
                  <Area type="monotone" dataKey="minutes" stroke="hsl(var(--chart-1))" fill="url(#gFocus)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {sessions.length > 0 && (
          <Card className="border-border/60 bg-card">
            <CardHeader><CardTitle className="text-base">Recent sessions</CardTitle></CardHeader>
            <CardContent className="space-y-1.5">
              {sessions.slice(0, 8).map((s) => (
                <div key={s.id} className="flex items-center justify-between rounded-lg border border-border/60 px-3 py-2 text-sm">
                  <span className="text-muted-foreground">{s.session_date}</span>
                  <Badge variant="outline" className="gap-1 text-xs"><Timer className="h-3 w-3" /> {s.duration_minutes} min</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
