import { PanelLeftClose, PanelLeftOpen, Plus, Settings } from 'lucide-react';
import { Suspense } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { BackgroundBlobs } from '@/components/decor/BackgroundBlobs';
import { BouncingCellLoader } from '@/components/decor/BouncingCellLoader';
import { EncouragementButton } from '@/components/decor/EncouragementButton';
import { SyncChip } from '@/components/decor/SyncChip';
import { SquishySelly } from '@/components/mascot/SquishySelly';
import { t } from '@/copy/id';
import { tone } from '@/lib/colors';
import { useUi } from '@/store/ui';
import { NAV } from './nav';

function Brand({ showName = true }: { showName?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <SquishySelly size={40} />
      <Link to="/" className="rounded-full font-heading text-2xl font-semibold">
        <span className={showName ? '' : 'sr-only'}>{t.app.name}</span>
      </Link>
    </div>
  );
}

function Sidebar() {
  const collapsed = useUi((s) => s.sidebarCollapsed);
  const toggle = useUi((s) => s.toggleSidebar);
  const Toggle = collapsed ? PanelLeftOpen : PanelLeftClose;
  return (
    <aside className="sticky top-0 hidden h-dvh p-3 md:block">
      <nav
        aria-label={t.nav.main}
        className={`sticker flex h-full flex-col gap-1 rounded-card bg-card p-3 transition-[width] duration-200 ${collapsed ? 'w-[76px]' : 'w-60'}`}
      >
        <div className="mb-3 px-1">
          <Brand showName={!collapsed} />
        </div>
        {NAV.map(({ to, label, icon: Icon, color, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            title={collapsed ? label : undefined}
            style={tone(color)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-full border-2 px-3.5 py-2.5 font-heading text-lg font-medium transition-colors ${
                isActive
                  ? 'border-line bg-(--c) text-ink shadow-[3px_3px_0_0_var(--color-line)]'
                  : 'border-transparent hover:bg-(--c)/30'
              }`
            }
          >
            <Icon className="size-6 shrink-0" aria-hidden />
            <span className={collapsed ? 'sr-only' : ''}>{label}</span>
          </NavLink>
        ))}
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? t.nav.expand : t.nav.collapse}
          className="mt-auto grid size-11 place-items-center rounded-full border-2 border-transparent hover:bg-grape/30"
        >
          <Toggle className="size-6" aria-hidden />
        </button>
      </nav>
    </aside>
  );
}

function BottomTabs() {
  // Settings lives in the top bar on mobile, so only the first four destinations get a tab.
  const tabs = NAV.slice(0, 4).map(({ to, label, icon: Icon, color, end }) => (
    <NavLink
      key={to}
      to={to}
      end={end}
      style={tone(color)}
      className={({ isActive }) =>
        `flex flex-1 flex-col items-center gap-0.5 rounded-full px-1 py-1.5 text-xs font-bold transition-colors ${
          isActive ? 'bg-(--c) text-ink' : 'text-fg'
        }`
      }
    >
      <Icon className="size-6" aria-hidden />
      {label}
    </NavLink>
  ));
  return (
    <nav
      aria-label={t.nav.bottom}
      className="fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden"
    >
      <div className="sticker flex items-center gap-1 rounded-full bg-card px-2 py-1.5">
        {tabs.slice(0, 2)}
        <button
          type="button"
          onClick={() => useUi.getState().setQuickAddOpen(true)}
          aria-label={t.nav.add}
          className="-mt-8 grid size-14 shrink-0 place-items-center rounded-full border-2 border-line bg-grape text-ink shadow-[3px_3px_0_0_var(--color-line)] transition-transform active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
        >
          <Plus className="size-7" strokeWidth={3} aria-hidden />
        </button>
        {tabs.slice(2)}
      </div>
    </nav>
  );
}

export function AppShell() {
  const { pathname } = useLocation();
  return (
    <div className="relative min-h-dvh">
      <BackgroundBlobs />
      <div className="relative z-10 flex min-h-dvh">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="hidden items-center justify-end gap-3 px-8 pt-6 md:flex">
            <SyncChip />
            <EncouragementButton />
          </div>
          <header className="flex items-center justify-between gap-2 px-4 pt-4 md:hidden">
            <Brand />
            <SyncChip />
            <EncouragementButton />
            <Link
              to="/pengaturan"
              aria-label={t.nav.settings}
              className="sticker grid size-11 place-items-center rounded-full bg-card"
            >
              <Settings className="size-6" aria-hidden />
            </Link>
          </header>
          <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-6 md:px-8 md:pb-10 md:pt-10">
            <div key={pathname} className="page-in">
              <Suspense fallback={<BouncingCellLoader />}>
                <Outlet />
              </Suspense>
            </div>
          </main>
        </div>
      </div>
      <BottomTabs />
    </div>
  );
}
