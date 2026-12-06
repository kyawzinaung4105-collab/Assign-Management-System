import { useEffect, useState } from 'react';
import { Users, Tag, CalendarX, Calendar, LayoutGrid, Settings2, PanelLeft, Clock3, CircleHelp, FileBarChart2, FileSpreadsheet, type LucideIcon } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useScheduleData } from '@/hooks/useScheduleData';
import { addDays } from '@/utils/dateUtils';
import ScheduleGrid from '@/components/ScheduleGrid';
import EmployeesPanel from '@/components/EmployeesPanel';
import TaskTypesPanel from '@/components/TaskTypesPanel';
import HolidaysPanel from '@/components/HolidaysPanel';
import LeavePanel from '@/components/LeavePanel';
import ReportPanel from '@/components/ReportPanel';
import ImportPanel from '@/components/ImportPanel';
import type { TabKey } from '@/types';
import { PLANNER_START_DATE } from '@/config/planner';

const NAV_ITEMS: { key: TabKey; label: string; caption: string; icon: LucideIcon }[] = [
  { key: 'schedule', label: 'Assignment plan', caption: 'Planning desk', icon: LayoutGrid },
  { key: 'employees', label: 'Staff roster', caption: 'People & coverage', icon: Users },
  { key: 'tasks', label: 'Rules & calls', caption: 'Work types', icon: Tag },
  { key: 'leave', label: 'Leave & training', caption: 'Availability', icon: Calendar },
  { key: 'holidays', label: 'Holidays', caption: 'Calendar exceptions', icon: CalendarX },
  { key: 'reports', label: 'Reports', caption: 'Saved assignments', icon: FileBarChart2 },
  { key: 'import', label: 'Import Excel', caption: 'Load history', icon: FileSpreadsheet },
];

