import { useState } from 'react';
import { Plus, Trash2, CalendarX, BriefcaseBusiness } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { PublicHoliday, WorkingWeekendDay } from '@/types';

interface Props { holidays: PublicHoliday[]; workingWeekendDays: WorkingWeekendDay[]; onRefetch: () => void }

export default function HolidaysPanel({ holidays, workingWeekendDays, onRefetch }: Props) {
  const [holidayDate, setHolidayDate] = useState('');
  const [holidayName, setHolidayName] = useState('');
  const [workingDate, setWorkingDate] = useState('');
  const [workingName, setWorkingName] = useState('Working Weekend Day');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const handleAddHoliday = async () => {
    if (!holidayDate || !holidayName.trim()) { setErr('Holiday date and name are required'); return; }
    setSaving(true); setErr('');
    const { error } = await supabase.from('public_holidays').insert({ date: holidayDate, name: holidayName.trim() });
    setSaving(false);
    if (error) { setErr(error.message); return; }
    setHolidayDate(''); setHolidayName(''); onRefetch();
  };

  const handleAddWorkingWeekendDay = async () => {
    if (!workingDate || !workingName.trim()) { setErr('Working Weekend Day date and name are required'); return; }
    if (![0, 6].includes(new Date(`${workingDate}T00:00:00`).getDay())) { setErr('Please choose a Saturday or Sunday'); return; }
    if (holidays.some(holiday => holiday.date === workingDate)) { setErr('A public holiday always stays closed'); return; }
    setSaving(true); setErr('');
    const { error } = await supabase.from('working_saturdays').insert({ date: workingDate, name: workingName.trim() });
    setSaving(false);
    if (error) { setErr(error.message); return; }
    setWorkingDate(''); setWorkingName('Working Weekend Day'); onRefetch();
  };

  const handleDelete = async (id: string, table: 'public_holidays' | 'working_saturdays') => {
    await supabase.from(table).delete().eq('id', id);
    onRefetch();
  };

  const formatDate = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
  const sortedHolidays = [...holidays].sort((a, b) => a.date.localeCompare(b.date));
  const sortedWorkingWeekendDays = [...workingWeekendDays].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="max-w-3xl mx-auto p-3 sm:p-6 space-y-5 sm:space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-800 mb-1">Calendar exceptions</h2>
        <p className="text-sm text-slate-500">Public holidays are always closed. Weekend days are closed by default and can be opened only by adding them as a Working Weekend Day.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2"><CalendarX size={15} /> Add Holiday</h3>
          <div className="space-y-2">
            <input type="date" value={holidayDate} onChange={e => setHolidayDate(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" />
            <input value={holidayName} onChange={e => setHolidayName(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleAddHoliday()} placeholder="Holiday name..." className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" />
            <button onClick={handleAddHoliday} disabled={saving} className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50"><Plus size={15} />{saving ? 'Saving...' : 'Add holiday'}</button>
          </div>
        </div>

        <div className="bg-emerald-50 rounded-xl border border-emerald-200 p-5">
          <h3 className="text-sm font-semibold text-emerald-900 mb-1 flex items-center gap-2"><BriefcaseBusiness size={15} /> Open a Working Weekend Day</h3>
          <p className="text-sm text-emerald-700 mb-3">Only Weekend days can be selected. This allows call plans and assignments for that date.</p>
          <div className="space-y-2">
            <input type="date" value={workingDate} onChange={e => setWorkingDate(e.target.value)} className="w-full border border-emerald-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-300" />
            <input value={workingName} onChange={e => setWorkingName(e.target.value)} placeholder="Reason or label..." className="w-full border border-emerald-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-300" />
            <button onClick={handleAddWorkingWeekendDay} disabled={saving} className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors disabled:opacity-50"><Plus size={15} />{saving ? 'Saving...' : 'Enable weekend day'}</button>
          </div>
        </div>
      </div>
      {err && <p className="text-sm text-red-500">{err}</p>}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between"><h3 className="text-sm font-semibold text-slate-700">Scheduled Holidays</h3><span className="text-sm text-slate-400">{holidays.length}</span></div>
          {sortedHolidays.length === 0 ? <div className="flex flex-col items-center py-10 text-slate-400"><CalendarX size={28} className="mb-2" /><p className="text-sm">No holidays added yet.</p></div> : <ul className="divide-y divide-slate-50">{sortedHolidays.map(h => <li key={h.id} className="flex items-center justify-between px-5 py-3 hover:bg-slate-50/60 transition-colors"><div><span className="text-sm font-medium text-slate-800">{h.name}</span><p className="text-sm text-slate-400 mt-0.5">{formatDate(h.date)}</p></div><button onClick={() => handleDelete(h.id, 'public_holidays')} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"><Trash2 size={15} /></button></li>)}</ul>}
        </div>

        <div className="bg-emerald-50/50 rounded-xl border border-emerald-200 overflow-hidden">
          <div className="px-5 py-3 border-b border-emerald-100 flex items-center justify-between"><h3 className="text-sm font-semibold text-emerald-900">Enabled Weekend days</h3><span className="text-sm text-emerald-600">{workingWeekendDays.length}</span></div>
          {sortedWorkingWeekendDays.length === 0 ? <div className="flex flex-col items-center py-10 text-emerald-600/60"><BriefcaseBusiness size={28} className="mb-2" /><p className="text-sm">All Weekend days are currently closed.</p></div> : <ul className="divide-y divide-emerald-100">{sortedWorkingWeekendDays.map(item => <li key={item.id} className="flex items-center justify-between px-5 py-3 hover:bg-emerald-50 transition-colors"><div><span className="text-sm font-medium text-emerald-900">{item.name}</span><p className="text-sm text-emerald-700/70 mt-0.5">{formatDate(item.date)}</p></div><button onClick={() => handleDelete(item.id, 'working_saturdays')} className="p-2 text-emerald-700/50 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"><Trash2 size={15} /></button></li>)}</ul>}
        </div>
      </div>
    </div>
  );
}
