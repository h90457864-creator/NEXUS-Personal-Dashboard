import { AddTask, AddNote, CreateGoal, StartFocus } from './QuickActionButtons';
import { Card, CardContent } from '@/components/ui/card';

export function WelcomeSection({ displayName }: { displayName: string }) {
  const hour = new Date().getHours();
  const greeting =
    hour < 5 ? 'Good night' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const dateStr = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <Card className="glass overflow-hidden border-none">
      <CardContent className="relative flex flex-col gap-6 p-6 sm:p-8 md:flex-row md:items-center md:justify-between">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-primary/15 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-secondary/10 blur-3xl"
        />
        <div className="relative">
          <p className="text-sm font-medium text-primary">{greeting},</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{displayName}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {dateStr} — one step at a time is all it takes.
          </p>
        </div>
        <div className="relative grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <AddTask />
          <AddNote />
          <CreateGoal />
          <StartFocus />
        </div>
      </CardContent>
    </Card>
  );
}
