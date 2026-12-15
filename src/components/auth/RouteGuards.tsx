import { Navigate } from 'react-router-dom';
import { GraduationCap } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabaseConfigured } from '@/lib/supabase';

function SetupRequired() {
  return (
    <div className="ambient-bg flex min-h-screen items-center justify-center bg-background px-4">
      <div className="glass w-full max-w-md rounded-2xl p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-secondary glow-primary">
          <GraduationCap className="h-6 w-6 text-white" />
        </div>
        <h1 className="text-lg font-semibold">Finishing setup</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          NEXUS isn't connected to its database yet. The dev server needs a restart so it
          can pick up the connection settings in the project's <code>.env</code> file.
        </p>
      </div>
    </div>
  );
}

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth();

  if (!supabaseConfigured) return <SetupRequired />;

  if (loading) {
    return (
      <div className="ambient-bg flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-border border-t-primary" />
          <p className="text-sm text-muted-foreground">Loading your system...</p>
        </div>
      </div>
    );
  }

  if (!session) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export function PublicOnlyRoute({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth();

  if (!supabaseConfigured) return <SetupRequired />;

  if (loading) {
    return (
      <div className="ambient-bg flex min-h-screen items-center justify-center bg-background">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-border border-t-primary" />
      </div>
    );
  }

  if (session) return <Navigate to="/" replace />;
  return <>{children}</>;
}
