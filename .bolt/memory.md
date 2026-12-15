# Project memory

## Product intent & audience

- NEXUS: a premium "personal operating system" (productivity suite), built in phases. Phase 1 = foundation: auth, profiles, dashboard shell, settings, navigation.
- Phase 2+ modules (AI Assistant, Tasks, Study Hub, Goals, Habits, Notes, Projects, Finance, Analytics) are intentionally not implemented; UI marks them as "coming soon".
- Hard quality bar: no fake data, no invented stats, no dead buttons, no pretending operations succeeded.

## Brand personality & voice

- Premium, confident, honest; "check your inbox" style truthful states rather than fake success.
- Visual identity: premium technology / futuristic AI productivity — Linear-like cleanliness, sophisticated minimalism.

## Visual design & UX direction

- **Midnight Aurora theme** (global redesign applied over the original orange/brown; a final sweep confirmed zero orange/amber/brown traces).
- Dark tokens: bg `#080B14`, sidebar `#0B1020`, card `#111827`, elevated `#182238`, primary `#8B5CF6` (hover `#7C3AED`), secondary `#22D3EE`, text `#F8FAFC`/`#94A3B8`/`#64748B`, border `#263247`, success `#34D399`, warning `#FBBF24`, danger `#FB7185`.
- Light tokens: bg `#F5F7FC`, surface `#FFFFFF`, elevated `#F8FAFC`, text `#0F172A`/`#64748B`, border `#E2E8F0`, primary `#7C3AED`, secondary `#0891B2`. Dark mode default; toggle in top bar; preference persisted to profile.
- All colors flow from centralized CSS-variable tokens consumed by shadcn components — no hardcoded page-level colors (a one-off hardcoded auth-card color was removed in favor of tokens).
- Sidebar: deep navy, thin right border, violet active indicator + glow, violet-tinted hovers, muted icons. Top bar, mobile drawer, and 5-item bottom nav match.
- Buttons: primary = violet with violet hover glow; secondary = dark slate + border; ghost = transparent with violet hover.
- Dashboard: welcome section with subtle violet/cyan glow orbs; stat cards dark slate, thin borders, violet/cyan icon accents, violet shadow on hover; dynamic greeting from signed-in user's display name and local time (no hardcoded text).
- Charts carry violet/cyan chart tokens so future Phase 2 analytics match automatically. "Coming soon" badges use violet tint (not amber). Semantic warning color reserved for warnings only.
- Nav: collapsible desktop sidebar; ⌘K global search and notifications panel with honest empty states (search covers real sections only).

## Decisions, constraints & rationale

- Stack: Vite + React + TypeScript, Tailwind, shadcn/ui, lucide-react icons; React Router for routing; no extra UI/icon packages.
- Supabase auth fully wired: signup, login, logout, forgot/reset password, protected routes, persistent sessions, email-confirmation-aware messaging, AuthContext.
- Database: `profiles` table (FK to auth.users; display_name, nullable avatar_url, timezone default Asia/Kolkata, theme, timestamps). RLS with four owner-only policies (`auth.uid() = id`); trigger auto-creates profile at signup; default anon grants revoked. No service-role key in frontend; secrets via env only.
- Avatar uploads deferred to Phase 2 (needs Storage). Settings: Profile / Preferences (timezone, theme, notifications) / Account (logout with confirmation dialog).
- Redesign constraint honored: visual-only changes; no logic, routes, pages, or DB modifications. Quick actions (Add Task/Note/Goal/Start Focus) still clearly signal Phase 2.
- No GitHub connection; source stays in workspace for manual upload.
- Build + type-check pass after redesign; in-app click-through of signup→login→dashboard still not verified in-session — flag for preview and report honestly.

## Open questions & assumptions

- Email confirmation setting in the user's Supabase project unconfirmed (code handles both).
- Supabase credentials assumed present via environment; if missing, exact setup steps must be explained, never invented.
- Phase 2 priorities: tasks/notes/goals tables (same owner-scoped RLS pattern), avatar Storage uploads, live dashboard data replacing empty states, real search, Recharts analytics using the new chart tokens.