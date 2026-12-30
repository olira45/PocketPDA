import { useState, type FormEvent } from 'react';
import { FileText, Plus, Search, Trash2, Users } from 'lucide-react';
import type { PalmDataV2 } from '../../lib/palm-data-v2';

interface MemoContactsAppProps {
  initialView?: 'memos' | 'contacts';
  memos: PalmDataV2['memos'];
  contacts: PalmDataV2['contacts'];
  onMemosChange: (memos: PalmDataV2['memos']) => void;
  onContactsChange: (contacts: PalmDataV2['contacts']) => void;
}

export function MemoContactsApp({
  initialView = 'memos',
  memos,
  contacts,
  onMemosChange,
  onContactsChange,
}: MemoContactsAppProps) {
  const [view, setView] = useState<'memos' | 'contacts'>(initialView);

  // Memo state
  const [memoTitle, setMemoTitle] = useState('');
  const [memoBody, setMemoBody] = useState('');

  // Contacts state
  const [query, setQuery] = useState('');
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cEmail, setCEmail] = useState('');

  const addMemo = (e: FormEvent) => {
    e.preventDefault();
    if (!memoTitle.trim() && !memoBody.trim()) return;
    onMemosChange([
      {
        id: `memo-${Date.now()}`,
        title: memoTitle.trim() || 'Untitled Memo',
        body: memoBody.trim(),
        updatedAt: Date.now(),
      },
      ...memos,
    ]);
    setMemoTitle('');
    setMemoBody('');
  };

  const addContact = (e: FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) return;
    onContactsChange([
      ...contacts,
      {
        id: `ct-${Date.now()}`,
        name: cName.trim(),
        phone: cPhone.trim() || undefined,
        email: cEmail.trim() || undefined,
      },
    ].sort((a, b) => a.name.localeCompare(b.name)));
    setCName('');
    setCPhone('');
    setCEmail('');
  };

  const filteredContacts = contacts.filter((c) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      (c.phone ?? '').toLowerCase().includes(q) ||
      (c.email ?? '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex gap-1.5 rounded-2xl border border-white/10 bg-[#1f2530] p-2">
        <button
          type="button"
          onClick={() => setView('memos')}
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium transition ${
            view === 'memos' ? 'bg-emerald-400 text-slate-950' : 'text-white/75 hover:bg-white/10'
          }`}
        >
          <FileText size={13} /> Memo Pad ({memos.length})
        </button>
        <button
          type="button"
          onClick={() => setView('contacts')}
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium transition ${
            view === 'contacts' ? 'bg-emerald-400 text-slate-950' : 'text-white/75 hover:bg-white/10'
          }`}
        >
          <Users size={13} /> Contacts ({contacts.length})
        </button>
      </div>

      {view === 'memos' && (
        <div className="space-y-4">
          <form onSubmit={addMemo} className="space-y-2 rounded-2xl border border-white/10 bg-[#1f2530] p-3">
            <input
              type="text"
              value={memoTitle}
              onChange={(e) => setMemoTitle(e.target.value)}
              placeholder="Memo title"
              className="w-full rounded-lg border border-white/15 bg-[#141820] px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
            />
            <textarea
              rows={4}
              value={memoBody}
              onChange={(e) => setMemoBody(e.target.value)}
              placeholder="Write a quick lined memo..."
              className="w-full resize-y rounded-lg border border-white/15 bg-[#141820] px-3 py-2 text-xs leading-6 text-white outline-none focus:border-emerald-400"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(to bottom, transparent 0px, transparent 23px, rgba(255,255,255,0.06) 24px)',
              }}
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-300"
            >
              <Plus size={13} /> Save Memo
            </button>
          </form>

          {memos.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-xs text-white/50">
              No memos saved yet.
            </div>
          ) : (
            <div className="space-y-2">
              {memos.map((m) => (
                <div key={m.id} className="rounded-xl border border-white/10 bg-[#1f2530] p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-white">{m.title}</div>
                      <div className="text-[10px] text-white/40">
                        {new Date(m.updatedAt).toLocaleString()}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onMemosChange(memos.filter((x) => x.id !== m.id))}
                      aria-label="Delete memo"
                      className="rounded-lg p-1 text-white/45 hover:bg-white/10 hover:text-rose-300"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  {m.body && <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-white/80">{m.body}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {view === 'contacts' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#141820] px-3 py-2">
            <Search size={14} className="text-white/40" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search contacts..."
              className="flex-1 bg-transparent text-xs text-white outline-none"
            />
          </div>

          <form
            onSubmit={addContact}
            className="flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-[#1f2530] p-3"
          >
            <input
              type="text"
              value={cName}
              onChange={(e) => setCName(e.target.value)}
              placeholder="Name"
              className="min-w-[130px] flex-1 rounded-lg border border-white/15 bg-[#141820] px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
            />
            <input
              type="tel"
              value={cPhone}
              onChange={(e) => setCPhone(e.target.value)}
              placeholder="Phone"
              className="w-36 rounded-lg border border-white/15 bg-[#141820] px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
            />
            <input
              type="email"
              value={cEmail}
              onChange={(e) => setCEmail(e.target.value)}
              placeholder="Email"
              className="min-w-[150px] flex-1 rounded-lg border border-white/15 bg-[#141820] px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-300"
            >
              <Plus size={13} /> Add
            </button>
          </form>

          {filteredContacts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-xs text-white/50">
              No matching contacts.
            </div>
          ) : (
            <div className="space-y-2">
              {filteredContacts.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#1f2530] px-4 py-3"
                >
                  <div>
                    <div className="text-sm font-medium text-white">{c.name}</div>
                    <div className="text-[11px] text-white/55">
                      {[c.phone, c.email].filter(Boolean).join(' · ') || 'No phone or email'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onContactsChange(contacts.filter((x) => x.id !== c.id))}
                    aria-label="Delete contact"
                    className="rounded-lg p-1.5 text-white/45 hover:bg-white/10 hover:text-rose-300"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
