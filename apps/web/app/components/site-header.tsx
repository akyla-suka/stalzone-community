
import Link from 'next/link';

export default function SiteHeader() {
  return (
    <header className="topbar">
      <Link href="/" className="brand">
        <div className="brand-mark">S</div>
        <div>
          <div className="brand-name">STALZONE</div>
          <div className="brand-subtitle">COMMUNITY</div>
        </div>
      </Link>

      <nav className="top-navigation">
        <Link href="/">Аналитика</Link>
        <Link href="/catalog">Каталог</Link>
      </nav>

      <div className="connection-status">
        <span className="status-indicator online" />
        STALZONE
      </div>
    </header>
  );
}
