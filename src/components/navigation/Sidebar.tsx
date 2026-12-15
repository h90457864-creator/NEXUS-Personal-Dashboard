import { NavLink } from 'react-router-dom';
import { GraduationCap, PanelLeftClose } from 'lucide-react';
import { NAV_ITEMS } from './navItems';

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  return (
    <aside
      className={`fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-border bg-sidebar backdrop-blur-xl transition-[width] duration-200 md:flex ${
        collapsed ? 'w-[72px]' : 'w-64'
      }`}
    >
      <div className={`flex h-16 items-center gap-2.5 px-4 ${collapsed && 'justify-center px-0'}`}>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-secondary glow-primary">
          <GraduationCap className="h-5 w-5 text-white" />
        </div>
        {!collapsed && (
          <span className="text-lg font-bold tracking-tight">
            NE<span className="text-gradient">X</span>US
          </span>
        )}
      </div>

      <nav className="mt-2 flex-1 space-y-1 overflow-y-auto no-scrollbar px-3 py-2">
        {NAV_ITEMS.map(({ label, to, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            title={collapsed ? label : undefined}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-primary/15 text-primary'
                  : 'text-muted-foreground hover:bg-primary/10 hover:text-foreground'
              } ${collapsed && 'justify-center px-0'}`
            }
          >
            {({ isActive }) => (
              <>
                <Icon className={`h-[18px] w-[18px] shrink-0 ${isActive && 'drop-shadow-[0_0_6px_hsl(var(--primary)/0.7)]'}`} />
                {!collapsed && <span className="truncate">{label}</span>}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-border p-3">
        <button
          onClick={onToggle}
          className="flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <PanelLeftClose className={`h-4 w-4 transition-transform duration-200 ${collapsed && 'rotate-180'}`} />
          {!collapsed && 'Collapse'}
        </button>
      </div>
    </aside>
  );
}
