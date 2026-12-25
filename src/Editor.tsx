import { useEffect, useRef, useState } from 'react';
import { set } from 'idb-keyval';
import FrameGallery from './FrameGallery';
import { PAD, paintBackground, decorate, caption, drawCell, type Frame } from './frames';

const themes = { 'Pink Love': ['#F8C8DC', '#57434B'], 'Vintage Memories': ['#d9c3a0', '#4a3526'], 'Sweet Pastel': ['#E8DDF8', '#57434B'], 'Midnight Romance': ['#2b2147', '#FCE4EC'], 'Minimalist Cream': ['#FFF9F5', '#57434B'] };
// saturation, contrast, [r,g,b] shift
const filters: Record<string, [number, number, number[]]> = { Natural: [1, 1, [0, 0, 0]], 'Vintage film': [.7, .9, [20, 8, -14]], 'Soft pink': [.95, .95, [20, -2, 10]], 'Warm glow': [1.1, 1, [22, 10, -8]], 'B&W': [0, 1.1, [0, 0, 0]], Dreamy: [.9, .82, [18, 10, 28]] };
const stickers = ['💗', '⭐', '🌸', '🎀', '✨', '💌', '🧸', '💑', '✈️', '🌙', '♡', '✿'];
type Item = { t: string; x: number; y: number; size: number };
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

function filtered(img: HTMLImageElement, name: string) {
  const c = document.createElement('canvas'); c.width = 1200; c.height = 900;
  const g = c.getContext('2d')!; g.drawImage(img, 0, 0, 1200, 900);
  const [sat, con, add] = filters[name], d = g.getImageData(0, 0, 1200, 900), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const l = .3 * p[i] + .59 * p[i + 1] + .11 * p[i + 2];
    for (let k = 0; k < 3; k++) p[i + k] = (l + (p[i + k] - l) * sat - 128) * con + 128 + add[k];
  }
  g.putImageData(d, 0, 0); return c;
}

