import { useState } from 'react';
import { Plus, Trash2, CalendarX, BriefcaseBusiness } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { PublicHoliday, WorkingWeekendDay } from '@/types';

interface Props { holidays: PublicHoliday[]; workingWeekendDays: WorkingWeekendDay[]; onRefetch: () => void; canEdit: boolean }

interface HolidayConflict {
  date: string;
  name: string;
  assignmentCount: number;
  planCount: number;
}

export default function HolidaysPanel({ holidays, workingWeekendDays, onRefetch, canEdit }: Props) {
  const [holidayDate, setHolidayDate] = useState('');
  const [holidayName, setHolidayName] = useState('');
  const [workingDate, setWorkingDate] = useState('');
  const [workingName, setWorkingName] = useState('Working Weekend Day');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [holidayConflict, setHolidayConflict] = useState<HolidayConflict | null>(null);

  const formatDate = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });

  const handleAddHoliday = async () => {
    if (!holidayDate || !holidayName.trim()) { setErr('Holiday date and name are required'); return; }
    setSaving(true);
    setErr('');
    setHolidayConflict(null);

    const [assignmentCheck, planCheck] = await Promise.all([
      supabase.from('daily_assignments').select('id', { count: 'exact', head: true }).eq('date', holidayDate),
      supabase.from('daily_call_plans').select('id', { count: 'exact', head: true }).eq('date', holidayDate),
    ]);
    const checkError = assignmentCheck.error ?? planCheck.error;
    if (checkError) {
      setErr(`Could not check the schedule for this date. ${checkError.message}`);
      setSaving(false);
      return;
    }

    const assignmentCount = assignmentCheck.count ?? 0;
    const planCount = planCheck.count ?? 0;
    if (assignmentCount > 0 || planCount > 0) {
      setHolidayConflict({
        date: holidayDate,
        name: holidayName.trim(),
        assignmentCount,
        planCount,
      });
      setSaving(false);
      return;
    }

    const { error } = await supabase.from('public_holidays').insert({ date: holidayDate, name: holidayName.trim() });
    setSaving(false);
    if (error) { setErr(error.message); return; }
    setHolidayDate('');
    setHolidayName('');
    onRefetch();
  };

  const handleClearScheduleAndAddHoliday = async () => {
    if (!holidayConflict) return;
    const { date, name, assignmentCount, planCount } = holidayConflict;
    const confirmed = window.confirm(
      `Mark ${formatDate(date)} as “${name}” and remove ${assignmentCount} assignment(s) and ${planCount} task plan(s) for this date? This affects only this date; assignment history will be kept.`,
    );
    if (!confirmed) return;

    setSaving(true);
    setErr('');
    const { error } = await supabase.rpc('close_schedule_date_as_holiday', {
      target_date: date,
      target_name: name,
      expected_assignment_count: assignmentCount,
      expected_plan_count: planCount,
    });
    setSaving(false);
    if (error) {
      setErr(`Could not safely close this date. ${error.message} Make sure the latest Supabase migration has been applied.`);
      return;
    }

    setHolidayDate('');
    setHolidayName('');
    setHolidayConflict(null);
    onRefetch();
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

  const sortedHolidays = [...holidays].sort((a, b) => a.date.localeCompare(b.date));
  const sortedWorkingWeekendDays = [...workingWeekendDays].sort((a, b) => a.date.localeCompare(b.date));

  if (!canEdit) return (
    <div className="mx-auto max-w-3xl space-y-5 p-3 sm:p-6"><div><h2 className="mb-1 text-lg font-bold text-slate-800">Calendar exceptions</h2></div><div className="grid gap-4 md:grid-cols-2"><section className="overflow-hidden rounded-xl border border-slate-200 bg-white"><div className="flex items-center justify-between border-b border-slate-100 px-5 py-3"><h3 className="text-sm font-semibold text-slate-700">Scheduled Holidays</h3><span className="text-sm text-slate-400">{holidays.length}</span></div>{sortedHolidays.length === 0 ? <p className="py-8 text-center text-sm text-slate-400">No holidays added yet.</p> : <ul className="divide-y divide-slate-50">{sortedHolidays.map(holiday => <li key={holiday.id} className="px-5 py-3"><span className="text-sm font-medium text-slate-800">{holiday.name}</span><p className="mt-0.5 text-sm text-slate-400">{formatDate(holiday.date)}</p></li>)}</ul>}</section><section className="overflow-hidden rounded-xl border border-emerald-200 bg-emerald-50/50"><div className="flex items-center justify-between border-b border-emerald-100 px-5 py-3"><h3 className="text-sm font-semibold text-emerald-900">Enabled Weekend days</h3><span className="text-sm text-emerald-600">{workingWeekendDays.length}</span></div>{sortedWorkingWeekendDays.length === 0 ? <p className="py-8 text-center text-sm text-emerald-700/60">All weekend days are currently closed.</p> : <ul className="divide-y divide-emerald-100">{sortedWorkingWeekendDays.map(day => <li key={day.id} className="px-5 py-3"><span className="text-sm font-medium text-emerald-900">{day.name}</span><p className="mt-0.5 text-sm text-emerald-700/70">{formatDate(day.date)}</p></li>)}</ul>}</section></div></div>
  );

  return (
    <div className="max-w-3xl mx-auto p-3 sm:p-6 space-y-5 sm:space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-800 mb-1">Calendar exceptions</h2>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2"><CalendarX size={15} /> Add Holiday</h3>
          <div className="space-y-2">
            <input type="date" value={holidayDate} onChange={event => { setHolidayDate(event.target.value); setHolidayConflict(null); }} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" />
            <input value={holidayName} onChange={event => { setHolidayName(event.target.value); setHolidayConflict(null); }} onKeyDown={event => event.key === 'Enter' && void handleAddHoliday()} placeholder="Holiday name..." className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" />
            <button onClick={() => void handleAddHoliday()} disabled={saving} className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50"><Plus size={15} />{saving ? 'Saving...' : 'Add holiday'}</button>
          </div>
        </div>

        <div className="bg-emerald-50 rounded-xl border border-emerald-200 p-5">
          <h3 className="text-sm font-semibold text-emerald-900 mb-1 flex items-center gap-2"><BriefcaseBusiness size={15} /> Open a Working Weekend Day</h3>
          <div className="space-y-2">
            <input type="date" value={workingDate} onChange={event => setWorkingDate(event.target.value)} className="w-full border border-emerald-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-300" />
            <input value={workingName} onChange={event => setWorkingName(event.target.value)} placeholder="Reason or label..." className="w-full border border-emerald-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-300" />
            <button onClick={() => void handleAddWorkingWeekendDay()} disabled={saving} className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors disabled:opacity-50"><Plus size={15} />{saving ? 'Saving...' : 'Enable weekend day'}</button>
          </div>
        </div>
      </div>

      {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
      {holidayConflict && <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
        <p className="font-semibold">{formatDate(holidayConflict.date)} still has scheduled work.</p>
        <p className="mt-1">Found {holidayConflict.assignmentCount} assignment(s) and {holidayConflict.planCount} task plan(s). These saved records prevent the date from being marked as a holiday. Assignment history will be kept.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => void handleClearScheduleAndAddHoliday()} disabled={saving} className="rounded-lg bg-amber-800 px-3.5 py-2 text-sm font-semibold text-white hover:bg-amber-900 disabled:opacity-50">{saving ? 'Saving...' : 'Remove this date’s schedule and add holiday'}</button>
          <button type="button" onClick={() => setHolidayConflict(null)} disabled={saving} className="rounded-lg border border-amber-400 px-3.5 py-2 text-sm font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-50">Cancel</button>
        </div>
      </div>}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between"><h3 className="text-sm font-semibold text-slate-700">Scheduled Holidays</h3><span className="text-sm text-slate-400">{holidays.length}</span></div>
          {sortedHolidays.length === 0 ? <div className="flex flex-col items-center py-10 text-slate-400"><CalendarX size={28} className="mb-2" /><p className="text-sm">No holidays added yet.</p></div> : <ul className="divide-y divide-slate-50">{sortedHolidays.map(holiday => <li key={holiday.id} className="flex items-center justify-between px-5 py-3 hover:bg-slate-50/60 transition-colors"><div><span className="text-sm font-medium text-slate-800">{holiday.name}</span><p className="text-sm text-slate-400 mt-0.5">{formatDate(holiday.date)}</p></div><button onClick={() => void handleDelete(holiday.id, 'public_holidays')} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"><Trash2 size={15} /></button></li>)}</ul>}
        </div>

        <div className="bg-emerald-50/50 rounded-xl border border-emerald-200 overflow-hidden">
          <div className="px-5 py-3 border-b border-emerald-100 flex items-center justify-between"><h3 className="text-sm font-semibold text-emerald-900">Enabled Weekend days</h3><span className="text-sm text-emerald-600">{workingWeekendDays.length}</span></div>
          {sortedWorkingWeekendDays.length === 0 ? <div className="flex flex-col items-center py-10 text-emerald-600/60"><BriefcaseBusiness size={28} className="mb-2" /><p className="text-sm">All Weekend days are currently closed.</p></div> : <ul className="divide-y divide-emerald-100">{sortedWorkingWeekendDays.map(item => <li key={item.id} className="flex items-center justify-between px-5 py-3 hover:bg-emerald-50 transition-colors"><div><span className="text-sm font-medium text-emerald-900">{item.name}</span><p className="text-sm text-emerald-700/70 mt-0.5">{formatDate(item.date)}</p></div><button onClick={() => void handleDelete(item.id, 'working_saturdays')} className="p-2 text-emerald-700/50 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"><Trash2 size={15} /></button></li>)}</ul>}
        </div>
      </div>
    </div>
  );
}
