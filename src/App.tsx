import { useState } from 'react';
import { Users, Tag, CalendarX, Calendar, LayoutGrid, PanelLeft, FileBarChart2, type LucideIcon } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useScheduleData } from '@/hooks/useScheduleData';
import ScheduleGrid from '@/components/ScheduleGrid';
import LogicGuide from '@/components/LogicGuide';
import EmployeesPanel from '@/components/EmployeesPanel';
import TaskTypesPanel from '@/components/TaskTypesPanel';
import HolidaysPanel from '@/components/HolidaysPanel';
import LeavePanel from '@/components/LeavePanel';
import ReportPanel from '@/components/ReportPanel';
import TaskFrequencyPanel from '@/components/TaskFrequencyPanel';
import type { TabKey } from '@/types';
import { PLANNER_START_DATE } from '@/config/planner';
import { formatMonthYearMy } from '@/utils/locale';

const NAV_ITEMS: { key: TabKey; label: string; caption: string; icon: LucideIcon }[] = [
  { key: 'schedule', label: 'တာဝန်ခွဲဝေမှုအစီအစဉ်', caption: 'အစီအစဉ်ရေးဆွဲရန်', icon: LayoutGrid },
  { key: 'employees', label: 'ဝန်ထမ်းစာရင်း', caption: 'ဝန်ထမ်းနှင့် တာဝန်ခွဲဝေမှု', icon: Users },
  { key: 'tasks', label: 'အလုပ်အမျိုးအစားနှင့် ခေါ်ဆိုမှု', caption: 'လုပ်ငန်းအမျိုးအစားများ', icon: Tag },
  { key: 'leave', label: 'ခွင့်နှင့် သင်တန်း', caption: 'အားလပ်မှုအခြေအနေ', icon: Calendar },
  { key: 'holidays', label: 'ရုံးပိတ်ရက်များ', caption: 'ပြက္ခဒိန် ခြွင်းချက်များ', icon: CalendarX },
  { key: 'reports', label: 'အစီရင်ခံစာများ', caption: 'သိမ်းဆည်းထားသော တာဝန်များ', icon: FileBarChart2 },
  { key: 'frequency', label: 'တာဝန်အကြိမ်ရေ', caption: 'အပတ်စဉ်နှင့် လစဉ်စာရင်း', icon: FileBarChart2 },
];

