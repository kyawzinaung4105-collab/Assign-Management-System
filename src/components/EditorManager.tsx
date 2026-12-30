import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Shield, Trash2, UserPlus, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { APP_ADMIN_EMAIL } from '@/hooks/useAppAccess';

type Editor = { email: string; added_by_email: string; created_at: string };
interface Props { onClose: () => void }

export default function EditorManager({ onClose }: Props) {
  const [editors, setEditors] = useState<Editor[]>([]);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadEditors = useCallback(async () => {
    setLoading(true);
    const { data, error: loadError } = await supabase.from('app_editors').select('email, added_by_email, created_at').order('email');
    if (loadError) setError(`${loadError.message}. Apply the access-control migration if it has not been applied yet.`);
    else setEditors(data ?? []);
    setLoading(false);
  }, []);
  useEffect(() => { void loadEditors(); }, [loadEditors]);

  const addEditor = async (event: FormEvent) => {
    event.preventDefault();
    const normalized = email.trim().toLowerCase();
    if (!normalized || normalized === APP_ADMIN_EMAIL) { setError('The admin already has editor access. Enter another email address.'); return; }
    setSaving(true); setError(''); setNotice('');
    const { error: insertError } = await supabase.from('app_editors').insert({ email: normalized, added_by_email: APP_ADMIN_EMAIL });
    setSaving(false);
    if (insertError) { setError(insertError.code === '23505' ? 'That email is already an editor.' : insertError.message); return; }
    setEmail(''); setNotice(`${normalized} can now create an account or sign in to edit.`);
    await loadEditors();
  };

  const removeEditor = async (editor: Editor) => {
    if (!window.confirm(`Remove edit access for ${editor.email}? They will still be able to view the planner.`)) return;
    setError(''); setNotice('');
    const { error: deleteError } = await supabase.from('app_editors').delete().eq('email', editor.email);
    if (deleteError) { setError(deleteError.message); return; }
    setEditors(current => current.filter(item => item.email !== editor.email));
    setNotice(`Edit access removed for ${editor.email}.`);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="editor-manager-title" className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between"><div><span className="inline-flex rounded-lg bg-amber-50 p-2 text-amber-700"><Shield size={18} /></span><h2 id="editor-manager-title" className="mt-3 text-lg font-bold text-slate-800">Manage editors</h2><p className="mt-1 text-sm text-slate-500">Only these email accounts and the admin can change planner data.</p></div><button onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18} /></button></div>
        <form onSubmit={addEditor} className="mt-5 flex gap-2"><input type="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="editor@example.com" className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-slate-300" /><button disabled={saving} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50"><UserPlus size={15} />Add</button></form>
        {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}{notice && <p role="status" className="mt-3 text-sm text-emerald-700">{notice}</p>}
        <div className="mt-5 overflow-hidden rounded-xl border border-slate-200"><div className="border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-slate-500">Approved editors</div>{loading ? <p className="p-4 text-sm text-slate-500">Loading…</p> : editors.length === 0 ? <p className="p-4 text-sm text-slate-500">No additional editors have been added.</p> : <ul className="divide-y divide-slate-100">{editors.map(editor => <li key={editor.email} className="flex items-center justify-between gap-3 px-4 py-3"><span className="truncate text-sm font-medium text-slate-700">{editor.email}</span><button type="button" onClick={() => void removeEditor(editor)} aria-label={`Remove ${editor.email}`} title="Remove edit access" className="shrink-0 rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={15} /></button></li>)}</ul>}</div>
        <p className="mt-4 text-xs leading-5 text-slate-500">After adding an email, that person can create an account using the same address and a password. Removing them revokes database write access immediately.</p>
      </section>
    </div>
  );
}
