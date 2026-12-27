import { useEffect, useState } from "react";
import { ClipboardList, MapPin, Minus, Plus, Search, Star, X } from "lucide-react";
import {
  CAFE_INFO,
  FULL_MENU,
  MenuItem,
  SignatureShowcaseItem,
} from "../lib/constants";
import { BLUEPRINT_LIMITS } from "../lib/firebase";
import {
  calcDeliveryFee,
  FREE_DELIVERY_THRESHOLD,
  MenuConfigOverride,
  OrderType,
  PaymentMethod,
  placeOnlineOrder,
} from "../lib/orders";
import { useAuth } from "./AuthContext";

export interface CartItem {
  id: string;
  name: string;
  category: string;
  price: number | null;
  qty: number;
}

export interface LightboxPayload {
  src: string;
  title: string;
  caption: string;
}

interface OverlaysProps {
  openPanel: null | "notifications" | "search" | "cart" | "details" | "lightbox";
  inspectedItem: SignatureShowcaseItem | null;
  lightbox: LightboxPayload | null;
  cart: CartItem[];
  menuOverrides?: Record<string, MenuConfigOverride>;
  onClose: () => void;
  onAddMenuItem: (item: MenuItem) => void;
  onAddSignatureItem: (item: SignatureShowcaseItem) => void;
  onUpdateQty: (id: string, delta: number) => void;
  onClearCart: () => void;
  onOpenAuth: () => void;
  onOrderPlaced: (orderId: string, orderCode: string) => void;
  onOpenMyOrders: () => void;
}

