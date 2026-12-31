import { useState } from 'react';
import { Users, Tag, CalendarX, Calendar, LayoutGrid, PanelLeft, FileBarChart2, ChevronDown, UserCheck, LockKeyhole, type LucideIcon } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useScheduleData } from '@/hooks/useScheduleData';
import ScheduleGrid from '@/components/ScheduleGrid';
import EmployeesPanel from '@/components/EmployeesPanel';
import TaskTypesPanel from '@/components/TaskTypesPanel';
import HolidaysPanel from '@/components/HolidaysPanel';
import LeavePanel from '@/components/LeavePanel';
import ReportPanel from '@/components/ReportPanel';
import TaskFrequencyPanel from '@/components/TaskFrequencyPanel';
import AttendancePanel from '@/components/AttendancePanel';
import AuthDialog from '@/components/AuthDialog';
import EditorManager from '@/components/EditorManager';
import { useAppAccess } from '@/hooks/useAppAccess';
import type { TabKey } from '@/types';
import { PLANNER_START_DATE } from '@/config/planner';

const NAV_GROUPS: { label: string; items: { key: TabKey; label: string; caption: string; icon: LucideIcon }[] }[] = [
  { label: 'Daily operations', items: [
    { key: 'schedule', label: 'Assignment plan', caption: 'Planning desk', icon: LayoutGrid },
    { key: 'employees', label: 'Staff roster', caption: 'People & coverage', icon: Users },
  ] },
  { label: 'Availability', items: [
    { key: 'leave', label: 'Leave & training', caption: 'Staff availability', icon: Calendar },
    { key: 'holidays', label: 'Holidays', caption: 'Calendar exceptions', icon: CalendarX },
    { key: 'attendance', label: 'Attendance', caption: 'Monthly leave & attendance', icon: UserCheck },
  ] },
  { label: 'Planning setup', items: [
    { key: 'tasks', label: 'Rules & calls', caption: 'Work types', icon: Tag },
    { key: 'frequency', label: 'Task frequency', caption: 'Weekly & monthly matrix', icon: FileBarChart2 },
  ] },
  { label: 'Insights', items: [
    { key: 'reports', label: 'Reports', caption: 'Saved assignments', icon: FileBarChart2 },
  ] },
];
const NAV_ITEMS = NAV_GROUPS.flatMap(group => group.items);

