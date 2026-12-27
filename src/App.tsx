/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { collection, limit, onSnapshot, query } from "firebase/firestore";
import { Navbar, NavbarHandle, NavSection } from "./components/Navbar";
import { SplashCanvas } from "./components/SplashCanvas";
import { ScrollFilmStage, ScrollFilmTelemetry } from "./components/ScrollFilmStage";
import { SpokeTagsCanvas, SpokeTagsHandle } from "./components/SpokeTagsCanvas";
import { BagCarouselStage } from "./components/BagCarouselStage";
import { CafeSections } from "./components/CafeSections";
import { CartItem, LightboxPayload, Overlays } from "./components/Overlays";
import { CafeChatWidget } from "./components/CafeChatWidget";
import { PolicyModal } from "./components/PolicyModal";
import { AuthModal } from "./components/AuthModal";
import { OrdersPanel } from "./components/OrdersPanel";
import { AdminDashboard } from "./components/AdminDashboard";
import { useAuth } from "./components/AuthContext";
import { db } from "./lib/firebase";
import { MenuConfigOverride } from "./lib/orders";
import {
  CookieBanner,
  CookieConsent,
  readStoredConsent,
  saveStoredConsent,
} from "./components/CookieBanner";
import { PolicyId } from "./lib/policies";
import { MenuItem, SIGNATURE_ITEMS, SignatureShowcaseItem } from "./lib/constants";

type OpenPanel = null | "notifications" | "search" | "cart" | "details" | "lightbox";

