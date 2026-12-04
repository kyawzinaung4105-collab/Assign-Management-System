import { useState } from 'react';
import { Plus, Trash2, Calendar, Pencil } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Employee, LeaveEntry } from '@/types';
import AddLeaveModal from './AddLeaveModal';
import EditLeaveModal from './EditLeaveModal';

interface LeaveWithEmployee extends LeaveEntry { employeeName: string }

interface Props {
  employees: Employee[];
  leaveEntries: LeaveEntry[];
  onRefetch: () => void;
}

export default function LeavePanel({ employees, leaveEntries, onRefetch }: Props) {
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<LeaveEntry | null>(null);
  const [filterEmp, setFilterEmp] = useState('');

  const empMap = new Map(employees.map(e => [e.id, e.name]));

  const enriched: LeaveWithEmployee[] = leaveEntries
    .map(l => ({ ...l, employeeName: empMap.get(l.employee_id) ?? 'Unknown' }))
    .filter(l => !filterEmp || l.employee_id === filterEmp)
    .sort((a, b) => b.date.localeCompare(a.date));

  const handleDelete = async (id: string) => {
    await supabase.from('leave_entries').delete().eq('id', id);
    onRefetch();
  };

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-800 mb-1">Leave & Training</h2>
        <p className="text-sm text-slate-500">Record staff leave or training. Full days are excluded from auto-assignment; half days remain available for the other part of the day.</p>
      </div>

      <div className="flex gap-3">
        <select value={filterEmp} onChange={e => setFilterEmp(e.target.value)}
          className="flex-1 border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300">
          <option value="">All staff</option>
          {employees.filter(e => e.is_active).map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
        <button onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors">
          <Plus size={15} />
          Add Leave / Training
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-700">Records</h3>
          <span className="text-xs text-slate-400">{enriched.length} records</span>
        </div>
        {enriched.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-slate-400">
            <Calendar size={28} className="mb-2" />
            <p className="text-sm">No leave or training records.</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-50">
            {enriched.map(l => (
              <li key={l.id} className="flex items-center justify-between px-5 py-3 hover:bg-slate-50/60 transition-colors">
                <div className="flex items-center gap-3">
                  <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold ${l.leave_type === 'Training' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`}>
                    {l.leave_type === 'Leave' ? l.leave_category ?? 'Leave' : 'Training'}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-slate-800">{l.employeeName}</p>
                    <p className="text-xs text-slate-400">
                      {new Date(l.date + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })} · {l.duration === 'Half' ? 'Half day · ' + l.half_day : 'Full day'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1"><button onClick={() => setEditing(l)} title="Edit record"
                  className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-blue-50 hover:text-blue-600">
                  <Pencil size={15} />
                </button><button onClick={() => handleDelete(l.id)} title="Delete record"
                  className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500">
                  <Trash2 size={15} />
                </button></div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {showAdd && (
        <AddLeaveModal
          employees={employees}
          onClose={() => setShowAdd(false)}
          onSaved={onRefetch}
        />
      )}
      {editing && <EditLeaveModal employees={employees} entry={editing} onClose={() => setEditing(null)} onSaved={onRefetch} />}
    </div>
  );
}
