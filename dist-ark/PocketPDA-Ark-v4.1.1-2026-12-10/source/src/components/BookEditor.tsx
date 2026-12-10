import { useState, type FormEvent } from 'react';
import { Trash2, X } from 'lucide-react';
import type { Book } from '../lib/library-db';
import { useTheme } from '../lib/theme';

interface BookEditorProps {
  book: Book;
  onClose: () => void;
  onSave: (book: Book) => Promise<void>;
  onDelete: (book: Book) => Promise<void>;
}

export default function BookEditor({ book, onClose, onSave, onDelete }: BookEditorProps) {
  const { isDark } = useTheme();
  const [title, setTitle] = useState(book.title);
  const [author, setAuthor] = useState(book.author);
  const [genre, setGenre] = useState(book.genre);
  const [tagsText, setTagsText] = useState(book.tags.join(', '));
  const [publisher, setPublisher] = useState(book.publisher || '');
  const [year, setYear] = useState(book.year || '');
  const [edition, setEdition] = useState(book.edition || '');
  const [isbnOrDoi, setIsbnOrDoi] = useState(book.isbnOrDoi || '');
  const [examDate, setExamDate] = useState(book.examDate || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Please enter a title.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const tags = tagsText
        .split(',')
        .map(t => t.trim())
        .filter(Boolean);
      await onSave({
        ...book,
        title: cleanTitle,
        author: author.trim(),
        genre: genre.trim(),
        tags,
        publisher: publisher.trim() || undefined,
        year: year.trim() || undefined,
        edition: edition.trim() || undefined,
        isbnOrDoi: isbnOrDoi.trim() || undefined,
        examDate: examDate.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setError((err as Error).message || 'Could not save details.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    setBusy(true);
    setError('');
    try {
      await onDelete(book);
      onClose();
    } catch (err) {
      setError((err as Error).message || 'Could not remove book.');
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={onClose}>
      <form
        onSubmit={e => void handleSubmit(e)}
        onClick={e => e.stopPropagation()}
        className={`max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border p-5 shadow-2xl sm:rounded-3xl ${
          isDark ? 'border-white/15 bg-[#1b2923] text-[#e6e4d8]' : 'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]'
        }`}
      >
        <div className="mb-4 flex items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.18em] opacity-60">Your Book</p>
            <h2 className="font-display text-2xl">Book details</h2>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-full p-1.5 hover:bg-black/5">
            <X size={18} />
          </button>
        </div>

        {error && <p className="mb-3 rounded-xl bg-[#fbede7] px-3 py-2 text-xs text-[#874c3e]">{error}</p>}

        <div className="space-y-3 text-xs">
          <label className="block">
            <span className="mb-1 block font-semibold opacity-75">Title</span>
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              className={`w-full rounded-xl border px-3 py-2.5 text-sm outline-none ${
                isDark ? 'border-white/15 bg-black/20' : 'border-[#dfd9c7] bg-white'
              }`}
            />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold opacity-75">Author</span>
            <input
              type="text"
              value={author}
              onChange={e => setAuthor(e.target.value)}
              placeholder="e.g. C.S. Lewis"
              className={`w-full rounded-xl border px-3 py-2.5 text-sm outline-none ${
                isDark ? 'border-white/15 bg-black/20' : 'border-[#dfd9c7] bg-white'
              }`}
            />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold opacity-75">Genre</span>
            <input
              type="text"
              value={genre}
              onChange={e => setGenre(e.target.value)}
              placeholder="e.g. Essays, Fiction, Philosophy"
              className={`w-full rounded-xl border px-3 py-2.5 text-sm outline-none ${
                isDark ? 'border-white/15 bg-black/20' : 'border-[#dfd9c7] bg-white'
              }`}
            />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold opacity-75">Tags &amp; folders</span>
            <input
              type="text"
              value={tagsText}
              onChange={e => setTagsText(e.target.value)}
              placeholder="e.g. books, school"
              className={`w-full rounded-xl border px-3 py-2.5 text-sm outline-none ${
                isDark ? 'border-white/15 bg-black/20' : 'border-[#dfd9c7] bg-white'
              }`}
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1 block font-semibold opacity-75">Publisher</span>
              <input
                type="text"
                value={publisher}
                onChange={e => setPublisher(e.target.value)}
                placeholder="e.g. Oxford Univ. Press"
                className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${
                  isDark ? 'border-white/15 bg-black/20' : 'border-[#dfd9c7] bg-white'
                }`}
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-semibold opacity-75">Year / Edition</span>
              <input
                type="text"
                value={year}
                onChange={e => setYear(e.target.value)}
                placeholder="e.g. 2024"
                className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${
                  isDark ? 'border-white/15 bg-black/20' : 'border-[#dfd9c7] bg-white'
                }`}
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1 block font-semibold opacity-75">Edition / ISBN / DOI</span>
              <input
                type="text"
                value={edition || isbnOrDoi}
                onChange={e => {
                  setEdition(e.target.value);
                  setIsbnOrDoi(e.target.value);
                }}
                placeholder="e.g. 3rd ed. / DOI"
                className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${
                  isDark ? 'border-white/15 bg-black/20' : 'border-[#dfd9c7] bg-white'
                }`}
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-semibold opacity-75">Target / Exam Date</span>
              <input
                type="date"
                value={examDate}
                onChange={e => setExamDate(e.target.value)}
                className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${
                  isDark ? 'border-white/15 bg-black/20' : 'border-[#dfd9c7] bg-white'
                }`}
              />
            </label>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDelete()}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-[#b24b3a] hover:bg-black/5 disabled:opacity-50"
          >
            <Trash2 size={14} /> Remove
          </button>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="rounded-full px-4 py-2 text-xs font-semibold opacity-75">
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-full bg-[#45695a] px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              {busy ? 'Saving…' : 'Save details'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
