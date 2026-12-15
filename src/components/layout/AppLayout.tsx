import { useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useTheme } from '@/contexts/ThemeContext';
import { PAGE_META } from '@/components/navigation/navItems';
import { Sidebar } from '@/components/navigation/Sidebar';
import { TopBar } from '@/components/navigation/TopBar';
import { MobileNav } from '@/components/navigation/MobileNav';

const COLLAPSE_KEY = 'nexus-sidebar-collapsed';

export function AppLayout({ children }: { children: ReactNode }) {
  const { theme } = useTheme();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(
    () => window.localStorage.getItem(COLLAPSE_KEY) === '1'
  );

  useEffect(() => {
    window.localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0');
  }, [collapsed]);

  const meta = PAGE_META[location.pathname];
  const title = meta?.title ?? 'NEXUS';

  return (
    <div className={theme}>
      <div className="ambient-bg min-h-screen">
        <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((v) => !v)} />
        <div
          className={`flex min-h-screen flex-col transition-[padding] duration-200 ${
            collapsed ? 'md:pl-[72px]' : 'md:pl-64'
          }`}
        >
          <TopBar onMenuClick={() => undefined} />
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-24 sm:px-6 md:pb-10">
            <div key={location.pathname} className="animate-fade-up">
              <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
              {meta?.subtitle && <p className="mt-0.5 text-sm text-muted-foreground">{meta.subtitle}</p>}
              <div className="mt-6">{children}</div>
            </div>
          </main>
        </div>
        <MobileNav />
      </div>
    </div>
  );
}