export function Overlays({
  openPanel,
  inspectedItem,
  lightbox,
  cart,
  menuOverrides,
  onClose,
  onAddMenuItem,
  onAddSignatureItem,
  onUpdateQty,
  onClearCart,
  onOpenAuth,
  onOrderPlaced,
  onOpenMyOrders,
}: OverlaysProps) {
  const { user, profile } = useAuth();
  const [query, setQuery] = useState("");
  const [orderType, setOrderType] = useState<OrderType>("Delivery");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Cash on Delivery");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [guestNote, setGuestNote] = useState("");
  const [placing, setPlacing] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);

  useEffect(() => {
    if (openPanel === "cart") {
      setOrderError(null);
      if (profile?.displayName && !customerName) setCustomerName(profile.displayName);
      else if (user?.displayName && !customerName) setCustomerName(user.displayName);
      if (profile?.phone && !customerPhone) setCustomerPhone(profile.phone);
      if (profile?.savedAddress && !deliveryAddress) setDeliveryAddress(profile.savedAddress);
    }
  }, [openPanel, profile, user, customerName, customerPhone, deliveryAddress]);

  if (!openPanel) return null;

  if (openPanel === "lightbox" && lightbox) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
        style={{ backgroundColor: "rgba(23, 15, 10, 0.88)" }}
        onClick={onClose}
        role="dialog"
        aria-modal="true"
      >
        <div
          className="relative max-w-4xl w-full flex flex-col items-center"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close photo preview"
            className="absolute -top-12 right-0 flex h-9 w-9 items-center justify-center rounded-full border border-[#F2ECE4]/35 text-[#F2ECE4] hover:bg-[#F2ECE4] hover:text-[#2F2219] transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
          <img
            src={lightbox.src}
            alt={lightbox.title}
            className="max-h-[78vh] w-auto max-w-full rounded-xl shadow-2xl object-contain"
          />
          <div className="mt-4 text-center text-[#F2ECE4]">
            <div className="font-[Fraunces] text-xl font-extrabold">{lightbox.title}</div>
            <div className="text-xs text-[#F2ECE4]/75 mt-1">{lightbox.caption}</div>
          </div>
        </div>
      </div>
    );
  }

  const filteredMenu = FULL_MENU.map((m) => {
    const ov = menuOverrides?.[m.id];
    if (!ov) return { ...m, available: true };
    return {
      ...m,
      price: ov.price !== undefined ? ov.price : m.price,
      available: ov.available !== false,
    };
  }).filter((m) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      m.category.toLowerCase().includes(q) ||
      (m.note ?? "").toLowerCase().includes(q)
    );
  });

  const knownSubtotal = cart.reduce(
    (sum, item) => sum + (item.price !== null ? item.price * item.qty : 0),
    0,
  );
  const hasAskPrice = cart.some((item) => item.price === null);
  const deliveryFee = calcDeliveryFee(orderType, knownSubtotal);
  const grandTotal = knownSubtotal + deliveryFee;

  const handlePlaceOnlineOrder = async () => {
    setOrderError(null);
    if (!user) {
      onOpenAuth();
      return;
    }
    if (!user.emailVerified) {
      setOrderError("Please verify your email first (open Account menu to resend or refresh).");
      return;
    }
    setPlacing(true);
    try {
      const created = await placeOnlineOrder(user, {
        items: cart,
        customerName: customerName || profile?.displayName || user.displayName || "",
        customerPhone,
        orderType,
        deliveryAddress,
        paymentMethod,
        note: guestNote,
      });
      onClearCart();
      setGuestNote("");
      onOrderPlaced(created.id, created.orderCode);
    } catch (err) {
      setOrderError(
        err instanceof Error && !err.message.startsWith("{")
          ? err.message
          : "Could not place your order right now. Please check your details and try again.",
      );
    } finally {
      setPlacing(false);
    }
  };

  const buildWhatsAppUrl = () => {
    const lines = cart.map(
      (i) =>
        `• ${i.qty}x ${i.name} (${i.price !== null ? `₹${i.price * i.qty}` : "price on confirm"})`,
    );
    const addrLine =
      orderType === "Delivery" && deliveryAddress.trim()
        ? `\nAddress: ${deliveryAddress.trim()}`
        : "";
    const feeLine =
      orderType === "Delivery"
        ? `\nDelivery fee: ${deliveryFee === 0 ? "FREE" : `₹${deliveryFee}`}`
        : "";
    const totalLine = hasAskPrice
      ? `Estimated total: ₹${grandTotal}+ (drinks confirmed on reply)`
      : `Total: ₹${grandTotal}`;
    const noteLine = guestNote.trim() ? `\nNote: ${guestNote.trim()}` : "";
    const msg = `Hi Fursat Café! I'd like to place a ${orderType} order:\n${lines.join("\n")}${feeLine}\n\n${totalLine} (${paymentMethod})${addrLine}${noteLine}`;
    return `https://wa.me/${CAFE_INFO.phoneRaw}?text=${encodeURIComponent(msg)}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(31, 21, 15, 0.56)" }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative w-full max-w-lg rounded-2xl p-7 shadow-2xl"
        style={{
          backgroundColor: "#F2ECE4",
          color: "#2F2219",
          border: "1px solid rgba(47,34,25,0.14)",
          maxHeight: "88vh",
          overflowY: "auto",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full border border-[#2F2219]/20 hover:bg-[#2F2219] hover:text-[#F2ECE4] transition-colors cursor-pointer"
        >
          <X size={16} />
        </button>

        {openPanel === "notifications" && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8B5E3C] mb-2">
              {CAFE_INFO.hindiName} · Raebareli
            </p>
            <h3 className="font-[Fraunces] text-3xl font-extrabold text-[#3B2719] mb-5">
              Café Highlights
            </h3>
            <div className="space-y-4 text-sm leading-relaxed">
              <div className="border-b border-[#2F2219]/12 pb-4">
                <div className="inline-flex items-center gap-1.5 font-semibold text-[#3B2719]">
                  <Star size={14} fill="#8B5E3C" stroke="#8B5E3C" />
                  {CAFE_INFO.tagline}
                </div>
                <p className="text-[#2F2219]/78 mt-1">{CAFE_INFO.motto} — {CAFE_INFO.timings}</p>
              </div>
              <div className="border-b border-[#2F2219]/12 pb-4">
                <div className="inline-flex items-center gap-1.5 font-semibold text-[#3B2719]">
                  <MapPin size={14} /> Kutchery Rd, Nirala Nagar
                </div>
                <p className="text-[#2F2219]/78 mt-1">
                  Near Bata Showroom, opposite Kotak Mahindra Bank · {CAFE_INFO.timings}.
                </p>
              </div>
              <div className="border-b border-[#2F2219]/12 pb-4">
                <p className="font-semibold text-[#3B2719]">Payments &amp; Support</p>
                <p className="text-[#2F2219]/78 mt-1">
                  Cash &amp; Google Pay accepted. Call or WhatsApp {CAFE_INFO.phone} for orders.
                </p>
              </div>
              <div className="flex items-center gap-4 pt-1">
                <img
                  src={CAFE_INFO.instagramQr}
                  alt={`Instagram QR for ${CAFE_INFO.instagramHandle}`}
                  className="w-20 h-20 rounded-xl bg-white border border-[#2F2219]/10 object-contain shrink-0"
                />
                <div>
                  <p className="font-semibold text-[#3B2719]">Follow on Instagram</p>
                  <a
                    href={CAFE_INFO.instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block text-sm font-semibold text-[#8B5E3C] underline underline-offset-4 mt-1 hover:opacity-80"
                  >
                    {CAFE_INFO.instagramHandle}
                  </a>
                  <p className="text-xs text-[#2F2219]/65 mt-1">
                    Scan the QR code for reels, offers &amp; new drops.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {openPanel === "search" && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8B5E3C] mb-2">
              Fursat Menu
            </p>
            <h3 className="font-[Fraunces] text-3xl font-extrabold text-[#3B2719] mb-4">
              Search Dishes &amp; Drinks
            </h3>
            <div className="relative mb-5">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#2F2219]/50"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search burger, pizza, pasta, shake, coffee..."
                autoFocus
                className="w-full rounded-full border border-[#2F2219]/25 bg-white/75 py-2.5 pl-10 pr-4 text-sm text-[#2F2219] placeholder:text-[#2F2219]/45"
              />
            </div>
            <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
              {filteredMenu.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 hover:bg-[#2F2219]/6 transition-colors"
                >
                  <div>
                    <div className="font-semibold text-sm text-[#3B2719]">{item.name}</div>
                    <div className="text-xs text-[#2F2219]/65">
                      {item.category}
                      {item.note ? ` · ${item.note}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-semibold text-sm text-[#3B2719] tabular-nums">
                      {item.price !== null ? `₹${item.price}` : "Ask"}
                    </span>
                    <button
                      type="button"
                      disabled={!item.available}
                      onClick={() => onAddMenuItem(item)}
                      className={`inline-flex h-7 min-w-7 px-1.5 items-center justify-center rounded-full border text-[10px] font-bold ${
                        item.available
                          ? "border-[#2F2219]/25 text-[#2F2219] hover:bg-[#8B5E3C] hover:border-[#8B5E3C] hover:text-[#F2ECE4] cursor-pointer"
                          : "border-[#9E4632]/30 text-[#8A2B17] bg-[#FBE9E5] cursor-not-allowed"
                      }`}
                      aria-label={item.available ? `Add ${item.name}` : `${item.name} sold out`}
                    >
                      {item.available ? <Plus size={13} /> : "Out"}
                    </button>
                  </div>
                </div>
              ))}
              {filteredMenu.length === 0 && (
                <p className="py-6 text-center text-sm text-[#2F2219]/60">
                  No items match &ldquo;{query}&rdquo;.
                </p>
              )}
            </div>
          </div>
        )}

        {openPanel === "cart" && (
          <div>
            <div className="flex items-center justify-between pr-10 mb-1">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8B5E3C]">
                Online Checkout · {CAFE_INFO.name}
              </p>
              {user && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenMyOrders();
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3B2719] underline underline-offset-4 cursor-pointer"
                >
                  <ClipboardList size={12} /> My Orders
                </button>
              )}
            </div>
            <h3 className="font-[Fraunces] text-3xl font-extrabold text-[#3B2719] mb-4">
              Your Order
            </h3>

            {cart.length === 0 ? (
              <div className="space-y-4 py-4">
                <p className="text-sm text-[#2F2219]/72">
                  Your order bag is empty. Add burgers, pizza, pasta, or shakes from the showcase or menu.
                </p>
                <div className="flex flex-wrap gap-2.5">
                  {user && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenMyOrders();
                      }}
                      className="cta-mocha"
                    >
                      Track My Orders
                    </button>
                  )}
                  <a
                    href={`https://wa.me/${CAFE_INFO.phoneRaw}?text=${encodeURIComponent(
                      "Hi Fursat Café! Could you share today's drink menu & specials?",
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="cta-outline inline-flex items-center justify-center no-underline"
                  >
                    Chat on WhatsApp
                  </a>
                </div>
              </div>
            ) : (
              <div>
                {/* Mode selector */}
                <div className="flex flex-wrap items-center gap-2 mb-4">
                  {(["Delivery", "Takeaway", "Dine-In"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setOrderType(t);
                        if (t === "Delivery" && paymentMethod === "Pay at Café") {
                          setPaymentMethod("Cash on Delivery");
                        } else if (t !== "Delivery" && paymentMethod === "Cash on Delivery") {
                          setPaymentMethod("Pay at Café");
                        }
                      }}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                        orderType === t
                          ? "bg-[#2F2219] text-[#F2ECE4]"
                          : "border border-[#2F2219]/25 text-[#2F2219]"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>

                {/* Items */}
                <div className="space-y-2.5 max-h-44 overflow-y-auto pr-1 mb-4">
                  {cart.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between border-b border-[#2F2219]/12 pb-2.5"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="font-semibold text-sm text-[#3B2719] truncate">
                          {item.name}
                        </div>
                        <div className="text-xs text-[#2F2219]/65 tabular-nums">
                          {item.category} ·{" "}
                          {item.price !== null ? `₹${item.price}` : "Price on confirm"}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() => onUpdateQty(item.id, -1)}
                          className="h-7 w-7 rounded-full border border-[#2F2219]/25 flex items-center justify-center cursor-pointer hover:bg-[#2F2219]/8"
                        >
                          <Minus size={13} />
                        </button>
                        <span className="w-5 text-center text-sm font-semibold tabular-nums">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() => onUpdateQty(item.id, 1)}
                          className="h-7 w-7 rounded-full border border-[#2F2219]/25 flex items-center justify-center cursor-pointer hover:bg-[#2F2219]/8"
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Checkout details */}
                <div className="space-y-2.5 mb-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      maxLength={BLUEPRINT_LIMITS.maxNameLen}
                      placeholder="Your full name"
                      className="w-full rounded-xl border border-[#2F2219]/20 bg-white/80 px-3.5 py-2 text-xs text-[#2F2219] placeholder:text-[#2F2219]/45 outline-none focus:border-[#8B5E3C]"
                    />
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      maxLength={BLUEPRINT_LIMITS.maxPhoneLen}
                      placeholder="10-digit phone number"
                      className="w-full rounded-xl border border-[#2F2219]/20 bg-white/80 px-3.5 py-2 text-xs text-[#2F2219] placeholder:text-[#2F2219]/45 outline-none focus:border-[#8B5E3C]"
                    />
                  </div>

                  {orderType === "Delivery" && (
                    <textarea
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      maxLength={BLUEPRINT_LIMITS.maxAddressLen}
                      rows={2}
                      placeholder="Delivery address (House/Landmark, Area, Raebareli)"
                      className="w-full rounded-xl border border-[#2F2219]/20 bg-white/80 px-3.5 py-2 text-xs text-[#2F2219] placeholder:text-[#2F2219]/45 outline-none focus:border-[#8B5E3C] resize-none"
                    />
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    {(orderType === "Delivery"
                      ? (["Cash on Delivery", "Google Pay / UPI"] as const)
                      : (["Pay at Café", "Google Pay / UPI"] as const)
                    ).map((pm) => (
                      <button
                        key={pm}
                        type="button"
                        onClick={() => setPaymentMethod(pm)}
                        className={`px-3 py-1 rounded-full text-[11px] font-semibold border cursor-pointer transition-colors ${
                          paymentMethod === pm
                            ? "bg-[#8B5E3C] text-[#F2ECE4] border-[#8B5E3C]"
                            : "bg-white/60 text-[#2F2219] border-[#2F2219]/20"
                        }`}
                      >
                        {pm}
                      </button>
                    ))}
                  </div>

                  <input
                    type="text"
                    value={guestNote}
                    onChange={(e) => setGuestNote(e.target.value)}
                    maxLength={BLUEPRINT_LIMITS.maxNoteLen}
                    placeholder="Optional note (less spicy, table timing, extra sauce…)"
                    className="w-full rounded-xl border border-[#2F2219]/20 bg-white/80 px-3.5 py-2 text-xs text-[#2F2219] placeholder:text-[#2F2219]/45 outline-none focus:border-[#8B5E3C]"
                  />
                </div>

                {/* Bill summary */}
                <div className="rounded-xl bg-[#EAE1D5] p-3.5 space-y-1.5 text-xs mb-4">
                  <div className="flex justify-between">
                    <span className="text-[#2F2219]/70">Item subtotal</span>
                    <span className="font-semibold tabular-nums">
                      ₹{knownSubtotal}
                      {hasAskPrice ? "+" : ""}
                    </span>
                  </div>
                  {orderType === "Delivery" && (
                    <div className="flex justify-between">
                      <span className="text-[#2F2219]/70">
                        Delivery fee{" "}
                        {deliveryFee > 0 && `(Free ≥ ₹${FREE_DELIVERY_THRESHOLD})`}
                      </span>
                      <span className="font-semibold tabular-nums">
                        {deliveryFee === 0 ? "FREE" : `₹${deliveryFee}`}
                      </span>
                    </div>
                  )}
                  <div className="pt-1.5 border-t border-[#2F2219]/12 flex items-baseline justify-between">
                    <span className="font-semibold text-sm text-[#3B2719]">Total</span>
                    <span className="font-[Fraunces] text-2xl font-extrabold text-[#3B2719] tabular-nums">
                      ₹{grandTotal}
                      {hasAskPrice ? "+" : ""}
                    </span>
                  </div>
                </div>

                {orderError && (
                  <div
                    role="alert"
                    className="mb-3 rounded-xl bg-[#FBECE8] border border-[#9E4632]/30 px-3.5 py-2 text-xs text-[#7A2E1D]"
                  >
                    {orderError}
                  </div>
                )}

                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={placing}
                    onClick={() => void handlePlaceOnlineOrder()}
                    className="cta-mocha w-full h-11 disabled:opacity-50"
                  >
                    {placing
                      ? "Placing Order…"
                      : user
                        ? `Place ${orderType} Order · ₹${grandTotal}${hasAskPrice ? "+" : ""}`
                        : "Login / Google Sign-In to Place Order"}
                  </button>

                  <div className="flex items-center justify-between gap-3 px-1">
                    <a
                      href={buildWhatsAppUrl()}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-semibold text-[#3B2719] underline underline-offset-4 hover:opacity-75"
                    >
                      Or send on WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={onClearCart}
                      className="text-xs font-semibold text-[#7A2E1D] hover:underline cursor-pointer"
                    >
                      Clear bag
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {openPanel === "details" && inspectedItem && (
          <div>
            <div className="w-full aspect-[3/2] overflow-hidden rounded-xl mb-5 bg-[#E3D9CD]">
              <img
                src={inspectedItem.image}
                alt={inspectedItem.name}
                className="w-full h-full object-cover"
              />
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8B5E3C] mb-1">
              {inspectedItem.tag} · {inspectedItem.category}
            </p>
            <h3 className="font-[Fraunces] text-3xl font-extrabold text-[#3B2719] mb-2">
              {inspectedItem.name}
            </h3>
            <p className="text-sm leading-relaxed text-[#2F2219]/82 mb-4">
              {inspectedItem.description}
            </p>
            <p className="text-xs text-[#2F2219]/68 mb-6">{inspectedItem.notes}</p>
            <div className="flex items-center justify-between gap-4">
              <span className="font-[Fraunces] text-2xl font-extrabold text-[#3B2719] tabular-nums">
                {inspectedItem.priceLabel}
              </span>
              <button
                type="button"
                className="cta-mocha"
                onClick={() => {
                  onAddSignatureItem(inspectedItem);
                  onClose();
                }}
              >
                Add to Order
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