export default function App() {
  const [tab, setTab] = useState<TabKey>('schedule');
  const [openNavGroup, setOpenNavGroup] = useState<string | null>(null);
  const [showAuthDialog, setShowAuthDialog] = useState(false);
  const [showEditorManager, setShowEditorManager] = useState(false);
  const { email, role, canEdit, authLoading, signOut } = useAppAccess(isSupabaseConfigured);
  const rangeStart = new Date(`${PLANNER_START_DATE}T00:00:00`);

  const { employees, taskTypes, leaveEntries, holidays, workingWeekendDays, assignments, callPlans, loading, error, refetch } =
    useScheduleData(rangeStart);

  const activeNav = NAV_ITEMS.find(item => item.key === tab) ?? NAV_ITEMS[0];

  if (!isSupabaseConfigured) {
    return (
      <main className="min-h-screen bg-[#f4f2ed] px-4 py-12 text-[#20252b]">
        <section className="mx-auto max-w-2xl rounded-2xl border border-[#e5ded4] bg-[#fffdfa] p-6 shadow-sm sm:p-9">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#e56f61]">Setup required</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">Connect the Supabase database</h1>
          <p className="mt-3 text-sm leading-6 text-[#62696e]">
            The site is deployed, but its database connection is not configured. Add these two values in the Vercel project’s Environment Variables for Production (and Preview if needed), then redeploy:
          </p>
          <ul className="mt-4 space-y-2 font-mono text-sm text-[#343b40]">
            <li>VITE_SUPABASE_URL</li>
            <li>VITE_SUPABASE_ANON_KEY</li>
          </ul>
          <p className="mt-5 text-sm leading-5 text-[#596770]">
            Also apply the SQL migrations in <code>supabase/migrations</code> to the matching Supabase project. Setup details are in the repository README.
          </p>
        </section>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f2ed] text-[#20252b]">
      <header className="min-h-16 bg-[#252525] text-white flex items-center justify-between px-3 py-3 sm:px-6 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#1b2534] border border-white/10 flex items-center justify-center">
            <div className="relative w-4 h-4">
              <span className="absolute top-0 left-0 w-3 h-1 rounded-full bg-[#fa7768]" />
              <span className="absolute bottom-0 right-0 w-3 h-2 rounded-sm bg-[#617cbd]" />
            </div>
          </div>
          <div className="min-w-0">
            <h1 className="font-bold text-sm sm:text-base tracking-tight truncate">Staff Assignment Planner</h1>
          </div>
        </div>
        <div className="ml-3 flex shrink-0 items-center gap-2">
          {role === 'admin' && <button onClick={() => setShowEditorManager(true)} className="inline-flex rounded-lg border border-white/15 px-2.5 py-2 text-xs font-semibold text-white/90 hover:bg-white/10">Manage editors</button>}
          {canEdit ? <><span className="hidden max-w-48 truncate text-xs text-white/65 md:inline">{email}</span><button onClick={() => void signOut()} className="rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15">Sign out</button></> : email ? <><span className="hidden max-w-48 truncate text-xs text-white/65 md:inline">View only · {email}</span><button onClick={() => void signOut()} className="rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15">Sign out</button></> : <button onClick={() => setShowAuthDialog(true)} disabled={authLoading} className="inline-flex items-center gap-2 rounded-xl bg-[#f26f5d] px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-black/20 ring-1 ring-white/25 transition hover:bg-[#ff806e] focus:outline-none focus:ring-2 focus:ring-white disabled:cursor-wait disabled:opacity-60">{!authLoading && <LockKeyhole size={16} strokeWidth={2.5} />}{authLoading ? 'Loading…' : 'Editor Sign in'}</button>}
        </div>
      </header>

      <div className="flex min-h-[calc(100vh-4rem)]">
        <aside className="hidden lg:flex w-[218px] bg-[#1a2533] text-white flex-col flex-shrink-0">
          <div className="p-5 pb-4 border-b border-white/10">
            <div className="flex items-center gap-2 text-sm uppercase tracking-[0.18em] text-[#93a0b4] font-semibold">
              <PanelLeft size={12} /> Workspace
            </div>
            <p className="mt-2 text-sm text-white/60">Staff planning & coverage</p>
          </div>
          <nav className="px-3 py-2 space-y-3">
            {NAV_GROUPS.map(group => (
              <div key={group.label}>
                <button type="button" onClick={() => setOpenNavGroup(openNavGroup === group.label ? null : group.label)} aria-expanded={openNavGroup === group.label}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-md text-left text-[10px] font-bold uppercase tracking-[0.16em] text-[#93a0b4] hover:bg-white/5 hover:text-white transition-colors">
                  <span>{group.label}</span>
                  <ChevronDown size={14} className={`transition-transform ${openNavGroup === group.label ? 'rotate-180' : ''}`} />
                </button>
                {openNavGroup === group.label && <div className="space-y-1 pb-1">
                  {group.items.map(item => {
                    const Icon = item.icon;
                    const selected = item.key === tab;
                    return (
                      <button key={item.key} onClick={() => { setTab(item.key); setOpenNavGroup(group.label); }} aria-current={selected ? 'page' : undefined}
                        className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-all ${selected ? 'bg-[#2c3a4e] text-white shadow-inner' : 'text-[#9eabba] hover:bg-white/5 hover:text-white'}`}>
                        <span className={`w-7 h-7 shrink-0 rounded-md flex items-center justify-center ${selected ? 'bg-[#42536c] text-[#f57e70]' : 'bg-white/5 text-[#9eabba]'}`}><Icon size={14} /></span>
                        <span className="min-w-0"><span className="block text-sm font-semibold truncate">{item.label}</span><span className="block text-xs text-white/55 mt-0.5 truncate">{item.caption}</span></span>
                      </button>
                    );
                  })}
                </div>}
              </div>
            ))}
          </nav>
        </aside>

        <main className="flex-1 min-w-0 overflow-x-hidden">
          <div className="lg:hidden bg-[#1a2533] px-3 py-2">
            <label htmlFor="mobile-navigation" className="sr-only">Choose a section</label>
            <select id="mobile-navigation" value={tab} onChange={event => setTab(event.target.value as TabKey)} className="w-full rounded-lg border border-white/10 bg-[#253246] px-3 py-2.5 text-sm font-medium text-white outline-none focus:ring-2 focus:ring-[#617cbd]">
              {NAV_GROUPS.map(group => <optgroup key={group.label} label={group.label}>{group.items.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}</optgroup>)}
            </select>
          </div>
          <div className="px-3 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-7 max-w-[1500px] mx-auto">
            <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
              <div>
                <h2 className="mt-1 text-2xl sm:text-[30px] leading-tight tracking-[-0.03em] font-semibold text-[#20252b]">{activeNav.label}</h2>
              </div>
            </div>

            {error && <div className="mb-4 p-3 bg-[#fff0ed] border border-[#f6c7bd] rounded-lg text-sm text-[#a7463b]">We could not load the latest planning data. {error}</div>}

            {tab === 'schedule' && <ScheduleGrid employees={employees} taskTypes={taskTypes} leaveEntries={leaveEntries} holidays={holidays} workingWeekendDays={workingWeekendDays} assignments={assignments} callPlans={callPlans} loading={loading} onRefetch={refetch} canEdit={canEdit} />}
            {tab === 'leave' && <div className="overflow-y-auto"><LeavePanel employees={employees} leaveEntries={leaveEntries} holidays={holidays} workingWeekendDays={workingWeekendDays} onRefetch={refetch} canEdit={canEdit} /></div>}
            {tab === 'employees' && <div className="overflow-y-auto"><EmployeesPanel employees={employees} onRefetch={refetch} canEdit={canEdit} /></div>}
            {tab === 'tasks' && <div className="overflow-y-auto"><TaskTypesPanel taskTypes={taskTypes} onRefetch={refetch} canEdit={canEdit} /></div>}
            {tab === 'holidays' && <div className="overflow-y-auto"><HolidaysPanel holidays={holidays} workingWeekendDays={workingWeekendDays} onRefetch={refetch} canEdit={canEdit} /></div>}
            {tab === 'reports' && <div className="overflow-y-auto"><ReportPanel employees={employees} taskTypes={taskTypes} canEdit={canEdit} /></div>}
            {tab === 'frequency' && <TaskFrequencyPanel employees={employees} taskTypes={taskTypes} assignments={assignments} leaveEntries={leaveEntries} />}
            {tab === 'attendance' && <AttendancePanel employees={employees} leaveEntries={leaveEntries} canEdit={canEdit} />}
          </div>
        </main>
      </div>
      {showAuthDialog && <AuthDialog onClose={() => setShowAuthDialog(false)} />}
      {showEditorManager && role === 'admin' && <EditorManager onClose={() => setShowEditorManager(false)} />}
    </div>
  );
}
