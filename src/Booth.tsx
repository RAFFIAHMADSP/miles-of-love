import { useEffect, useRef, useState } from 'react';
import { useRoom } from './room';

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
type Props = { active: boolean; shots: string[]; setShots: (s: string[]) => void; onDone: (mine: string[], theirs: string[] | null) => void };

export default function Booth({ active, shots, setShots, onDone }: Props) {
  const video = useRef<HTMLVideoElement>(null), busy = useRef(false), latest = useRef(shots);
  latest.current = shots;
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [cams, setCams] = useState(1), [ready, setReady] = useState(false), [tries, setTries] = useState(0);
  const [count, setCount] = useState(0), [slot, setSlot] = useState(0), [msg, setMsg] = useState('');
  const [ldr, setLdr] = useState(false), [input, setInput] = useState(''), [joining, setJoining] = useState(false);
  const room = useRoom(() => { if (active) auto(); });
  const [shooting, setShooting] = useState(false), [camError, setCamError] = useState(''), [failed, setFailed] = useState<number[]>([]), [confirm, setConfirm] = useState(false);
  useEffect(() => { if (room.code) setLdr(true); setFailed([]); setConfirm(false); }, [room.code]);
  useEffect(() => {
    if (room.mine.some((p, i) => p && !latest.current[i])) setShots([0, 1, 2, 3].map(i => latest.current[i] || room.mine[i]));
  }, [room.mine]);
  const attempt = async (job: () => Promise<unknown>) => {
    setJoining(true); setMsg('');
    try { await job(); } catch (e) { setMsg((e as Error).message); }
    setJoining(false);
  };

  useEffect(() => {
    if (!active) return;
    let stream: MediaStream | undefined, gone = false;
    setReady(false); setCamError('');
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'SecurityError');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
        if (gone) return stream.getTracks().forEach(t => t.stop());
        video.current!.srcObject = stream;
        stream.getVideoTracks()[0].onended = () => { setReady(false); setCamError('The camera stopped. Tap Try again.'); };
        await video.current!.play().catch(() => {});
        setCams((await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput').length);
      } catch (e) {
        const why: Record<string, string> = { NotAllowedError: 'Camera access is blocked. Allow it in your browser settings.', NotFoundError: 'No camera was found on this device.', NotReadableError: 'Another app is using your camera. Close it first.', SecurityError: 'The camera only works over HTTPS or on localhost.' };
        if (!gone) setCamError(why[(e as Error).name] ?? 'The camera could not start.');
      }
    })();
    return () => { gone = true; stream?.getTracks().forEach(t => t.stop()); setReady(false); };
  }, [facing, tries, active]);

  async function shoot(i: number) {
    for (let n = 3; n; n--) { setCount(n); await wait(900); }
    setCount(0);
    const v = video.current;
    if (!v?.videoWidth) return;
    const c = document.createElement('canvas'); c.width = 1200; c.height = 900;
    const g = c.getContext('2d')!, s = Math.max(1200 / v.videoWidth, 900 / v.videoHeight);
    if (facing === 'user') { g.translate(1200, 0); g.scale(-1, 1); }
    g.drawImage(v, (1200 - v.videoWidth * s) / 2, (900 - v.videoHeight * s) / 2, v.videoWidth * s, v.videoHeight * s);
    const photo = c.toDataURL('image/jpeg', .92);
    const next = [...latest.current]; next[i] = photo; latest.current = next; setShots(next);
    await sendPhoto(i, photo);
  }
  async function sendPhoto(i: number, photo: string) {
    try { await room.send(i, photo); setFailed(f => f.filter(n => n !== i)); }
    catch { setFailed(f => [...f.filter(n => n !== i), i]); }
  }
  async function run(list: number[]) {
    if (busy.current || !video.current?.videoWidth) return;
    busy.current = true; setShooting(true);
    for (const i of list) { setSlot(i); await shoot(i); await wait(600); }
    busy.current = false; setShooting(false);
  }
  const auto = () => run([0, 1, 2, 3]);
  const full = (a: string[]) => [0, 1, 2, 3].every(i => a[i]);

  return (
    <main className="max-w-2xl mx-auto p-4 space-y-3 text-center">
      <div className="flex justify-center gap-2">
        <button className={`btn ${!ldr && 'on'}`} onClick={() => { setLdr(false); room.leave(); }}>Solo</button>
        <button className={`btn ${ldr && 'on'}`} onClick={() => setLdr(true)}>Long distance</button>
      </div>
      {ldr && <div className="card space-y-2">
        {room.code ? <>
          <p>Room <b className="text-2xl tracking-widest select-all">{room.code}</b> <button className="underline" onClick={() => navigator.clipboard.writeText(room.code).then(() => setMsg('Code copied.'), () => setMsg('Select the code to copy it.'))}>Copy</button></p>
          <p role="status">{room.status === 'live' ? '🟢 Connected' : room.status === 'connecting' ? '🟡 Connecting…' : '🔴 Reconnecting…'} · {room.online ? '💗 You are both here' : 'Your love is not here yet'}</p>
          <button className="underline text-sm" disabled={joining} onClick={() => confirm ? attempt(async () => { await room.destroy(); setShots([]); }) : setConfirm(true)}>{confirm ? 'Tap again to delete this room and both people’s photos' : 'Delete room and photos'}</button>
        </> : <div className="flex flex-wrap justify-center gap-2">
          <button className="btn on" disabled={joining} onClick={() => attempt(async () => { await room.create(); setShots([]); })}>{joining ? 'Opening…' : 'Create a room'}</button>
          <input aria-label="Room code" placeholder="Room code" maxLength={10} value={input} onChange={e => setInput(e.target.value)} className="btn w-40 uppercase" />
          <button className="btn" disabled={!input || joining} onClick={() => attempt(async () => { await room.join(input); setShots([]); })}>Join room</button>
        </div>}
      </div>}
      {(msg || room.error) && <p role="alert" className="card">{msg || room.error}</p>}
      {camError && <p role="alert" className="card">{camError} <button className="underline" onClick={() => setTries(tries + 1)}>Try again</button></p>}
      {failed.length > 0 && <button className="btn" onClick={() => failed.forEach(i => sendPhoto(i, shots[i]))}>{failed.length} photo(s) not sent. Resend</button>}
      <div className="card !p-3 relative w-full mx-auto max-w-[80svh]">
        <video ref={video} autoPlay muted playsInline onLoadedData={() => setReady(true)} className={`w-full aspect-4/3 object-cover rounded-2xl bg-pink-100 ${facing === 'user' && '-scale-x-100'}`} />
        {!ready && !camError && <p className="absolute inset-0 grid place-items-center">Opening your camera…</p>}
        {count > 0 && <b aria-live="assertive" className="absolute inset-0 grid place-items-center text-9xl text-white drop-shadow-lg">{count}</b>}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <button className="btn on" disabled={!ready || shooting || (ldr && !room.code)} onClick={auto}>Take 4 photos</button>
        <button className="btn" disabled={!ready || shooting || (ldr && !room.code)} onClick={() => run([slot])}>{shots[slot] ? 'Retake' : 'Take'} photo {slot + 1}</button>
        {room.online && <button className="btn" disabled={!ready || shooting} onClick={room.startBoth}>Shoot together</button>}
        {cams > 1 && <button className="btn" disabled={shooting} onClick={() => setFacing(facing === 'user' ? 'environment' : 'user')}>Flip camera</button>}
      </div>
      {(ldr && room.code ? [['You', shots], ['Them', room.theirs]] as const : [['You', shots]] as const).map(([who, list]) =>
        <div key={who} className="grid grid-cols-4 gap-2">
          {[0, 1, 2, 3].map(i => <button key={i} disabled={who === 'Them'} aria-label={`${who}, photo ${i + 1}`} onClick={() => setSlot(i)}
            className={`aspect-4/3 rounded-lg overflow-hidden bg-white border-2 ${who === 'You' && slot === i ? 'border-pink-500' : 'border-white'}`}>
            {list[i] ? <img src={list[i]} alt="" /> : `${who} ${i + 1}`}</button>)}
        </div>)}
      <button className="btn on text-lg" disabled={!full(shots) || (ldr && !full(room.theirs))} onClick={() => onDone(shots, ldr ? room.theirs : null)}>Decorate our strip ♡</button>
    </main>
  );
}
