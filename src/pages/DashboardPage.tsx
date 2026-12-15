import { useAuth } from '@/contexts/AuthContext';
import { WelcomeSection } from '@/components/dashboard/WelcomeSection';
import { StatCards } from '@/components/dashboard/StatCards';
import { TodaysFocus } from '@/components/dashboard/TodaysFocus';
import { ProductivityOverview } from '@/components/dashboard/ProductivityOverview';

export function DashboardPage() {
  const { profile } = useAuth();

  return (
    <div className="space-y-6">
      <WelcomeSection displayName={profile?.display_name || 'there'} />
      <StatCards />
      <div className="grid gap-6 lg:grid-cols-2">
        <TodaysFocus />
        <ProductivityOverview />
      </div>
    </div>
  );
}