export default function App() {
  const [tab, setTab] = useState<TabKey>('schedule');
  const rangeStart = new Date(`${PLANNER_START_DATE}T00:00:00`);

  const { employees, taskTypes, leaveEntries, holidays, workingWeekendDays, assignments, callPlans, loading, error, refetch } =
    useScheduleData(rangeStart);

  const activeNav = NAV_ITEMS.find(item => item.key === tab) ?? NAV_ITEMS[0];

  if (!isSupabaseConfigured) {
    return (
      <main className="min-h-screen bg-[#f4f2ed] px-4 py-12 text-[#20252b]">
        <section className="mx-auto max-w-2xl rounded-2xl border border-[#e5ded4] bg-[#fffdfa] p-6 shadow-sm sm:p-9">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#e56f61]">စနစ်တပ်ဆင်ရန် လိုအပ်သည်</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">ဒေတာဘေ့စ်နှင့် ချိတ်ဆက်ရန်</h1>
          <p className="mt-3 text-sm leading-6 text-[#62696e]">
            ဝဘ်ဆိုက်ကို တင်ထားပြီးဖြစ်သော်လည်း ဒေတာဘေ့စ်ချိတ်ဆက်မှု မသတ်မှတ်ရသေးပါ။ Vercel ပရောဂျက်၏ Environment Variables ထဲတွင် အောက်ပါတန်ဖိုးနှစ်ခုကို ထည့်ပြီး ပြန်လည်တင်ပါ။
          </p>
          <ul className="mt-4 space-y-2 font-mono text-sm text-[#343b40]">
            <li>VITE_SUPABASE_URL</li>
            <li>VITE_SUPABASE_ANON_KEY</li>
          </ul>
          <p className="mt-5 text-sm leading-5 text-[#596770]">
            <code>supabase/migrations</code> ထဲရှိ SQL ပြောင်းလဲမှုဖိုင်များကို သက်ဆိုင်ရာ Supabase ပရောဂျက်တွင် အသုံးပြုပါ။ အသေးစိတ်ကို repository README တွင် ဖတ်ရှုနိုင်သည်။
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
            <h1 className="font-bold text-sm sm:text-base tracking-tight truncate">ဝန်ထမ်းတာဝန်ခွဲဝေမှု စီမံခန့်ခွဲရေး</h1>
          </div>
        </div>
      </header>

      <div className="flex min-h-[calc(100vh-4rem)]">
        <aside className="hidden lg:flex w-[218px] bg-[#1a2533] text-white flex-col flex-shrink-0">
          <div className="p-5 pb-4 border-b border-white/10">
            <div className="flex items-center gap-2 text-sm uppercase tracking-[0.18em] text-[#93a0b4] font-semibold">
              <PanelLeft size={12} /> လုပ်ငန်းစီမံခန့်ခွဲမှု
            </div>
            <p className="mt-2 text-sm text-white/60">နေ့စဉ်တာဝန်များကို စီမံရန်</p>
          </div>
          <nav className="p-3 space-y-1">
            {NAV_ITEMS.map(item => {
              const Icon = item.icon;
              const selected = item.key === tab;
              return (
                <button key={item.key} onClick={() => setTab(item.key)}
                  className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-left transition-all ${selected ? 'bg-[#2c3a4e] text-white shadow-inner' : 'text-[#9eabba] hover:bg-white/5 hover:text-white'}`}>
                  <span className={`w-7 h-7 rounded-md flex items-center justify-center ${selected ? 'bg-[#42536c] text-[#f57e70]' : 'bg-white/5 text-[#9eabba]'}`}><Icon size={14} /></span>
                  <span className="min-w-0"><span className="block text-sm font-semibold truncate">{item.label}</span><span className="block text-sm text-white/65 mt-0.5 truncate">{item.caption}</span></span>
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="flex-1 min-w-0 overflow-x-hidden">
          <div className="lg:hidden flex gap-1 overflow-x-auto bg-[#1a2533] px-2 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {NAV_ITEMS.map(item => { const Icon = item.icon; return <button key={item.key} onClick={() => setTab(item.key)} className={`flex shrink-0 items-center gap-2 whitespace-nowrap px-3 py-2 rounded-md text-sm font-medium ${tab === item.key ? 'bg-[#42536c] text-white' : 'text-[#a9b3c1]'}`}><Icon size={13} />{item.label}</button>; })}
          </div>
          <div className="px-3 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-7 max-w-[1500px] mx-auto">
            <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
              <div>
                <p className="text-sm uppercase tracking-[0.2em] text-[#9b8879] font-bold">လုပ်ငန်းစီမံခန့်ခွဲမှု / {formatMonthYearMy(rangeStart)}</p>
                <h2 className="mt-1 text-2xl sm:text-[30px] leading-tight tracking-[-0.03em] font-semibold text-[#20252b]">{activeNav.label}</h2>
              </div>
              {tab !== 'schedule' && <p className="hidden sm:block text-sm text-[#8c8984]">နေ့စဉ်အစီအစဉ်နှင့် သက်ဆိုင်သည့် အချက်အလက်များကို စီမံပါ</p>}
            </div>

            {error && <div className="mb-4 p-3 bg-[#fff0ed] border border-[#f6c7bd] rounded-lg text-sm text-[#a7463b]">နောက်ဆုံးအစီအစဉ်ဒေတာကို ဖတ်မရပါ။ အင်တာနက်နှင့် ဒေတာဘေ့စ်ချိတ်ဆက်မှုကို စစ်ဆေးပြီး ပြန်ကြိုးစားပါ။</div>}

            {tab === 'schedule' && <LogicGuide />}
            {tab === 'schedule' && <ScheduleGrid employees={employees} taskTypes={taskTypes} leaveEntries={leaveEntries} holidays={holidays} workingWeekendDays={workingWeekendDays} assignments={assignments} callPlans={callPlans} loading={loading} onRefetch={refetch} />}
            {tab === 'leave' && <div className="overflow-y-auto"><LeavePanel employees={employees} leaveEntries={leaveEntries} holidays={holidays} onRefetch={refetch} /></div>}
            {tab === 'employees' && <div className="overflow-y-auto"><EmployeesPanel employees={employees} onRefetch={refetch} /></div>}
            {tab === 'tasks' && <div className="overflow-y-auto"><TaskTypesPanel taskTypes={taskTypes} onRefetch={refetch} /></div>}
            {tab === 'holidays' && <div className="overflow-y-auto"><HolidaysPanel holidays={holidays} workingWeekendDays={workingWeekendDays} onRefetch={refetch} /></div>}
            {tab === 'reports' && <div className="overflow-y-auto"><ReportPanel employees={employees} taskTypes={taskTypes} /></div>}
            {tab === 'frequency' && <TaskFrequencyPanel employees={employees} taskTypes={taskTypes} assignments={assignments} />}
          </div>
        </main>
      </div>
    </div>
  );
}