export default function App() {
  const { user, profile } = useAuth();
  const navRef = useRef<NavbarHandle | null>(null);
  const spokeRef = useRef<SpokeTagsHandle | null>(null);
  const sigRef = useRef<HTMLElement | null>(null);

  const [entered, setEntered] = useState(false);
  const [activeSection, setActiveSection] = useState<NavSection>("home");
  const [carouselWarm, setCarouselWarm] = useState(false);
  const [activeSigIndex, setActiveSigIndex] = useState(0);
  const [openPanel, setOpenPanel] = useState<OpenPanel>(null);
  const [inspectedItem, setInspectedItem] = useState<SignatureShowcaseItem | null>(null);
  const [lightbox, setLightbox] = useState<LightboxPayload | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [activePolicy, setActivePolicy] = useState<PolicyId | null>(null);
  const [cookieSettingsOpen, setCookieSettingsOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [ordersMode, setOrdersMode] = useState<null | "mine" | "admin">(null);
  const [highlightOrderId, setHighlightOrderId] = useState<string | null>(null);
  const [menuOverrides, setMenuOverrides] = useState<Record<string, MenuConfigOverride>>({});
  const [cookieConsent, setCookieConsent] = useState<CookieConsent | null>(() =>
    typeof window !== "undefined" ? readStoredConsent() : null,
  );

  // Sync live menu overrides (prices / sold-out toggles) managed in the Admin Panel
  useEffect(() => {
    const q = query(collection(db, "menuConfig"), limit(100));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const next: Record<string, MenuConfigOverride> = {};
        snap.docs.forEach((d) => {
          const data = d.data();
          next[d.id] = {
            price: typeof data.price === "number" ? data.price : data.price === null ? null : null,
            available: data.available !== false,
          };
        });
        setMenuOverrides(next);
      },
      () => {
        // Silently keep default printed menu if offline or rules still propagating
      },
    );
    return unsubscribe;
  }, []);

  const lastWarmRef = useRef(false);

  // Sync CSS --r, --ox, --oy for contained 1440x728 carousel frame
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);

    const updateFrameUnits = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const r = Math.min(vw / 1440, vh / 728);
      const ox = (vw - 1440 * r) * 0.5;
      const oy = (vh - 728 * r) * 0.5;
      document.documentElement.style.setProperty("--r", `${r}px`);
      document.documentElement.style.setProperty("--ox", `${ox}px`);
      document.documentElement.style.setProperty("--oy", `${oy}px`);
    };
    updateFrameUnits();
    window.addEventListener("resize", updateFrameUnits);
    return () => window.removeEventListener("resize", updateFrameUnits);
  }, []);

  // Track active nav section as user scrolls through Signatures / Menu / Café / Visit
  useEffect(() => {
    const updateActiveNav = () => {
      const vh = window.innerHeight;
      const y = window.scrollY;
      const visitEl = document.getElementById("visit");
      const galleryEl = document.getElementById("gallery");
      const menuEl = document.getElementById("menu");
      const sigEl = document.getElementById("signatures");

      if (visitEl && y + vh * 0.45 >= visitEl.offsetTop) {
        setActiveSection("visit");
      } else if (galleryEl && y + vh * 0.35 >= galleryEl.offsetTop) {
        setActiveSection("gallery");
      } else if (menuEl && y + vh * 0.35 >= menuEl.offsetTop) {
        setActiveSection("menu");
      } else if (sigEl && y + vh * 0.45 >= sigEl.offsetTop) {
        setActiveSection("signatures");
      } else {
        setActiveSection("home");
      }
    };
    window.addEventListener("scroll", updateActiveNav, { passive: true });
    updateActiveNav();
    return () => window.removeEventListener("scroll", updateActiveNav);
  }, []);

  // Keyboard navigation for the 3D carousel
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (adminOpen) {
        if (e.key === "Escape") setAdminOpen(false);
        return;
      }
      if (authModalOpen) {
        if (e.key === "Escape") setAuthModalOpen(false);
        return;
      }
      if (ordersMode) {
        if (e.key === "Escape") setOrdersMode(null);
        return;
      }
      if (cookieSettingsOpen) {
        if (e.key === "Escape") setCookieSettingsOpen(false);
        return;
      }
      if (activePolicy) {
        if (e.key === "Escape") setActivePolicy(null);
        return;
      }
      if (openPanel) {
        if (e.key === "Escape") setOpenPanel(null);
        return;
      }
      if (chatOpen) {
        if (e.key === "Escape") setChatOpen(false);
        return;
      }
      if (e.key === "ArrowLeft") {
        setActiveSigIndex((prev) => (prev - 1 + SIGNATURE_ITEMS.length) % SIGNATURE_ITEMS.length);
      } else if (e.key === "ArrowRight") {
        setActiveSigIndex((prev) => (prev + 1) % SIGNATURE_ITEMS.length);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openPanel, chatOpen, activePolicy, cookieSettingsOpen, authModalOpen, ordersMode, adminOpen]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  const handleFrameUpdate = useCallback(
    (data: ScrollFilmTelemetry) => {
      // Once past the film, keep the navbar cleanly visible over the linen café sections
      const pastFilm = window.scrollY > window.innerHeight * 4.2;
      const pastSignatures = window.scrollY > window.innerHeight * 5.2;
      navRef.current?.setOpacity(reducedMotion || pastFilm ? 1 : data.navOpacity);
      navRef.current?.setScrolled(pastSignatures);
      spokeRef.current?.update(data.reelTime, data.vortexShift);

      const warmNow = reducedMotion || pastFilm || data.revealProgress > 0.35;
      if (warmNow !== lastWarmRef.current) {
        lastWarmRef.current = warmNow;
        setCarouselWarm(warmNow);
      }
    },
    [reducedMotion],
  );

  const handleNavigate = useCallback((section: NavSection) => {
    if (section === "home") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const target = document.getElementById(section);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  const addItemToCart = useCallback(
    (id: string, name: string, category: string, price: number | null) => {
      setCart((prev) => {
        const existing = prev.find((i) => i.id === id);
        if (existing) {
          return prev.map((i) => (i.id === id ? { ...i, qty: i.qty + 1 } : i));
        }
        return [...prev, { id, name, category, price, qty: 1 }];
      });
      showToast(`Added ${name} to order`);
    },
    [showToast],
  );

  const handleAddSignatureItem = useCallback(
    (item: SignatureShowcaseItem) => {
      addItemToCart(item.id, item.name, item.category, item.price);
    },
    [addItemToCart],
  );

  const handleAddMenuItem = useCallback(
    (item: MenuItem) => {
      addItemToCart(item.id, item.name, item.category, item.price);
    },
    [addItemToCart],
  );

  const handleUpdateQty = useCallback((id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.id === id ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0),
    );
  }, []);

  const handleOpenLightbox = useCallback((src: string, title: string, caption: string) => {
    setLightbox({ src, title, caption });
    setOpenPanel("lightbox");
  }, []);

  const handleSaveConsent = useCallback(
    (next: CookieConsent) => {
      setCookieConsent(next);
      saveStoredConsent(next);
      showToast("Cookie preferences saved");
    },
    [showToast],
  );

  const handleEnableThirdPartyMedia = useCallback(() => {
    const next: CookieConsent = {
      essential: true,
      preferences: cookieConsent?.preferences ?? true,
      thirdPartyMedia: true,
      updatedAt: new Date().toISOString(),
    };
    setCookieConsent(next);
    saveStoredConsent(next);
    showToast("Instagram Reel enabled");
  }, [cookieConsent, showToast]);

  const cartCount = cart.reduce((sum, i) => sum + i.qty, 0);
  const allowThirdPartyMedia = cookieConsent?.thirdPartyMedia ?? false;

  return (
    <main>
      <Navbar
        ref={navRef}
        activeSection={activeSection}
        cartCount={cartCount}
        onNavigate={handleNavigate}
        onOpenNotifications={() => setOpenPanel("notifications")}
        onOpenSearch={() => setOpenPanel("search")}
        onOpenCart={() => setOpenPanel("cart")}
        onOpenAuth={() => setAuthModalOpen(true)}
        isSignedIn={Boolean(user)}
        userPhotoURL={user?.photoURL}
        userInitial={(profile?.displayName || user?.displayName || user?.email || "U")
          .charAt(0)
          .toUpperCase()}
      />

      <SplashCanvas
        onEnter={() => setEntered(true)}
        onComplete={() => setEntered(true)}
      />

      <ScrollFilmStage
        entered={entered}
        getNavHeight={() => navRef.current?.getHeight() ?? 140}
        getStreamCanvas={() => navRef.current?.getStreamCanvas() ?? null}
        onFrameUpdate={handleFrameUpdate}
      />

      <SpokeTagsCanvas ref={spokeRef} />

      {/* Section 2: Interactive 3D Signature Ring Carousel */}
      <section ref={sigRef} className="products-anchor" id="signatures">
        <BagCarouselStage
          isWarm={carouselWarm}
          activeIndex={activeSigIndex}
          onActiveIndexChange={setActiveSigIndex}
          onAddToCart={handleAddSignatureItem}
          onInspectItem={(item) => {
            setInspectedItem(item);
            setOpenPanel("details");
          }}
          onJumpToMenu={() => handleNavigate("menu")}
        />
      </section>

      {/* Sections 3–5: Full Printed Menu, Café Gallery, Reviews & Visit Footer */}
      <CafeSections
        onAddMenuItem={handleAddMenuItem}
        onOpenLightbox={handleOpenLightbox}
        onOpenCart={() => setOpenPanel("cart")}
        cartCount={cartCount}
        menuOverrides={menuOverrides}
        allowThirdPartyMedia={allowThirdPartyMedia}
        onEnableThirdPartyMedia={handleEnableThirdPartyMedia}
        onOpenPolicy={(id) => setActivePolicy(id)}
        onOpenCookieSettings={() => setCookieSettingsOpen(true)}
      />

      <Overlays
        openPanel={openPanel}
        inspectedItem={inspectedItem}
        lightbox={lightbox}
        cart={cart}
        menuOverrides={menuOverrides}
        onClose={() => setOpenPanel(null)}
        onAddMenuItem={handleAddMenuItem}
        onAddSignatureItem={handleAddSignatureItem}
        onUpdateQty={handleUpdateQty}
        onClearCart={() => setCart([])}
        onOpenAuth={() => setAuthModalOpen(true)}
        onOrderPlaced={(orderId, orderCode) => {
          setOpenPanel(null);
          setHighlightOrderId(orderId);
          setOrdersMode("mine");
          showToast(`Order ${orderCode} placed!`);
        }}
        onOpenMyOrders={() => {
          setHighlightOrderId(null);
          setOrdersMode("mine");
        }}
      />

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onOpenOrders={(mode) => {
          if (mode === "admin") {
            setAdminOpen(true);
            return;
          }
          setHighlightOrderId(null);
          setOrdersMode(mode);
        }}
        onSuccessToast={showToast}
      />

      <OrdersPanel
        mode={ordersMode}
        highlightOrderId={highlightOrderId}
        onSwitchMode={(mode) => {
          if (mode === "admin") {
            setOrdersMode(null);
            setAdminOpen(true);
            return;
          }
          setOrdersMode(mode);
        }}
        onClose={() => setOrdersMode(null)}
        onOpenAuth={() => setAuthModalOpen(true)}
        onToast={showToast}
      />

      <AdminDashboard
        isOpen={adminOpen}
        menuOverrides={menuOverrides}
        onClose={() => setAdminOpen(false)}
        onToast={showToast}
      />

      <CafeChatWidget
        visible={entered || reducedMotion}
        isOpen={chatOpen}
        onToggle={setChatOpen}
        onOpenPolicy={(id) => setActivePolicy(id)}
      />

      <CookieBanner
        visible={entered || reducedMotion}
        consent={cookieConsent}
        settingsOpen={cookieSettingsOpen}
        onSaveConsent={handleSaveConsent}
        onOpenSettings={() => setCookieSettingsOpen(true)}
        onCloseSettings={() => setCookieSettingsOpen(false)}
        onOpenPolicy={(id) => setActivePolicy(id)}
      />

      <PolicyModal
        activePolicy={activePolicy}
        onSelectPolicy={(id) => setActivePolicy(id)}
        onOpenCookieSettings={() => setCookieSettingsOpen(true)}
        onClose={() => setActivePolicy(null)}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] rounded-full px-5 py-2.5 text-xs font-semibold shadow-lg pointer-events-none"
          style={{ backgroundColor: "#2F2219", color: "#F2ECE4" }}
        >
          {toast}
        </div>
      )}
    </main>
  );
}
