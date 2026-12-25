import { useEffect, useState } from 'react';
import { del, entries } from 'idb-keyval';

type Saved = string | { src: string; frame: string }; // plain strings are memories saved before frames
export default function Memories() {
  const [list, setList] = useState<[number, Saved][] | null>(null), [error, setError] = useState('');
  const [open, setOpen] = useState(''), [asking, setAsking] = useState(0);
  const refresh = () => entries<number, Saved>().then(e => setList(e.sort((a, b) => b[0] - a[0]))).catch(() => setError('Your browser is blocking storage.'));
  useEffect(() => { refresh(); }, []);
  if (error || !list) return <p role="status" className="text-center p-8">{error || 'Loading your memories…'}</p>;
  if (!list.length) return <div className="card max-w-md mx-auto text-center space-y-3"><p className="text-6xl float" aria-hidden>🌙💌✨</p><h2 className="serif text-2xl">Your memories will live here ♡</h2></div>;
  return <main className="max-w-4xl mx-auto p-4 grid grid-cols-2 md:grid-cols-3 gap-4 items-start">
    {list.map(([id, v]) => {
      const src = typeof v === 'string' ? v : v.src, when = new Date(id).toLocaleDateString();
      return <figure key={id} className="card !p-3 text-center space-y-2 transition hover:-translate-y-1">
        <button onClick={() => setOpen(src)} aria-label={`View photo from ${when}`}><img src={src} alt="" className="rounded-xl max-h-72 mx-auto" /></button>
        <figcaption className="text-sm">{when}{typeof v !== 'string' && ` · ${v.frame}`}</figcaption>
        <a className="btn inline-block" href={src} download={`miles-of-love-${id}.png`}>Download</a>{' '}
        <button className="btn" onClick={async () => { if (asking !== id) return setAsking(id); try { await del(id); await refresh(); } catch { setError('Could not delete that photo.'); } }}>{asking === id ? 'Confirm delete' : 'Delete'}</button>
      </figure>;
    })}
    {open && <div role="dialog" aria-label="Photo preview" className="fixed inset-0 z-30 bg-black/80 grid place-items-center p-4" onClick={() => setOpen('')}>
      <img src={open} alt="Saved photo strip" className="max-h-[85vh] max-w-full" /><button autoFocus className="btn absolute top-4 right-4">Close</button>
    </div>}
  </main>;
}
