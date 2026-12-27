import { forwardRef, useImperativeHandle, useRef } from "react";

export type NavSection = "home" | "signatures" | "menu" | "gallery" | "visit";

interface NavbarProps {
  activeSection: NavSection;
  cartCount: number;
  onNavigate: (section: NavSection) => void;
  onOpenNotifications: () => void;
  onOpenSearch: () => void;
  onOpenCart: () => void;
  onOpenAuth: () => void;
  isSignedIn: boolean;
  userPhotoURL?: string | null;
  userInitial?: string;
}

export interface NavbarHandle {
  setOpacity: (opacity: number) => void;
  setScrolled: (scrolled: boolean) => void;
  getHeight: () => number;
  getStreamCanvas: () => HTMLCanvasElement | null;
}

const NAV_ITEMS: { id: NavSection; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "signatures", label: "Signatures" },
  { id: "menu", label: "Menu" },
  { id: "gallery", label: "Café" },
  { id: "visit", label: "Visit" },
];

export const Navbar = forwardRef<NavbarHandle, NavbarProps>(function Navbar(
  {
    activeSection,
    cartCount,
    onNavigate,
    onOpenNotifications,
    onOpenSearch,
    onOpenCart,
    onOpenAuth,
    isSignedIn,
    userPhotoURL,
    userInitial,
  },
  ref,
) {
  const headerRef = useRef<HTMLElement | null>(null);
  const streamRef = useRef<HTMLCanvasElement | null>(null);

  useImperativeHandle(ref, () => ({
    setOpacity(opacity: number) {
      const el = headerRef.current;
      if (!el) return;
      const clamped = Math.max(0, Math.min(1, opacity));
      el.style.opacity = String(clamped);
      if (clamped > 0.5) {
        el.classList.remove("nav-hidden");
      } else {
        el.classList.add("nav-hidden");
      }
    },
    setScrolled(scrolled: boolean) {
      const el = headerRef.current;
      if (!el) return;
      el.classList.toggle("nav-scrolled", scrolled);
    },
    getHeight() {
      return headerRef.current ? headerRef.current.offsetHeight : 140;
    },
    getStreamCanvas() {
      return streamRef.current;
    },
  }));

  return (
    <>
      <header ref={headerRef} className="site-nav" style={{ opacity: 1 }}>
        <a
          href="#home"
          className="site-logo site-nav__interactive"
          onClick={(e) => {
            e.preventDefault();
            onNavigate("home");
          }}
        >
          FURSAT
          <br />
          CAFÉ
        </a>

        <nav className="site-links site-nav__interactive" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="site-link"
              data-active={activeSection === item.id ? "true" : "false"}
              onClick={() => onNavigate(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="site-tools site-nav__interactive">
          <button
            type="button"
            className="tool-icon-btn"
            aria-label="Café updates"
            onClick={onOpenNotifications}
            title="Café highlights"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 10a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 15 6 10Z" />
              <path d="M10 19.5a2.2 2.2 0 0 0 4 0" />
            </svg>
          </button>

          <button
            type="button"
            className="tool-icon-btn"
            aria-label="Search menu"
            onClick={onOpenSearch}
            title="Search menu"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="m15.5 15.5 5 5" />
            </svg>
          </button>

          <button
            type="button"
            className="tool-icon-btn"
            aria-label={isSignedIn ? "Account and my orders" : "Login or sign up"}
            onClick={onOpenAuth}
            title={isSignedIn ? "Account & Orders" : "Login / Sign Up"}
          >
            {isSignedIn && userPhotoURL ? (
              <img
                src={userPhotoURL}
                alt="Account"
                className="w-6 h-6 rounded-full object-cover border border-[#2F2219]/20"
              />
            ) : isSignedIn && userInitial ? (
              <span className="w-6 h-6 rounded-full bg-[#8B5E3C] text-[#F2ECE4] text-[11px] font-bold flex items-center justify-center">
                {userInitial}
              </span>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="8" r="4" />
                <path d="M5 20a7 7 0 0 1 14 0" />
              </svg>
            )}
          </button>

          <button type="button" className="signin-pill" onClick={onOpenCart}>
            {cartCount > 0 ? `Order (${cartCount})` : "Order"}
          </button>
        </div>
      </header>

      <canvas id="streamCanvas" ref={streamRef} aria-hidden="true" />
    </>
  );
});
