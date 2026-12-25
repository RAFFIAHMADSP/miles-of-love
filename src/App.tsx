import { useEffect, useState } from 'react';
import Memories from './Memories';
import Footer from './Footer';
import { BRAND } from './brand';
import Booth from './Booth';
import Editor from './Editor';

type View = 'home' | 'booth' | 'edit' | 'memories';
export default function App() {
  const [page, setPage] = useState<View>('home');
  const [shots, setShots] = useState<string[]>([]);
  const [result, setResult] = useState<{ mine: string[]; theirs: string[] | null } | null>(null);
  useEffect(() => {
    history.replaceState({ view: 'home', depth: 0 }, '', '#home');
    const pop = (e: PopStateEvent) => setPage(e.state?.view ?? 'home');
    addEventListener('popstate', pop);
    return () => removeEventListener('popstate', pop);
  }, []);
  const view: View = page === 'edit' && !result ? 'booth' : page;
  const setView = (v: View) => {
    if (v === page) return;
    history.pushState({ view: v, depth: (history.state?.depth ?? 0) + 1 }, '', `#${v}`);
    setPage(v); scrollTo(0, 0);
  };
  const back = () => view !== 'booth' && history.state?.depth ? history.back() : setView('home');
  return <>
    <nav className="flex flex-wrap gap-2 justify-between items-center p-4 max-w-5xl mx-auto">
      <button className="hand text-3xl" onClick={() => setView('home')}>{BRAND.name}</button>
      <div className="flex gap-2">{([['home', 'Home'], ['booth', 'Photobooth'], ['memories', 'Memories']] as const).map(([v, label]) =>
        <button key={v} aria-current={view === v ? 'page' : undefined} className={`btn text-sm ${view === v && 'on'}`} onClick={() => setView(v)}>{label}</button>)}</div>
    </nav>
    {view !== 'home' && <div className="max-w-5xl mx-auto px-4"><button className="btn text-sm" onClick={back}>← Back</button></div>}
    {view === 'home' && <main className="max-w-4xl mx-auto p-6 text-center space-y-8">
      <div className="flex justify-center items-end gap-4" aria-hidden>
        <div className="float bg-white p-2 pb-8 -rotate-12 shadow-lg text-4xl">👩🌷</div>
        <div className="float relative w-32 h-24 rounded-3xl bg-[#B9A5D2] shadow-xl">
          <span className="absolute -top-3 left-4 w-8 h-4 rounded-t-lg bg-[#786184]" />
          <span className="absolute inset-0 m-auto size-16 rounded-full bg-[#786184] border-8 border-[#FFF9F5]" />
          <span className="absolute top-2 right-3 size-3 rounded-full bg-white animate-pulse motion-reduce:animate-none" />
        </div>
        <div className="float bg-white p-2 pb-8 rotate-12 shadow-lg text-4xl [animation-delay:1s]">🧑🌙</div>
      </div>
      <h1 className="serif text-5xl md:text-7xl">{BRAND.name}</h1>
      <p className="hand text-3xl">{BRAND.tagline}</p>
      <p className="text-lg">A little place where distance feels smaller and memories stay forever.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <button className="btn on text-lg" onClick={() => setView('booth')}>Start Photobooth</button>
        <button className="btn text-lg" onClick={() => setView('memories')}>Explore Our Memories</button>
      </div>
      <p className="float text-3xl" aria-hidden>🌙 ✨ 💗 ✨</p>
      <section><h2 className="hand text-4xl mb-3">How it works</h2>
        <ol className="grid md:grid-cols-3 gap-4">{['Open a room and send your love the code.', 'Each of you takes four photos, together or whenever you can.', 'Decorate one shared strip and keep it.'].map((s, i) =>
          <li key={s} className="card"><b className="hand text-3xl">{i + 1}</b><p>{s}</p></li>)}</ol></section>
    </main>}
    {/* Booth stays mounted while editing so the room stays connected */}
    <div hidden={view !== 'booth'}>
      <Booth active={view === 'booth'} shots={shots} setShots={setShots} onDone={(mine, theirs) => { setResult({ mine, theirs }); setView('edit'); }} />
    </div>
    {result && <div hidden={view !== 'edit'}><Editor {...result} onBack={() => setView('booth')} /></div>}
    {view === 'memories' && <Memories />}
    <Footer />
  </>;
}
