export type Frame = { id: string; name: string; cat: string; desc: string; bg: string; border: string; ink: string; accent: string; pattern: string; deco: string[]; caption?: string; font?: string; size?: number };
const rows = `racing|Racing Adventure|Cartoon|Checkered flags and speed|#c92a2a|#ffd43b|#fff|#111|check|🏁 🛞 🏎️ 🏆
toy|Toy Adventure|Cartoon|Space pals and cowboys|#5f3dc4|#69db7c|#fff|#74c0fc|dots|👽 🤠 ☁️ ⭐ 🚀
sea|Underwater World|Cartoon|Bubbles and reef friends|#99e9f2|#fff|#0b525b|#fff|dots|🐠 🫧 🪸 🐙 🌿
cute|Cute Cartoon|Cartoon|Bear, bunny and cat|#ffe3ec|#fff|#786184|#fff|dots|🐻 🐰 🐱 🧸
manga|Anime & Manga|Cartoon|Comic halftone pop|#fff|#111|#111|#ced4da|dots|💥 ✨ 💬 ⭐
love|Love Edition|Romantic|Hearts, ribbons, letters|#E8C4D0|#FFF8F2|#7a3e55|#FFF8F2|dots|💗 🌷 🎀 💌
retro|Retro Edition|Retro|Analog camera warmth|#d8c3a5|#f8f0e3|#4a3526|#bfa481|stripes|📷 🎞️ 🕰️
mini|Minimalist Edition|Minimalist|Quiet cream border|#FFF8F2|#E8C4D0|#786184|#fff|none|
galaxy|Galaxy Adventure|Cartoon|Planets under the stars|#1f1a44|#B9A5D2|#FFF8F2|#B9A5D2|dots|🪐 🌙 👩‍🚀 🌟
summer|Summer Vacation|Seasonal|Sun, sand and sea|#ffe066|#fff|#0b525b|#66d9e8|stripes|☀️ 🌴 🥥 🌊 🐚
halloween|Halloween Edition|Seasonal|Friendly spooky night|#4c2a85|#ff922b|#fff4e6|#ff922b|dots|🎃 👻 ⭐ 🦇
xmas|Christmas Edition|Seasonal|Snow and ornaments|#1e5b3a|#c92a2a|#FFF8F2|#FFF8F2|dots|🎄 ❄️ ⭐ 🎁`;
export const FRAMES: Frame[] = rows.split('\n').map(r => {
  const [id, name, cat, desc, bg, border, ink, accent, pattern, deco] = r.split('|');
  return { id, name, cat, desc, bg, border, ink, accent, pattern, deco: deco ? deco.split(' ') : [] };
});
export const PAD = 90;
export function drawCell(g: CanvasRenderingContext2D, parts: HTMLCanvasElement[], x: number, y: number, w: number, h: number) {
  const pw = w / parts.length, sw = 1200 / parts.length;
  parts.forEach((img, k) => g.drawImage(img, (1200 - sw) / 2, 0, sw, 900, x + k * pw, y, pw, h));
}
export function paintBackground(g: CanvasRenderingContext2D, W: number, H: number, f: Frame) {
  g.fillStyle = f.bg; g.fillRect(0, 0, W, H); g.fillStyle = f.accent;
  if (f.pattern === 'check') for (let x = 0; x < W; x += 24) { const o = (x / 24) % 2 * 24; g.fillRect(x, o, 24, 24); g.fillRect(x, H - 48 + o, 24, 24); }
  if (f.pattern === 'dots') for (let y = 20; y < H; y += 46) for (let x = 20; x < W; x += 46) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
  if (f.pattern === 'stripes') for (let y = 0; y < H; y += 60) g.fillRect(0, y, W, 8);
}
// Drawn only in the margins and footer, so faces are never covered
export function decorate(g: CanvasRenderingContext2D, W: number, H: number, f: Frame) {
  if (!f.deco.length) return;
  let n = 0; g.font = '66px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = f.ink;
  const put = (x: number, y: number) => g.fillText(f.deco[n++ % f.deco.length], x, y);
  for (let x = PAD; x <= W - PAD; x += 230) put(x, PAD / 2 + 8);
  for (let y = 260; y < H - 340; y += 320) { put(PAD / 2, y); put(W - PAD / 2, y + 160); }
  put(PAD, H - 110); put(W - PAD, H - 110);
}
export function caption(g: CanvasRenderingContext2D, W: number, y: number, f: Frame) {
  g.fillStyle = f.ink; g.textAlign = 'center'; g.font = `${f.size ?? 56}px ${f.font ?? 'Caveat'}`; g.fillText(f.caption!, W / 2, y, W - 120);
}