export default function Editor({ mine, theirs, onBack }: { mine: string[]; theirs: string[] | null; onBack: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), drag = useRef(false), widths = useRef<number[]>([]);
  const [layout, setLayout] = useState('4 strip'), [theme, setTheme] = useState('Pink Love'), [bg, setBg] = useState(themes['Pink Love'][0]);
  const [filter, setFilter] = useState('Natural'), [gap, setGap] = useState(30), [border, setBorder] = useState(8);
  const [names, setNames] = useState('miles of love ♡'), [date, setDate] = useState(new Date().toLocaleDateString());
  const [items, setItems] = useState<Item[]>([]), [sel, setSel] = useState(-1), [text, setText] = useState('');
  const [frame, setFrame] = useState<Frame | 'none' | 'original'>('original');
  const [order, setOrder] = useState([0, 1, 2, 3]), [photos, setPhotos] = useState<HTMLCanvasElement[][]>([]), [status, setStatus] = useState('');

  useEffect(() => {
    let live = true;
    Promise.all([0, 1, 2, 3].map(i => Promise.all([mine[i], theirs?.[i]].filter(Boolean).map(async s => filtered(await load(s!), filter)))))
      .then(p => live && setPhotos(p)).catch(() => setStatus('A photo could not be loaded. Go back and retake it.'));
    return () => { live = false; };
  }, [mine, theirs, filter]);

  useEffect(() => {
    let live = true;
    Promise.all(['60px Caveat', "60px 'Playfair Display'", '32px Nunito'].map(x => document.fonts.load(x))).finally(() => {
      const c = canvas.current;
      if (!live || !c || !photos.length) return;
      const list = order.slice(0, layout === '3 strip' || layout === 'Side by side' ? 3 : 4).map(i => photos[i]);
      const split = layout === 'Side by side';
      const cells = split ? list.flat() : list, cols = split || layout === '2×2' ? 2 : 1;
      const w = 900, h = 675, bare = frame === 'none', f = typeof frame === 'object' ? frame : null, pad = bare ? 0 : f ? PAD : 50, S = 4 / 3; // S keeps photos at capture resolution
      const W = pad * 2 + cols * w + (cols - 1) * gap;
      const rows = Math.ceil(cells.length / cols);
      const H = pad + rows * (h + gap) + (bare ? -gap : f?.caption ? 260 : 190);
      c.width = W * S; c.height = H * S;
      const g = c.getContext('2d')!, ink = f?.ink ?? themes[theme as keyof typeof themes][1];
      g.scale(S, S); g.imageSmoothingQuality = 'high'; if (f) paintBackground(g, W, H, f); else if (!bare) { g.fillStyle = bg; g.fillRect(0, 0, W, H); }
      cells.forEach((cell, n) => {
        const x = pad + (n % cols) * (w + gap), y = pad + Math.floor(n / cols) * (h + gap);
        drawCell(g, Array.isArray(cell) ? cell : [cell], x, y, w, h);
        if (border && !bare) { g.strokeStyle = f?.border ?? '#fff'; g.lineWidth = border; g.strokeRect(x, y, w, h); }
      });
      if (f) decorate(g, W, H, f);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink;
      if (f?.caption) caption(g, W, H - 190, f);
      if (!bare) { g.fillStyle = ink; g.font = '70px Caveat'; g.fillText(names, W / 2, H - 120, W - 300); g.font = '32px Nunito'; g.fillText(date, W / 2, H - 65); }
      widths.current = items.map(s => { g.font = `${80 * s.size}px Caveat`; g.fillStyle = ink; g.fillText(s.t, s.x * W, s.y * H); return g.measureText(s.t).width * S; });
    });
    return () => { live = false; };
  }, [photos, layout, theme, bg, gap, border, names, date, items, order, frame]);

  const [tab, setTab] = useState('Frames'), [moved, setMoved] = useState(-1), from = useRef(-1);
  const reorder = (i: number, j: number) => {
    if (i < 0 || i === j) return;
    const o = [...order]; [o[i], o[j]] = [o[j], o[i]]; setOrder(o); setMoved(o[j]); setTimeout(() => setMoved(-1), 700);
  };
  const move = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const r = canvas.current!.getBoundingClientRect();
    setItems(a => a.map((s, i) => i === sel ? { ...s, x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) } : s));
  };
  const add = (t: string) => { setItems([...items, { t, x: .5, y: .5, size: 1 }]); setSel(items.length); };
  const pick = (label: string, options: string[], value: string, fn: (v: string) => void) =>
    <fieldset><legend className="font-bold">{label}</legend><div className="flex flex-wrap gap-2">{options.map(o =>
      <button key={o} aria-pressed={o === value} className={`btn text-sm ${o === value && 'on'}`} onClick={() => fn(o)}>{o}</button>)}</div></fieldset>;
  async function save() {
    try { await set(Date.now(), { src: canvas.current!.toDataURL('image/png'), frame: typeof frame === 'object' ? frame.name : frame === 'none' ? 'No Frame' : theme }); setStatus('Saved to Memories.'); }
    catch { setStatus('Could not save. Your browser storage may be full or blocked; download it instead.'); }
  }
  const download = () => canvas.current!.toBlob(blob => {
    if (!blob) return setStatus('Could not create the PNG. Try a shorter layout.');
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'miles-of-love.png'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }, 'image/png');

  const share = () => canvas.current!.toBlob(async blob => {
    const file = blob && new File([blob], 'miles-of-love.png', { type: 'image/png' });
    if (!file || !navigator.canShare?.({ files: [file] })) return setStatus('Sharing is not supported in this browser. Use Download PNG instead.');
    try { await navigator.share({ files: [file], title: 'miles of love ♡' }); setStatus('Shared ♡'); }
    catch (e) { if ((e as Error).name !== 'AbortError') setStatus('Sharing failed. Use Download PNG instead.'); }
  }, 'image/png');

  return (
    <main className="max-w-6xl mx-auto px-3 py-3 flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
      <div className="contents lg:flex lg:flex-col lg:gap-3 lg:sticky lg:top-4">
        <div className="card !p-3 sticky top-2 z-10 lg:static">
        {!photos.length && <p>Developing your photos…</p>}
        <canvas ref={canvas} aria-label="Photo strip preview" className={`max-w-full max-h-[38svh] lg:max-h-[calc(100svh-19rem)] mx-auto rounded-lg shadow-md cursor-grab ${items.length ? 'touch-none' : ''}`}
          onPointerDown={e => {
            const r = e.currentTarget.getBoundingClientRect();
            const k = r.width / e.currentTarget.width;
            const i = items.findLastIndex((s, n) => Math.abs(r.left + s.x * r.width - e.clientX) < Math.max(22, widths.current[n] * k / 2) && Math.abs(r.top + s.y * r.height - e.clientY) < Math.max(22, 60 * s.size * k));
            setSel(i); drag.current = i >= 0; e.currentTarget.setPointerCapture(e.pointerId);
          }} onPointerMove={move} onPointerUp={() => (drag.current = false)} />
        </div>
        <div className="order-3 lg:order-none space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button className="btn primary" disabled={!photos.length} onClick={download}>Download PNG</button>
            <button className="btn" disabled={!photos.length} onClick={save}>Save to Memories</button>
            <button className="btn" disabled={!photos.length} onClick={share}>Share Our Memories ♡</button>
            <button className="btn" onClick={onBack}>Retake Photos</button>
          </div>
          <p role="status" className="text-center text-sm">{status}</p>
        </div>
      </div>
      <div className="card order-2 lg:order-none space-y-3 min-w-0">
        <div className="grid grid-cols-3 gap-2">{['Frames', 'Style', 'Stickers'].map(t => <button key={t} aria-pressed={tab === t} className={`btn ${tab === t ? 'primary' : ''}`} onClick={() => setTab(t)}>{t}</button>)}</div>
        <div hidden={tab !== 'Frames'} className="space-y-3">
        {pick('Frame', ['No Frame', 'Original Frame'], frame === 'none' ? 'No Frame' : frame === 'original' ? 'Original Frame' : '', v => setFrame(v === 'No Frame' ? 'none' : 'original'))}
        {pick('Original template', Object.keys(themes), frame === 'original' ? theme : '', t => { setFrame('original'); setTheme(t); setBg(themes[t as keyof typeof themes][0]); })}
          <FrameGallery selected={typeof frame === 'object' ? frame.id : ''} photo={photos[order[0]]} onUse={setFrame} />
        </div>
        <div hidden={tab !== 'Style'} className="space-y-3">
        {pick('Layout', ['3 strip', '4 strip', '2×2', ...(theirs ? ['Side by side'] : [])], layout, setLayout)}
        {pick('Filter', Object.keys(filters), filter, setFilter)}
        <label className="row">Background <input type="color" value={bg} onChange={e => setBg(e.target.value)} /></label>
        <label className="row">Spacing <input type="range" max="80" value={gap} onChange={e => setGap(+e.target.value)} /></label>
        <label className="row">Border <input type="range" max="30" value={border} onChange={e => setBorder(+e.target.value)} /></label>
        <p className="font-bold">Photo Order <small className="font-normal">(drag, or tap to move earlier)</small></p>
        <div className="grid grid-cols-4 gap-2 max-w-sm">{order.map((p, i) => <button key={p} draggable aria-label={`Move photo ${p + 1} earlier`}
          onDragStart={e => { from.current = i; e.dataTransfer.setData('text', String(i)); }} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); reorder(from.current, i); from.current = -1; }}
          onClick={() => reorder(i, (i + 3) % 4)} className={`thumb ${moved === p ? 'moved' : ''} ${layout === '3 strip' && i === 3 ? 'opacity-40' : ''}`}>
          <img src={mine[p]} alt="" draggable={false} /><span>{i + 1}</span></button>)}</div>
        </div>
        <div hidden={tab !== 'Stickers'} className="space-y-3">
        <p className="font-bold">Stickers (drag them on the strip)</p>
        <div className="flex flex-wrap gap-1">{stickers.map(s => <button key={s} className="btn" onClick={() => add(s)}>{s}</button>)}</div>
        <div className="flex gap-2"><input aria-label="Caption" placeholder="Write a little note" value={text} onChange={e => setText(e.target.value)} className="field flex-1 min-w-0" />
          <button className="btn" disabled={!text} onClick={() => { add(text); setText(''); }}>Add text</button></div>
        <button className="btn" disabled={!items[sel]} onClick={() => { setItems(items.filter((_, i) => i !== sel)); setSel(-1); }}>Remove selected {items[sel]?.t}</button>
        {items[sel] && <label className="block">Sticker size <input type="range" min="0.5" max="3" step="0.1" value={items[sel].size} onChange={e => setItems(items.map((s, i) => i === sel ? { ...s, size: +e.target.value } : s))} /></label>}
        <input aria-label="Names" value={names} onChange={e => setNames(e.target.value)} className="field" />
        <input aria-label="Date" value={date} onChange={e => setDate(e.target.value)} className="field" />
        </div>
      </div>
    </main>
  );
}
