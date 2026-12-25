import { useEffect, useRef, useState } from 'react';
import { FRAMES, PAD, paintBackground, decorate, caption, drawCell, type Frame } from './frames';

function Preview({ f, photo }: { f: Frame; photo?: HTMLCanvasElement[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!, W = 900 + PAD * 2, H = PAD + 705 + 260;
    c.width = W / 4; c.height = H / 4; g.scale(.25, .25); paintBackground(g, W, H, f);
    g.fillStyle = '#C9DDF0'; g.fillRect(PAD, PAD, 900, 675); if (photo) drawCell(g, photo, PAD, PAD, 900, 675);
    g.strokeStyle = f.border; g.lineWidth = 24; g.strokeRect(PAD, PAD, 900, 675);
    decorate(g, W, H, f);
    if (f.caption) caption(g, W, H - 190, f);
    else { g.fillStyle = f.ink; g.font = '80px Caveat'; g.textAlign = 'center'; g.fillText('miles of love ♡', W / 2, H - 130); }
  }, [f, photo]);
  return <canvas ref={ref} role="img" aria-label={`${f.name} preview`} className="w-full h-auto rounded-lg shadow" />;
}

const blank: Frame = { id: 'draft', name: 'My frame', cat: 'My Frames', desc: 'Made by you', bg: '#F4EAF7', border: '#ffffff', ink: '#786184', accent: '#ffffff', pattern: 'dots', deco: ['💗'], caption: 'Together, Even Miles Apart.', font: 'Caveat', size: 56 };
const ideas = ['Our First Photobooth ♡', 'Distance Means So Little When Someone Means So Much.', 'Together, Even Miles Apart.'];
const stored = (): Frame[] => { try { return JSON.parse(localStorage.getItem('mol-frames') ?? '[]'); } catch { return []; } };

export default function FrameGallery({ selected, photo, onUse }: { selected: string; photo?: HTMLCanvasElement[]; onUse: (f: Frame) => void }) {
  const [cat, setCat] = useState('All Frames'), [q, setQ] = useState(''), [mine, setMine] = useState(stored), [d, setD] = useState(blank), [note, setNote] = useState('');
  const list = [...FRAMES, ...mine].filter(f => (cat === 'All Frames' || f.cat === cat) && f.name.toLowerCase().includes(q.toLowerCase()));
  const edit = (p: Partial<Frame>) => setD({ ...d, ...p });
  const store = (next: Frame[], ok: string) => { try { localStorage.setItem('mol-frames', JSON.stringify(next)); setMine(next); setNote(ok); } catch { setNote('Your browser storage is full or blocked.'); } };
  return <section className="space-y-3">
    <h2 className="serif text-2xl text-center text-burgundy">Choose Your Frame ♡</h2>
    <div className="chips">{['All Frames', 'Cartoon', 'Romantic', 'Retro', 'Minimalist', 'Seasonal', 'My Frames'].map(c => <button key={c} aria-pressed={c === cat} className={`btn text-sm ${c === cat && 'on'}`} onClick={() => setCat(c)}>{c} · {[...FRAMES, ...mine].filter(f => c === 'All Frames' || f.cat === c).length}</button>)}</div>
    <input aria-label="Search frames" placeholder="Search frames" value={q} onChange={e => setQ(e.target.value)} className="btn w-full" />
    {!list.length && <p className="text-center">No frames here yet.</p>}
    <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-1">{list.map(f => <li key={f.id} className={`frame-card ${selected === f.id ? 'selected' : ''}`}>
      <Preview f={f} photo={photo} /><b className="text-sm leading-tight">{f.name}</b><small className="text-xs">{f.cat} · {f.desc}</small>
      <button className="btn text-sm mt-auto" onClick={() => onUse(f)}>{selected === f.id ? '✓ Selected' : 'Use This Frame'}</button>
      {f.cat === 'My Frames' && <button className="underline text-sm" onClick={() => store(mine.filter(m => m.id !== f.id), 'Design removed.')}>Remove design</button>}
    </li>)}</ul>
    <details><summary className="serif text-2xl cursor-pointer">Create Your Own Frame ♡</summary>
      <div className="grid sm:grid-cols-2 gap-4 pt-3">
        <div className="max-w-52 mx-auto w-full"><Preview f={d} photo={photo} /></div>
        <div className="space-y-2">
          {(['bg', 'border', 'ink'] as const).map(k => <label key={k} className="flex justify-between">{{ bg: 'Background', border: 'Border', ink: 'Text colour' }[k]}<input type="color" value={d[k]} onChange={e => edit({ [k]: e.target.value })} /></label>)}
          <label className="block">Frame text<input list="ideas" value={d.caption} onChange={e => edit({ caption: e.target.value })} className="btn w-full" /></label>
          <datalist id="ideas">{ideas.map(i => <option key={i} value={i} />)}</datalist>
          <label className="block">Font <select value={d.font} onChange={e => edit({ font: e.target.value })} className="btn"><option>Caveat</option><option>Nunito</option><option value="'Playfair Display'">Playfair</option></select></label>
          <label className="block">Text size <input type="range" min="30" max="80" value={d.size} onChange={e => edit({ size: +e.target.value })} /></label>
          <div className="flex gap-3">{['💗', '🌸', '⭐'].map(s => <label key={s}><input type="checkbox" checked={d.deco.includes(s)} onChange={() => edit({ deco: d.deco.includes(s) ? d.deco.filter(x => x !== s) : [...d.deco, s] })} /> {s}</label>)}</div>
          <p className="text-sm">For names, date and freely placed stickers, use the editor controls.</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn on" onClick={() => onUse(d)}>Apply Frame</button>
            <button className="btn" onClick={() => setD(blank)}>Reset</button>
            <button className="btn" onClick={() => store([...mine, { ...d, id: `my-${Date.now()}`, name: `My frame ${mine.length + 1}` }], 'Design saved to My Frames.')}>Save Design</button>
          </div>
          <p role="status">{note}</p>
        </div>
      </div>
    </details>
  </section>;
}
