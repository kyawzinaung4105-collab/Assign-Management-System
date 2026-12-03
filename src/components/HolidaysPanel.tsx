import { useState } from 'react';
import { Plus, Trash2, CalendarX } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { PublicHoliday } from '@/types';

interface Props { holidays: PublicHoliday[]; onRefetch: () => void }

export default function HolidaysPanel({ holidays, onRefetch }: Props) {
  const [date, setDate] = useState('');
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const handleAdd = async () => {
    if (!date || !name.trim()) { setErr('Date and name required'); return; }
    setSaving(true); setErr('');
    const { error } = await supabase.from('public_holidays').insert({ date, name: name.trim() });
    setSaving(false);
    if (error) { setErr(error.message); return; }
    setDate(''); setName('');
    onRefetch();
  };

  const handleDelete = async (id: string) => {
    await supabase.from('public_holidays').delete().eq('id', id);
    onRefetch();
  };

  const sorted = [...holidays].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-800 mb-1">Public Holidays</h2>
        <p className="text-sm text-slate-500">Add public holidays. These days will be skipped during auto-assignment and shown as holidays in the schedule.</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Add Holiday</h3>
        <div className="flex gap-2">
          <input type="date" value={date} onChange={e => setDate(e.target.value)}
            className="border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" />
          <input value={name} onChange={e => setName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAdd()}
            placeholder="Holiday name..."
            className="flex-1 border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" />
          <button onClick={handleAdd} disabled={saving}
            className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50">
            <Plus size={15} />
            {saving ? '...' : 'Add'}
          </button>
        </div>
        {err && <p className="mt-2 text-xs text-red-500">{err}</p>}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-700">Scheduled Holidays</h3>
          <span className="text-xs text-slate-400">{holidays.length} total</span>
        </div>
        {sorted.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-slate-400">
            <CalendarX size={28} className="mb-2" />
            <p className="text-sm">No holidays added yet.</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-50">
            {sorted.map(h => (
              <li key={h.id} className="flex items-center justify-between px-5 py-3 hover:bg-slate-50/60 transition-colors">
                <div>
                  <span className="text-sm font-medium text-slate-800">{h.name}</span>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {new Date(h.date + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}
                  </p>
                </div>
                <button onClick={() => handleDelete(h.id)}
                  className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                  <Trash2 size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
