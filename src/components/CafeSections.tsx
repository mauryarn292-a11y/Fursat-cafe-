import { useState } from "react";
import { Clock, Cookie, MapPin, Phone, Plus, Star } from "lucide-react";
import {
  CAFE_GALLERY,
  CAFE_INFO,
  FULL_MENU,
  MENU_CATEGORIES,
  MenuCategory,
  MenuItem,
  PHOTO_BASE,
} from "../lib/constants";
import { POLICIES, PolicyId } from "../lib/policies";
import { MenuConfigOverride } from "../lib/orders";

interface CafeSectionsProps {
  onAddMenuItem: (item: MenuItem) => void;
  onOpenLightbox: (src: string, title: string, caption: string) => void;
  onOpenCart: () => void;
  cartCount: number;
  menuOverrides?: Record<string, MenuConfigOverride>;
  allowThirdPartyMedia: boolean;
  onEnableThirdPartyMedia: () => void;
  onOpenPolicy: (id: PolicyId) => void;
  onOpenCookieSettings: () => void;
}

export function CafeSections({
  onAddMenuItem,
  onOpenLightbox,
  onOpenCart,
  cartCount,
  menuOverrides,
  allowThirdPartyMedia,
  onEnableThirdPartyMedia,
  onOpenPolicy,
  onOpenCookieSettings,
}: CafeSectionsProps) {
  const [category, setCategory] = useState<MenuCategory>("All");

  const resolvedMenu = FULL_MENU.map((item) => {
    const ov = menuOverrides?.[item.id];
    if (!ov) return { ...item, available: true };
    return {
      ...item,
      price: ov.price !== undefined ? ov.price : item.price,
      available: ov.available !== false,
    };
  });

  const visibleItems =
    category === "All"
      ? resolvedMenu
      : resolvedMenu.filter((i) => i.category === category);

  const featuredWithPhoto = visibleItems.filter((i) => i.image);
  const compactItems = visibleItems.filter((i) => !i.image);

  return (
    <div className="fursat-content">
      {/* ── Full Menu Section ─────────────────────────────────────────────── */}
      <section id="menu" className="fursat-section">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8B5E3C] mb-2">
              {CAFE_INFO.hindiName} · {CAFE_INFO.motto}
            </p>
            <h2 className="font-[Fraunces] text-4xl md:text-5xl font-extrabold text-[#3B2719] leading-[0.98] tracking-[-0.015em]">
              Full Café Menu
            </h2>
            <p className="mt-3 text-sm md:text-[15px] text-[#2F2219]/75 max-w-xl leading-relaxed">
              {CAFE_INFO.offerings}. All listed food prices match our printed café menu card.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() =>
                onOpenLightbox(
                  `${PHOTO_BASE}assets/fursat/menu-card.jpg`,
                  "Fursat Café Printed Menu Card",
                  "Burgers, Pizza, Pasta, Momos, Fries, Small Eats, Wraps, Maggie & Desserts",
                )
              }
              className="cta-outline"
            >
              View Menu Card
            </button>
            {cartCount > 0 && (
              <button type="button" onClick={onOpenCart} className="cta-mocha">
                View Order ({cartCount})
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div
          className="flex flex-wrap items-center gap-2 mb-10 pb-5 border-b border-[#2F2219]/12"
          role="tablist"
          aria-label="Filter menu by category"
        >
          {MENU_CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(cat)}
                className={`px-4 py-2 text-xs md:text-sm font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "bg-[#2F2219] text-[#F2ECE4]"
                    : "bg-[#E8DFD3] text-[#2F2219] hover:bg-[#DDD1C2]"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Photo Dish Grid */}
        {featuredWithPhoto.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-10 mb-14">
            {featuredWithPhoto.map((item) => (
              <article key={item.id} className="fursat-photo-card flex flex-col">
                <button
                  type="button"
                  onClick={() =>
                    item.image &&
                    onOpenLightbox(
                      item.image,
                      item.name,
                      `${item.category}${item.price ? ` · ₹${item.price}` : ""}${item.note ? ` · ${item.note}` : ""}`,
                    )
                  }
                  className="block w-full overflow-hidden rounded-xl bg-[#E3D9CD] aspect-[3/2] mb-4 cursor-pointer text-left"
                >
                  <img
                    src={item.image}
                    alt={item.name}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </button>
                <div className="flex items-start justify-between gap-3 mt-auto">
                  <div>
                    <div className="text-xs font-medium text-[#8B5E3C] mb-1">
                      {item.category}
                    </div>
                    <h3 className="font-[Fraunces] text-xl font-extrabold text-[#3B2719] leading-tight">
                      {item.name}
                    </h3>
                    {item.note && (
                      <p className="text-xs text-[#2F2219]/70 mt-1">{item.note}</p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span className="font-[Fraunces] text-lg font-extrabold text-[#3B2719] tabular-nums">
                      {item.price !== null ? `₹${item.price}` : "Ask"}
                    </span>
                    <button
                      type="button"
                      disabled={!item.available}
                      onClick={() => onAddMenuItem(item)}
                      className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                        item.available
                          ? "border-[#2F2219]/25 text-[#2F2219] hover:bg-[#8B5E3C] hover:border-[#8B5E3C] hover:text-[#F2ECE4] cursor-pointer"
                          : "border-[#9E4632]/30 text-[#8A2B17] bg-[#FBE9E5] cursor-not-allowed"
                      }`}
                    >
                      {item.available ? (
                        <>
                          <Plus size={12} /> Add
                        </>
                      ) : (
                        "Sold Out"
                      )}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Clean Two-Column Printed Price List for Remaining Items */}
        {compactItems.length > 0 && (
          <div className="pt-2">
            <h3 className="font-[Fraunces] text-2xl font-extrabold text-[#3B2719] mb-6">
              {featuredWithPhoto.length > 0 ? "More on the Board" : category}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-14 gap-y-0">
              {compactItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 py-4 border-b border-[#2F2219]/12"
                >
                  <div>
                    <div className="font-semibold text-[15px] text-[#3B2719]">
                      {item.name}
                    </div>
                    <div className="text-xs text-[#2F2219]/65 mt-0.5">
                      {item.category}
                      {item.note ? ` · ${item.note}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <span className="font-[Fraunces] text-base font-extrabold text-[#3B2719] tabular-nums">
                      {item.price !== null ? `₹${item.price}` : "Ask"}
                    </span>
                    <button
                      type="button"
                      disabled={!item.available}
                      onClick={() => onAddMenuItem(item)}
                      aria-label={item.available ? `Add ${item.name} to order` : `${item.name} is sold out`}
                      className={`inline-flex h-8 min-w-8 items-center justify-center rounded-full border px-2 text-[11px] font-bold transition-colors ${
                        item.available
                          ? "border-[#2F2219]/25 text-[#2F2219] hover:bg-[#8B5E3C] hover:border-[#8B5E3C] hover:text-[#F2ECE4] cursor-pointer"
                          : "border-[#9E4632]/30 text-[#8A2B17] bg-[#FBE9E5] cursor-not-allowed"
                      }`}
                    >
                      {item.available ? <Plus size={14} /> : "Out"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* ── Café Spaces & Review Highlight ────────────────────────────────── */}
      <section id="gallery" className="fursat-divider">
        <div className="fursat-section">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end mb-12">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8B5E3C] mb-2">
                Inside Fursat Café
              </p>
              <h2 className="font-[Fraunces] text-4xl md:text-5xl font-extrabold text-[#3B2719] leading-[0.98] tracking-[-0.015em]">
                Slow evenings on Kutchery Rd.
              </h2>
            </div>

            <div className="lg:col-span-5 lg:text-right">
              <div className="inline-flex items-center gap-2 text-[#3B2719] font-[Fraunces] text-2xl font-extrabold">
                <Star size={20} fill="#8B5E3C" stroke="#8B5E3C" />
                <span>{CAFE_INFO.motto}</span>
              </div>
              <p className="text-sm text-[#2F2219]/78 mt-1.5">
                {CAFE_INFO.timings} · {CAFE_INFO.instagramHandle}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {CAFE_GALLERY.map((photo) => (
              <figure key={photo.src} className="fursat-photo-card">
                <button
                  type="button"
                  onClick={() => onOpenLightbox(photo.src, photo.title, photo.caption)}
                  className="block w-full aspect-[4/3] overflow-hidden rounded-xl bg-[#E3D9CD] mb-3 cursor-pointer text-left"
                >
                  <img
                    src={photo.src}
                    alt={photo.title}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </button>
                <figcaption>
                  <div className="font-semibold text-sm text-[#3B2719]">{photo.title}</div>
                  <div className="text-xs text-[#2F2219]/68 mt-0.5">{photo.caption}</div>
                </figcaption>
              </figure>
            ))}
          </div>

          {/* ── Instagram Reel Showcase ───────────────────────────────────── */}
          <div className="mt-16 pt-14 border-t border-[#2F2219]/12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8B5E3C] mb-2">
                {CAFE_INFO.instagramHandle} · Reel
              </p>
              <h3 className="font-[Fraunces] text-3xl md:text-4xl font-extrabold text-[#3B2719] leading-[1.02] tracking-[-0.015em]">
                Step inside Fursat Café.
              </h3>
              <p className="mt-4 text-sm md:text-[15px] text-[#2F2219]/78 max-w-xl leading-relaxed">
                Watch our latest Instagram reel straight from Kutchery Rd, Nirala Nagar, Raebareli. If your browser blocks Instagram embeds, open the reel directly below.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href={CAFE_INFO.reelUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="cta-mocha inline-flex items-center justify-center no-underline"
                >
                  Watch Reel on Instagram
                </a>
                <a
                  href={CAFE_INFO.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="cta-outline inline-flex items-center justify-center no-underline"
                >
                  Follow {CAFE_INFO.instagramHandle}
                </a>
              </div>
            </div>

            <div className="lg:col-span-5 flex justify-center lg:justify-end">
              {allowThirdPartyMedia ? (
                <div className="relative w-full max-w-[340px] rounded-2xl overflow-hidden bg-white border border-[#2F2219]/12 shadow-lg">
                  <iframe
                    src={CAFE_INFO.reelEmbedUrl}
                    title="Fursat Café Instagram Reel"
                    className="w-full h-[540px] border-0 block bg-[#F5EFE7]"
                    allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                    allowFullScreen
                    loading="lazy"
                  />
                </div>
              ) : (
                <div className="relative w-full max-w-[340px] rounded-2xl overflow-hidden bg-[#EAE1D5] border border-[#2F2219]/14 shadow-lg p-7 flex flex-col items-center justify-center text-center min-h-[380px]">
                  <img
                    src={CAFE_INFO.instagramQr}
                    alt={`Instagram QR for ${CAFE_INFO.instagramHandle}`}
                    className="w-28 h-28 rounded-xl bg-white p-1.5 border border-[#2F2219]/10 object-contain mb-4 shadow-sm"
                  />
                  <div className="font-[Fraunces] text-xl font-extrabold text-[#3B2719]">
                    Instagram Reel Paused
                  </div>
                  <p className="text-xs leading-relaxed text-[#2F2219]/75 mt-2 mb-5">
                    Third-party cookies from Instagram are blocked until you allow them. Load the embedded Reel or watch directly on Instagram.
                  </p>
                  <div className="flex flex-col w-full gap-2.5">
                    <button
                      type="button"
                      onClick={onEnableThirdPartyMedia}
                      className="cta-mocha w-full"
                    >
                      Allow &amp; Load Reel
                    </button>
                    <a
                      href={CAFE_INFO.reelUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="cta-outline w-full inline-flex items-center justify-center no-underline"
                    >
                      Open on Instagram
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ── Visit & Footer ────────────────────────────────────────────────── */}
      <footer id="visit" className="fursat-divider bg-[#EAE1D5]">
        <div className="fursat-section">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 pb-14 border-b border-[#2F2219]/12">
            <div className="lg:col-span-4">
              <div className="font-[Fraunces] text-4xl font-extrabold text-[#3B2719] leading-[0.92] mb-3">
                {CAFE_INFO.name}
              </div>
              <p className="text-sm font-medium text-[#8B5E3C] mb-5">
                {CAFE_INFO.hindiName} · {CAFE_INFO.tagline}
              </p>
              <p className="text-sm leading-relaxed text-[#2F2219]/80 mb-6">
                {CAFE_INFO.amenities.join(" · ")}
              </p>
              <div className="flex flex-wrap gap-3">
                <a
                  href={`https://wa.me/${CAFE_INFO.phoneRaw}?text=${encodeURIComponent(
                    "Hi Fursat Café! I'd like to ask about the menu / place an order.",
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="cta-mocha inline-flex items-center justify-center no-underline"
                >
                  Order on WhatsApp
                </a>
                <a
                  href={CAFE_INFO.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="cta-outline inline-flex items-center justify-center no-underline"
                >
                  Instagram
                </a>
                <a
                  href={CAFE_INFO.mapsHref}
                  target="_blank"
                  rel="noreferrer"
                  className="cta-outline inline-flex items-center justify-center no-underline"
                >
                  Get Directions
                </a>
              </div>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#8B5E3C] mb-3">
                  <MapPin size={14} /> Address
                </div>
                <p className="text-sm leading-relaxed text-[#2F2219]/85">
                  {CAFE_INFO.address}
                </p>
              </div>

              <div>
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#8B5E3C] mb-3">
                  <Clock size={14} /> Timings
                </div>
                <p className="text-sm text-[#2F2219]/85">{CAFE_INFO.timings}</p>
                <p className="text-xs text-[#2F2219]/65 mt-1">{CAFE_INFO.statusLabel}</p>
              </div>

              <div>
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#8B5E3C] mb-3">
                  <Phone size={14} /> Phone
                </div>
                <a
                  href={CAFE_INFO.telHref}
                  className="text-sm font-semibold text-[#3B2719] underline underline-offset-4 hover:opacity-75 tabular-nums"
                >
                  {CAFE_INFO.phone}
                </a>
                <p className="text-xs text-[#2F2219]/65 mt-2">
                  Cash &amp; Google Pay accepted
                </p>
              </div>

              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8B5E3C] mb-3">
                  Follow
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onOpenLightbox(
                      CAFE_INFO.instagramQr,
                      `Fursat Café on Instagram (${CAFE_INFO.instagramHandle})`,
                      "Scan to follow @fursateindia on Instagram",
                    )
                  }
                  className="block w-24 h-24 rounded-xl overflow-hidden bg-white shadow-sm border border-[#2F2219]/10 cursor-pointer hover:scale-105 transition-transform"
                  aria-label="Enlarge Instagram QR code"
                >
                  <img
                    src={CAFE_INFO.instagramQr}
                    alt={`Instagram QR for ${CAFE_INFO.instagramHandle}`}
                    className="w-full h-full object-contain"
                  />
                </button>
                <a
                  href={CAFE_INFO.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="block mt-2 text-xs font-semibold text-[#3B2719] underline underline-offset-4 hover:opacity-75"
                >
                  {CAFE_INFO.instagramHandle}
                </a>
              </div>
            </div>
          </div>

          <div className="pt-7 space-y-5 text-xs text-[#2F2219]/68">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
              {POLICIES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onOpenPolicy(p.id)}
                  className="hover:text-[#3B2719] underline underline-offset-4 cursor-pointer"
                >
                  {p.title}
                </button>
              ))}
              <button
                type="button"
                onClick={onOpenCookieSettings}
                className="inline-flex items-center gap-1.5 font-semibold text-[#3B2719] hover:opacity-75 underline underline-offset-4 cursor-pointer"
              >
                <Cookie size={12} /> Cookie Settings
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-4 border-t border-[#2F2219]/10">
              <span>© {new Date().getFullYear()} {CAFE_INFO.name}, Raebareli</span>
              <a
                href={CAFE_INFO.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#3B2719] underline underline-offset-4"
              >
                {CAFE_INFO.instagramHandle} · {CAFE_INFO.shortAddress}
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
