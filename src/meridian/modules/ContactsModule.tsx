import React, {useMemo, useRef, useState} from 'react';
import {
  Building2,
  Download,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {ContactGroup, ContactItem} from '../types/pda';
import {exportContactsToVCard, parseVCardImport, triggerFileDownload} from '../lib/db';

interface ContactsModuleProps {
  contacts: ContactItem[];
  onSaveContact: (contact: ContactItem) => void;
  onImportContacts: (imported: ContactItem[]) => void;
  onDeleteContact: (id: string) => void;
}

const GROUPS: Array<'All' | 'Favorites' | ContactGroup> = [
  'All',
  'Favorites',
  'Family',
  'Work',
  'Friends',
  'Services',
];

export const ContactsModule: React.FC<ContactsModuleProps> = ({
  contacts,
  onSaveContact,
  onImportContacts,
  onDeleteContact,
}) => {
  const [groupFilter, setGroupFilter] = useState<'All' | 'Favorites' | ContactGroup>('All');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(contacts[0]?.id ?? null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ContactItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    company: '',
    role: '',
    phone: '',
    email: '',
    address: '',
    birthday: '',
    group: 'Friends' as ContactGroup,
    favorite: false,
    notes: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts
      .filter((c) => {
        if (groupFilter === 'Favorites' && !c.favorite) return false;
        if (groupFilter !== 'All' && groupFilter !== 'Favorites' && c.group !== groupFilter)
          return false;
        if (
          q &&
          !`${c.firstName} ${c.lastName} ${c.company} ${c.role} ${c.phone} ${c.email} ${c.notes}`
            .toLowerCase()
            .includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`));
  }, [contacts, groupFilter, search]);

  const activeContact = useMemo(
    () => contacts.find((c) => c.id === selectedId) ?? filtered[0] ?? null,
    [contacts, selectedId, filtered],
  );

  const openNew = () => {
    setEditing(null);
    setForm({
      firstName: '',
      lastName: '',
      company: '',
      role: '',
      phone: '',
      email: '',
      address: '',
      birthday: '',
      group: 'Friends',
      favorite: false,
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (c: ContactItem) => {
    setEditing(c);
    setForm({
      firstName: c.firstName,
      lastName: c.lastName,
      company: c.company,
      role: c.role,
      phone: c.phone,
      email: c.email,
      address: c.address,
      birthday: c.birthday,
      group: c.group,
      favorite: c.favorite,
      notes: c.notes,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.firstName.trim() && !form.lastName.trim()) return;
    const saved: ContactItem = {
      id: editing?.id ?? `cnt-${Date.now()}`,
      ...form,
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      createdAt: editing?.createdAt ?? Date.now(),
    };
    onSaveContact(saved);
    setSelectedId(saved.id);
    setModalOpen(false);
  };

  const handleExportVCard = () => {
    const vcf = exportContactsToVCard(contacts);
    triggerFileDownload('meridian-contacts.vcf', vcf, 'text/vcard;charset=utf-8');
  };

  const handleImportVCard = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseVCardImport(text);
    if (parsed.length > 0) {
      onImportContacts(parsed);
      setSelectedId(parsed[0].id);
    }
    e.target.value = '';
  };

  const initials = (c: ContactItem) =>
    `${c.firstName.charAt(0)}${c.lastName.charAt(0)}`.toUpperCase() || '?';

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {GROUPS.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroupFilter(g)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                groupFilter === g
                  ? 'bg-slate-900 dark:bg-blue-600 text-white'
                  : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {g}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".vcf,text/vcard"
            onChange={handleImportVCard}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            Import .vcf
          </button>
          <button
            type="button"
            onClick={handleExportVCard}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export .vcf
          </button>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Add Contact
          </button>
        </div>
      </div>

      {/* Directory Master-Detail */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <aside className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] lg:col-span-5 flex flex-col">
          <div className="p-3.5 border-b border-slate-100 dark:border-slate-800">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search contacts..."
                className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 pl-9 pr-3 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-[460px] overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No contacts found.
              </div>
            ) : (
              filtered.map((c) => {
                const selected = activeContact?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={`flex w-full items-center gap-3 p-3.5 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'bg-blue-50/70 dark:bg-blue-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-900 dark:bg-slate-800 text-xs font-semibold text-white">
                      {initials(c)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {c.firstName} {c.lastName}
                        </span>
                        {c.favorite && (
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400 shrink-0" />
                        )}
                      </div>
                      <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {[c.company || c.role, c.phone].filter(Boolean).join(' · ')}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 lg:col-span-7">
          {!activeContact ? (
            <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
              Select a contact to view details.
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
                <div className="flex items-center gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-slate-900 dark:bg-blue-600 font-display text-lg font-bold text-white">
                    {initials(activeContact)}
                  </div>
                  <div>
                    <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                      {activeContact.firstName} {activeContact.lastName}
                    </h2>
                    <div className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                      {[activeContact.role, activeContact.company, activeContact.group]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onSaveContact({...activeContact, favorite: !activeContact.favorite})
                    }
                    aria-label="Toggle favorite"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Star
                      className={`h-4 w-4 ${
                        activeContact.favorite
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-400'
                      }`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(activeContact)}
                    aria-label="Edit contact"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteContact(activeContact.id);
                      setSelectedId(null);
                    }}
                    aria-label="Delete contact"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <Phone className="h-3.5 w-3.5" />
                    Phone
                  </div>
                  {activeContact.phone ? (
                    <a
                      href={`tel:${activeContact.phone}`}
                      className="block font-mono text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      {activeContact.phone}
                    </a>
                  ) : (
                    <div className="text-sm text-slate-400">—</div>
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <Mail className="h-3.5 w-3.5" />
                    Email
                  </div>
                  {activeContact.email ? (
                    <a
                      href={`mailto:${activeContact.email}`}
                      className="block truncate text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      {activeContact.email}
                    </a>
                  ) : (
                    <div className="text-sm text-slate-400">—</div>
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <Building2 className="h-3.5 w-3.5" />
                    Organization
                  </div>
                  <div className="text-sm text-slate-900 dark:text-white">
                    {activeContact.company || '—'}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Birthday</div>
                  <div className="font-mono text-sm text-slate-900 dark:text-white tabular-nums">
                    {activeContact.birthday || '—'}
                  </div>
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <MapPin className="h-3.5 w-3.5" />
                    Address
                  </div>
                  <div className="text-sm text-slate-900 dark:text-white">
                    {activeContact.address || '—'}
                  </div>
                </div>
              </div>

              {activeContact.notes && (
                <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Notes
                  </div>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {activeContact.notes}
                  </p>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Add/Edit Contact Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {editing ? 'Edit Contact' : 'New Contact'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  First Name
                </label>
                <input
                  type="text"
                  required
                  value={form.firstName}
                  onChange={(e) => setForm({...form, firstName: e.target.value})}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Last Name
                </label>
                <input
                  type="text"
                  value={form.lastName}
                  onChange={(e) => setForm({...form, lastName: e.target.value})}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Phone
                </label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({...form, phone: e.target.value})}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({...form, email: e.target.value})}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Company
                </label>
                <input
                  type="text"
                  value={form.company}
                  onChange={(e) => setForm({...form, company: e.target.value})}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Role / Title
                </label>
                <input
                  type="text"
                  value={form.role}
                  onChange={(e) => setForm({...form, role: e.target.value})}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Group
                </label>
                <select
                  value={form.group}
                  onChange={(e) => setForm({...form, group: e.target.value as ContactGroup})}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                >
                  <option value="Family">Family</option>
                  <option value="Work">Work</option>
                  <option value="Friends">Friends</option>
                  <option value="Services">Services</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Birthday
                </label>
                <input
                  type="date"
                  value={form.birthday}
                  onChange={(e) => setForm({...form, birthday: e.target.value})}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Address
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({...form, address: e.target.value})}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Notes
              </label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({...form, notes: e.target.value})}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none resize-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 cursor-pointer"
              >
                Save Contact
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
