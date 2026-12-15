import { GraduationCap } from 'lucide-react';

export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="ambient-bg relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-8">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-96 w-[42rem] max-w-full -translate-x-1/2 rounded-full bg-primary/15 blur-3xl"
      />
      <div className="relative z-10 w-full max-w-md animate-fade-up">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-secondary glow-primary">
            <GraduationCap className="h-7 w-7 text-white" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">
            NE<span className="text-gradient">X</span>US
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">One Mind. One System. Total Control.</p>
        </div>
        <div className="glass rounded-2xl p-6 shadow-xl sm:p-8">{children}</div>
      </div>
    </div>
  );
}