export default function App() {
  const [tab, setTab] = useState<TabKey>('schedule');
  const [now, setNow] = useState(() => new Date());
  const rangeStart = new Date(Math.max(new Date().getTime(), new Date(`${PLANNER_START_DATE}T00:00:00`).getTime()));
  const rangeEnd = addDays(rangeStart, 90);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const { employees, taskTypes, leaveEntries, holidays, workingWeekendDays, assignments, callPlans, loading, error, refetch } =
    useScheduleData(rangeStart, rangeEnd);

  const activeNav = NAV_ITEMS.find(item => item.key === tab) ?? NAV_ITEMS[0];

  if (!isSupabaseConfigured) {
    return (
      <main className="min-h-screen bg-[#f4f2ed] px-4 py-12 text-[#20252b]">
        <section className="mx-auto max-w-2xl rounded-2xl border border-[#e5ded4] bg-[#fffdfa] p-6 shadow-sm sm:p-9">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#e56f61]">Setup required</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">Connect the Supabase database</h1>
          <p className="mt-3 text-sm leading-6 text-[#62696e]">
            The site is deployed, but its database connection is not configured. Add these two values in the Vercel project’s Environment Variables for Production (and Preview if needed), then redeploy:
          </p>
          <ul className="mt-4 space-y-2 font-mono text-sm text-[#343b40]">
            <li>VITE_SUPABASE_URL</li>
            <li>VITE_SUPABASE_ANON_KEY</li>
          </ul>
          <p className="mt-5 text-xs leading-5 text-[#8b8d8c]">
            Also apply the SQL migrations in <code>supabase/migrations</code> to the matching Supabase project. Setup details are in the repository README.
          </p>
        </section>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f2ed] text-[#20252b]">
      <header className="h-16 bg-[#252525] text-white flex items-center justify-between px-4 sm:px-6 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#1b2534] border border-white/10 flex items-center justify-center">
            <div className="relative w-4 h-4">
              <span className="absolute top-0 left-0 w-3 h-1 rounded-full bg-[#fa7768]" />
              <span className="absolute bottom-0 right-0 w-3 h-2 rounded-sm bg-[#617cbd]" />
            </div>
          </div>
          <div className="min-w-0">
            <h1 className="font-bold text-sm sm:text-base tracking-tight truncate">Staff Assignment Planner</h1>
            <p className="text-[11px] text-white/50 flex items-center gap-1.5"><span>Not published</span><span>•</span><Clock3 size={10} />{now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</p>
          </div>
        </div>
        <button className="bg-[#faf9f6] text-[#252525] px-3.5 py-2 rounded-lg text-sm font-semibold shadow-sm hover:bg-white transition-colors">
          Publish
        </button>
      </header>

      <div className="flex min-h-[calc(100vh-4rem)]">
        <aside className="hidden lg:flex w-[218px] bg-[#1a2533] text-white flex-col flex-shrink-0">
          <div className="p-5 pb-4 border-b border-white/10">
            <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-[#93a0b4] font-semibold">
              <PanelLeft size={12} /> Operations
            </div>
            <p className="mt-2 text-xs text-white/45">Daily workload control</p>
          </div>
          <nav className="p-3 space-y-1">
            {NAV_ITEMS.map(item => {
              const Icon = item.icon;
              const selected = item.key === tab;
              return (
                <button key={item.key} onClick={() => setTab(item.key)}
                  className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-left transition-all ${selected ? 'bg-[#2c3a4e] text-white shadow-inner' : 'text-[#9eabba] hover:bg-white/5 hover:text-white'}`}>
                  <span className={`w-7 h-7 rounded-md flex items-center justify-center ${selected ? 'bg-[#42536c] text-[#f57e70]' : 'bg-white/5 text-[#9eabba]'}`}><Icon size={14} /></span>
                  <span className="min-w-0"><span className="block text-xs font-semibold truncate">{item.label}</span><span className="block text-[10px] text-white/40 mt-0.5 truncate">{item.caption}</span></span>
                </button>
              );
            })}
          </nav>
          <div className="mt-auto p-4 space-y-2 text-[11px] text-[#8491a4] border-t border-white/10">
            <div className="flex items-center gap-2"><Settings2 size={13} /> Planner settings</div>
            <div className="flex items-center gap-2"><CircleHelp size={13} /> How assignment works</div>
          </div>
        </aside>

        <main className="flex-1 min-w-0 overflow-hidden">
          <div className="lg:hidden flex gap-1 overflow-x-auto bg-[#1a2533] px-3 py-2">
            {NAV_ITEMS.map(item => { const Icon = item.icon; return <button key={item.key} onClick={() => setTab(item.key)} className={`flex items-center gap-2 whitespace-nowrap px-3 py-2 rounded-md text-xs font-medium ${tab === item.key ? 'bg-[#42536c] text-white' : 'text-[#a9b3c1]'}`}><Icon size={13} />{item.label}</button>; })}
          </div>
          <div className="px-4 py-5 sm:px-6 lg:px-8 lg:py-7 max-w-[1500px] mx-auto">
            <div className="flex items-end justify-between mb-5">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#9b8879] font-bold">Operations / {rangeStart.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</p>
                <h2 className="mt-1 text-2xl sm:text-[30px] leading-tight tracking-[-0.03em] font-semibold text-[#20252b]">{activeNav.label}</h2>
              </div>
              {tab !== 'schedule' && <p className="hidden sm:block text-xs text-[#8c8984]">Manage the details behind your daily plan</p>}
            </div>

            {error && <div className="mb-4 p-3 bg-[#fff0ed] border border-[#f6c7bd] rounded-lg text-sm text-[#a7463b]">We could not load the latest planning data. {error}</div>}

            {tab === 'schedule' && <ScheduleGrid employees={employees} taskTypes={taskTypes} leaveEntries={leaveEntries} holidays={holidays} workingWeekendDays={workingWeekendDays} assignments={assignments} callPlans={callPlans} loading={loading} onRefetch={refetch} />}
            {tab === 'leave' && <div className="overflow-y-auto"><LeavePanel employees={employees} leaveEntries={leaveEntries} onRefetch={refetch} /></div>}
            {tab === 'employees' && <div className="overflow-y-auto"><EmployeesPanel employees={employees} onRefetch={refetch} /></div>}
            {tab === 'tasks' && <div className="overflow-y-auto"><TaskTypesPanel taskTypes={taskTypes} onRefetch={refetch} /></div>}
            {tab === 'holidays' && <div className="overflow-y-auto"><HolidaysPanel holidays={holidays} workingWeekendDays={workingWeekendDays} onRefetch={refetch} /></div>}
            {tab === 'reports' && <div className="overflow-y-auto"><ReportPanel employees={employees} taskTypes={taskTypes} /></div>}
            {tab === 'import' && <div className="overflow-y-auto"><ImportPanel employees={employees} taskTypes={taskTypes} onRefetch={refetch} /></div>}
          </div>
        </main>
      </div>
    </div>
  );
}
