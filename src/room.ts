import { createClient, type RealtimeChannel } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';

const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const sb = url && key ? createClient(url, key) : null;
function client() { if (!sb) throw new Error('Long distance needs your Supabase keys in .env.'); return sb; }
const box = () => client().storage.from('booth');
async function userId() {
  const { data } = await client().auth.getSession();
  if (data.session) return data.session.user.id;
  const res = await client().auth.signInAnonymously();
  if (res.error) throw res.error;
  return res.data.user!.id;
}
const same = (a: string[], b: string[]) => a.join() === b.join() ? a : b;
export type Status = 'connecting' | 'live' | 'offline';

export function useRoom(onStart: () => void) {
  const [session, setSession] = useState<{ code: string; uid: string } | null>(null);
  const [mine, setMine] = useState<string[]>([]), [theirs, setTheirs] = useState<string[]>([]);
  const [online, setOnline] = useState(false), [status, setStatus] = useState<Status>('connecting'), [error, setError] = useState('');
  const channel = useRef<RealtimeChannel | null>(null), cache = useRef(new Map<string, string>());
  const start = useRef(onStart); start.current = onStart;

  async function open(fn: 'create_room' | 'join_room', args?: { p_code: string }) {
    const uid = await userId();
    const { data, error } = await client().rpc(fn, args);
    if (error) throw new Error(error.message);
    try { localStorage.setItem('room', data); } catch { /* private mode */ }
    setError(''); setSession({ code: data, uid });
  }
  function leave() {
    try { localStorage.removeItem('room'); } catch { /* private mode */ }
    setSession(null); setMine([]); setTheirs([]); setOnline(false); setError('');
  }

  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem('room'); } catch { /* private mode */ }
    if (saved && sb) open('join_room', { p_code: saved }).catch(e => setError(`Could not reopen room ${saved}: ${e.message}`));
  }, []);

  useEffect(() => {
    if (!session) return;
    const { code, uid } = session;
    let live = true, running = false, again = false, partner = '', ch: RealtimeChannel | undefined;
    setStatus('connecting');
    const folder = async (id: string) => {
      const { data, error } = await box().list(`${code}/${id}`);
      if (error) throw error;
      const out: string[] = [];
      for (const f of data) {
        const path = `${code}/${id}/${f.name}`, k = path + f.updated_at;
        let u = cache.current.get(k);
        if (!u) {
          const res = await box().download(path, {}, { cache: 'no-store' });
          if (res.error) throw res.error;
          cache.current.set(k, u = URL.createObjectURL(res.data));
        }
        out[parseInt(f.name)] = u;
      }
      return out;
    };
    const presence = () => setOnline(!!partner && partner in (ch?.presenceState() ?? {}));
    // one sync at a time; a request during a sync queues another pass
    const pull = async () => {
      if (running) { again = true; return; }
      running = true;
      do {
        again = false;
        try {
          const { data, error } = await client().from('rooms').select('a,b').eq('code', code).maybeSingle();
          if (error) throw error;
          if (!data) { if (live) { leave(); setError('This room and its photos were deleted.'); } break; }
          partner = (data.a === uid ? data.b : data.a) ?? '';
          const [m, t] = await Promise.all([folder(uid), partner ? folder(partner) : []]);
          if (!live) break;
          setMine(p => same(p, m)); setTheirs(p => same(p, t)); presence(); setError('');
        } catch { if (live) setError('Could not sync photos. Retrying…'); }
      } while (again && live);
      running = false;
    };
    (async () => {
      await client().realtime.setAuth();
      if (!live) return;
      ch = client().channel(`room:${code}`, { config: { private: true, broadcast: { ack: true }, presence: { key: uid } } });
      ch.on('broadcast', { event: 'photo' }, pull)
        .on('broadcast', { event: 'start' }, () => start.current())
        .on('presence', { event: 'sync' }, () => { presence(); pull(); })
        .subscribe(s => {
          if (!live) return;
          setStatus(s === 'SUBSCRIBED' ? 'live' : 'offline');
          if (s === 'SUBSCRIBED') { ch!.track({}); pull(); }
        });
      channel.current = ch;
    })();
    pull();
    const timer = setInterval(pull, 6000); // covers missed realtime messages
    return () => { live = false; clearInterval(timer); if (ch) client().removeChannel(ch); channel.current = null; };
  }, [session]);

  return {
    code: session?.code ?? '', mine, theirs, online, status, error, leave,
    create: () => open('create_room'),
    join: (input: string) => open('join_room', { p_code: input }),
    async send(i: number, photo: string) {
      if (!session) return;
      const blob = await (await fetch(photo)).blob();
      for (let attempt = 1; ; attempt++) {
        const { error } = await box().upload(`${session.code}/${session.uid}/${i}.jpg`, blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '0' });
        if (!error) break;
        if (attempt === 3) throw error;
        await new Promise(r => setTimeout(r, attempt * 1000));
      }
      channel.current?.send({ type: 'broadcast', event: 'photo', payload: {} });
    },
    async destroy() {
      if (!session) return;
      const { data, error } = await client().from('rooms').select('a,b').eq('code', session.code).single();
      if (error) throw error;
      const paths = [data.a, data.b].filter(Boolean).flatMap(id => [0, 1, 2, 3].map(i => `${session.code}/${id}/${i}.jpg`));
      const removed = await box().remove(paths);
      if (removed.error) throw removed.error;
      const res = await client().rpc('delete_room', { p_code: session.code });
      if (res.error) throw res.error;
      leave();
    },
    async startBoth() {
      if (await channel.current?.send({ type: 'broadcast', event: 'start', payload: {} }) === 'ok') start.current();
      else setError('Could not reach your partner. Try again.');
    },
  };
}
