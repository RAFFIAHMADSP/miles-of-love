import { BRAND } from './brand';
const mail = `mailto:${BRAND.email}?subject=${encodeURIComponent('Suggestion for miles of love ♡')}&body=${encodeURIComponent('Hi! I have a suggestion for miles of love.\n\nMy suggestion:\n\n[Write your suggestion here]\n\nThank you!')}`;
export default function Footer() {
  const links = Object.entries(BRAND.links).filter(([, u]) => u);
  return <footer className="mt-10 border-t-2 border-[#DCC8E8] bg-[#FFF8F2]/70 text-center text-sm">
    <div className="max-w-4xl mx-auto p-6 grid gap-6 sm:grid-cols-3">
      <div><h3 className="serif text-lg">About the Creator</h3>{BRAND.creator && <b>{BRAND.creator}</b>}<p>A little space built with love, for memories that deserve to stay.</p><p>Made with love ♡</p></div>
      <div><h3 className="serif text-lg">Connect With Me</h3>{links.length ? links.map(([n, u]) => <a key={n} href={u} target="_blank" rel="noopener noreferrer" className="btn inline-block m-1">↗ {n}</a>) : <p>Coming soon ♡</p>}</div>
      <div><h3 className="serif text-lg">Send Me a Suggestion</h3><p className="mb-2">Have an idea? I'd love to hear from you.</p>{BRAND.email ? <a className="btn inline-block" href={mail}>💌 Send a Suggestion</a> : <p>Coming soon ♡</p>}</div>
    </div>
    <p className="pb-4">© 2026 {BRAND.name}<br />Made with love, across every mile.</p>
  </footer>;
}
