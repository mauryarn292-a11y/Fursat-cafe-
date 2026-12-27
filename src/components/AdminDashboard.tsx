import { useEffect, useMemo, useState } from "react";
import {
  collection,
  limit,
  onSnapshot,
  query,
} from "firebase/firestore";
import {
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Coffee,
  IndianRupee,
  LayoutDashboard,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Search,
  ShieldCheck,
  ShoppingBag,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { CAFE_INFO, FULL_MENU, MENU_CATEGORIES, MenuCategory } from "../lib/constants";
import { db, handleFirestoreError, OperationType } from "../lib/firebase";
import {
  fetchOrderItems,
  MenuConfigOverride,
  ORDER_STATUS_LABEL,
  OrderItemRecord,
  OrderRecord,
  OrderStatus,
  saveMenuConfig,
  updateOrderByAdmin,
} from "../lib/orders";
import { useAuth } from "./AuthContext";

type AdminTab = "overview" | "orders" | "menu" | "customers";

interface AdminDashboardProps {
  isOpen: boolean;
  menuOverrides: Record<string, MenuConfigOverride>;
  onClose: () => void;
  onToast: (msg: string) => void;
}

function getStatusPill(status: OrderStatus): { bg: string; color: string } {
  switch (status) {
    case "delivered":
      return { bg: "#DFF1E5", color: "#1B5E31" };
    case "cancelled":
      return { bg: "#FBE9E5", color: "#8A2B17" };
    case "out_for_delivery":
    case "ready":
      return { bg: "#FBF0D9", color: "#7E4B0D" };
    case "preparing":
    case "confirmed":
      return { bg: "#EFE4D6", color: "#5D3820" };
    default:
      return { bg: "#2F2219", color: "#F2ECE4" };
  }
}

function formatDate(ts?: { toDate?: () => Date } | null): string {
  if (!ts || typeof ts.toDate !== "function") return "Just now";
  return ts.toDate().toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function nextActions(order: OrderRecord): { label: string; status: OrderStatus; danger?: boolean }[] {
  switch (order.status) {
    case "placed":
      return [
        { label: "Confirm Order", status: "confirmed" },
        { label: "Cancel", status: "cancelled", danger: true },
      ];
    case "confirmed":
      return [{ label: "Start Preparing", status: "preparing" }];
    case "preparing":
      return [
        order.orderType === "Delivery"
          ? { label: "Out for Delivery", status: "out_for_delivery" }
          : { label: "Mark Ready", status: "ready" },
      ];
    case "ready":
    case "out_for_delivery":
      return [
        {
          label: order.orderType === "Delivery" ? "Mark Delivered" : "Mark Completed",
          status: "delivered",
        },
      ];
    default:
      return [];
  }
}

function cleanWaPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function AdminDashboard({
  isOpen,
  menuOverrides,
  onClose,
  onToast,
}: AdminDashboardProps) {
  const { authReady, user, isAdmin } = useAuth();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Order filters & details
  const [statusFilter, setStatusFilter] = useState<"all" | OrderStatus>("all");
  const [orderSearch, setOrderSearch] = useState("");
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [itemsCache, setItemsCache] = useState<Record<string, OrderItemRecord[]>>({});
  const [confirmSubtotals, setConfirmSubtotals] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  // Menu manager state
  const [menuCategory, setMenuCategory] = useState<MenuCategory>("All");
  const [menuSearch, setMenuSearch] = useState("");
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [savingMenuId, setSavingMenuId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !authReady || !isAdmin) return;
    setLoading(true);
    setError(null);
    const q = query(collection(db, "orders"), limit(100));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: OrderRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            orderCode: String(data.orderCode ?? ""),
            userId: String(data.userId ?? ""),
            customerName: String(data.customerName ?? ""),
            customerPhone: String(data.customerPhone ?? ""),
            orderType: data.orderType as OrderRecord["orderType"],
            deliveryAddress: String(data.deliveryAddress ?? ""),
            paymentMethod: data.paymentMethod as OrderRecord["paymentMethod"],
            status: (data.status as OrderStatus) ?? "placed",
            subtotal: Number(data.subtotal ?? 0),
            deliveryFee: Number(data.deliveryFee ?? 0),
            total: Number(data.total ?? 0),
            hasUnpricedItems: Boolean(data.hasUnpricedItems),
            itemCount: Number(data.itemCount ?? 1),
            note: String(data.note ?? ""),
            itemsSummary: String(data.itemsSummary ?? ""),
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setOrders(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        setError("Could not load live orders.");
        try {
          handleFirestoreError(err, OperationType.LIST, "orders");
        } catch {
          // Logged in handleFirestoreError
        }
      },
    );
    return unsubscribe;
  }, [isOpen, authReady, isAdmin]);

  const metrics = useMemo(() => {
    const valid = orders.filter((o) => o.status !== "cancelled");
    const revenue = valid.reduce((s, o) => s + o.total, 0);
    const active = valid.filter((o) => o.status !== "delivered").length;
    const placed = valid.filter((o) => o.status === "placed").length;
    const pendingPrices = valid.filter(
      (o) => o.hasUnpricedItems && o.status !== "delivered",
    ).length;

    const todayStr = new Date().toDateString();
    const todayCount = orders.filter((o) => {
      const d = o.createdAt?.toDate?.();
      return d && d.toDateString() === todayStr;
    }).length;

    const avgOrder = valid.length > 0 ? Math.round(revenue / valid.length) : 0;

    const byType = {
      Delivery: valid.filter((o) => o.orderType === "Delivery").length,
      Takeaway: valid.filter((o) => o.orderType === "Takeaway").length,
      "Dine-In": valid.filter((o) => o.orderType === "Dine-In").length,
    };

    const byPayment = {
      "Cash on Delivery": valid.filter((o) => o.paymentMethod === "Cash on Delivery").length,
      "Google Pay / UPI": valid.filter((o) => o.paymentMethod === "Google Pay / UPI").length,
      "Pay at Café": valid.filter((o) => o.paymentMethod === "Pay at Café").length,
    };

    return {
      revenue,
      active,
      placed,
      pendingPrices,
      todayCount,
      avgOrder,
      totalOrders: orders.length,
      validOrders: valid.length,
      byType,
      byPayment,
    };
  }, [orders]);

  const customers = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        phone: string;
        address: string;
        orderCount: number;
        totalSpent: number;
        lastOrder?: OrderRecord["createdAt"];
      }
    >();
    for (const o of orders) {
      const key = o.userId || o.customerPhone;
      const cur = map.get(key);
      const spent = o.status === "cancelled" ? 0 : o.total;
      if (cur) {
        cur.orderCount += 1;
        cur.totalSpent += spent;
        if (!cur.address && o.deliveryAddress) cur.address = o.deliveryAddress;
      } else {
        map.set(key, {
          key,
          name: o.customerName,
          phone: o.customerPhone,
          address: o.deliveryAddress,
          orderCount: 1,
          totalSpent: spent,
          lastOrder: o.createdAt,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.totalSpent - a.totalSpent);
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderCode.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.itemsSummary.toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, orderSearch]);

  const filteredMenu = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return FULL_MENU.filter((m) => {
      if (menuCategory !== "All" && m.category !== menuCategory) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        (m.note ?? "").toLowerCase().includes(q)
      );
    });
  }, [menuCategory, menuSearch]);

  if (!isOpen || !user || !isAdmin) return null;

  const toggleItems = async (orderId: string) => {
    if (expandedOrderId === orderId) {
      setExpandedOrderId(null);
      return;
    }
    setExpandedOrderId(orderId);
    if (!itemsCache[orderId]) {
      try {
        const list = await fetchOrderItems(orderId);
        setItemsCache((prev) => ({ ...prev, [orderId]: list }));
      } catch {
        // Logged inside fetchOrderItems
      }
    }
  };

  const handleStatusUpdate = async (order: OrderRecord, status: OrderStatus) => {
    setBusyId(order.id);
    setError(null);
    try {
      const rawSubtotal = confirmSubtotals[order.id];
      const parsed = rawSubtotal !== undefined && rawSubtotal.trim() !== "" ? Number(rawSubtotal) : NaN;
      if (!Number.isNaN(parsed) && parsed >= 0) {
        await updateOrderByAdmin(order.id, {
          status,
          subtotal: parsed,
          deliveryFee: order.deliveryFee,
          hasUnpricedItems: false,
        });
      } else {
        await updateOrderByAdmin(order.id, { status });
      }
      onToast(`${order.orderCode} updated to ${ORDER_STATUS_LABEL[status]}`);
    } catch {
      setError("Failed to update order status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveMenuItem = async (
    itemId: string,
    defaultPrice: number | null,
    override?: { available?: boolean; useDraftPrice?: boolean },
  ) => {
    setSavingMenuId(itemId);
    setError(null);
    try {
      const current = menuOverrides[itemId];
      const nextAvailable = override?.available ?? current?.available ?? true;
      let nextPrice: number | null =
        current?.price !== undefined ? current.price : defaultPrice;

      if (override?.useDraftPrice) {
        const raw = (priceDrafts[itemId] ?? "").trim();
        if (raw === "") {
          nextPrice = null;
        } else {
          const num = Number(raw);
          if (Number.isNaN(num) || num < 0 || num > 5000) {
            setError("Enter a valid price between ₹0 and ₹5000.");
            setSavingMenuId(null);
            return;
          }
          nextPrice = Math.round(num);
        }
      }

      await saveMenuConfig(itemId, {
        price: nextPrice,
        available: nextAvailable,
      });
      onToast("Live menu updated");
    } catch {
      setError("Could not save menu change.");
    } finally {
      setSavingMenuId(null);
    }
  };

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard; badge?: number }[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "orders", label: "Live Orders", icon: ShoppingBag, badge: metrics.placed },
    { id: "menu", label: "Menu & Prices", icon: UtensilsCrossed },
    { id: "customers", label: "Customers", icon: Users, badge: customers.length || undefined },
  ];

  return (
    <div
      className="fixed inset-0 z-[74] flex items-stretch justify-center sm:p-4"
      style={{ backgroundColor: "rgba(23, 15, 10, 0.72)" }}
      role="dialog"
      aria-modal="true"
      aria-label="Fursat Café Admin Console"
    >
      <div className="relative w-full max-w-6xl bg-[#F2ECE4] text-[#2F2219] sm:rounded-2xl shadow-2xl border border-[#2F2219]/15 flex flex-col lg:flex-row overflow-hidden">
        {/* ── Sidebar / Top Mobile Rail ──────────────────────────────────── */}
        <aside className="bg-[#241912] text-[#F2ECE4] lg:w-64 shrink-0 flex flex-col">
          <div className="px-5 py-4 lg:px-6 lg:py-6 border-b border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#8B5E3C] text-[#F2ECE4] flex items-center justify-center shrink-0">
                <Coffee size={20} />
              </div>
              <div className="min-w-0">
                <div className="font-[Fraunces] text-lg font-extrabold leading-tight truncate">
                  {CAFE_INFO.name}
                </div>
                <div className="inline-flex items-center gap-1 text-[11px] text-[#E4C6A6] font-semibold">
                  <ShieldCheck size={11} /> Admin Console
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close admin panel"
              className="lg:hidden w-9 h-9 rounded-full border border-white/20 flex items-center justify-center hover:bg-white/10 cursor-pointer shrink-0"
            >
              <X size={16} />
            </button>
          </div>

          <nav className="flex lg:flex-col gap-1.5 p-3 lg:p-4 overflow-x-auto" aria-label="Admin sections">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? "bg-[#C9A27E] text-[#241912]"
                      : "text-[#F2ECE4]/80 hover:bg-white/8 hover:text-white"
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon size={16} />
                    {item.label}
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                        active ? "bg-[#241912] text-[#F2ECE4]" : "bg-[#8B5E3C] text-white"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="hidden lg:block mt-auto p-5 border-t border-white/10 text-xs text-[#F2ECE4]/65 space-y-1">
            <div className="font-semibold text-[#F2ECE4] truncate">
              {user.displayName || "Café Owner"}
            </div>
            <div className="truncate">{user.email}</div>
            <div className="pt-2 text-[11px] text-[#E4C6A6]">{CAFE_INFO.timings}</div>
          </div>
        </aside>

        {/* ── Main Workspace ─────────────────────────────────────────────── */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <header className="px-5 py-4 sm:px-7 sm:py-5 border-b border-[#2F2219]/12 bg-[#FAF6F1] flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8B5E3C]">
                Executive Workspace · Raebareli
              </p>
              <h2 className="font-[Fraunces] text-2xl sm:text-3xl font-extrabold text-[#3B2719] leading-tight truncate">
                {tab === "overview" && "Café Overview"}
                {tab === "orders" && "Live Incoming Orders"}
                {tab === "menu" && "Live Menu & Price Control"}
                {tab === "customers" && "Guest Directory"}
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close admin panel"
              className="hidden lg:flex w-10 h-10 rounded-full border border-[#2F2219]/20 items-center justify-center hover:bg-[#2F2219] hover:text-[#F2ECE4] transition-colors cursor-pointer shrink-0"
            >
              <X size={18} />
            </button>
          </header>

          <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6">
            {error && (
              <div
                role="alert"
                className="rounded-xl bg-[#FBECE8] border border-[#9E4632]/35 px-4 py-3 text-xs text-[#7A2E1D] flex items-center justify-between gap-3"
              >
                <span>{error}</span>
                <button type="button" onClick={() => setError(null)} className="cursor-pointer">
                  <X size={14} />
                </button>
              </div>
            )}

            {/* ── OVERVIEW TAB ───────────────────────────────────────────── */}
            {tab === "overview" && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                  <div className="rounded-2xl bg-[#FAF6F1] border border-[#2F2219]/12 p-5">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B5E3C] mb-2">
                      <IndianRupee size={14} /> Total Revenue
                    </div>
                    <div className="font-[Fraunces] text-3xl font-extrabold text-[#3B2719] tabular-nums">
                      ₹{metrics.revenue.toLocaleString("en-IN")}
                    </div>
                    <div className="text-[11px] text-[#2F2219]/60 mt-1">
                      Across {metrics.validOrders} valid orders
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#FAF6F1] border border-[#2F2219]/12 p-5">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B5E3C] mb-2">
                      <ShoppingBag size={14} /> Active Orders
                    </div>
                    <div className="font-[Fraunces] text-3xl font-extrabold text-[#3B2719] tabular-nums">
                      {metrics.active}
                    </div>
                    <div className="text-[11px] text-[#2F2219]/60 mt-1">
                      {metrics.placed} waiting confirmation
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#FAF6F1] border border-[#2F2219]/12 p-5">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B5E3C] mb-2">
                      <Clock size={14} /> Today&rsquo;s Orders
                    </div>
                    <div className="font-[Fraunces] text-3xl font-extrabold text-[#3B2719] tabular-nums">
                      {metrics.todayCount}
                    </div>
                    <div className="text-[11px] text-[#2F2219]/60 mt-1">
                      {metrics.pendingPrices} need drink price check
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#FAF6F1] border border-[#2F2219]/12 p-5">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B5E3C] mb-2">
                      <BarChart3 size={14} /> Avg Order Value
                    </div>
                    <div className="font-[Fraunces] text-3xl font-extrabold text-[#3B2719] tabular-nums">
                      ₹{metrics.avgOrder}
                    </div>
                    <div className="text-[11px] text-[#2F2219]/60 mt-1">
                      {customers.length} unique guests
                    </div>
                  </div>
                </div>

                {/* Breakdown cards */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <div className="rounded-2xl bg-[#FAF6F1] border border-[#2F2219]/12 p-5 space-y-4">
                    <h3 className="font-[Fraunces] text-xl font-extrabold text-[#3B2719]">
                      Order Channels
                    </h3>
                    <div className="space-y-3">
                      {(["Delivery", "Takeaway", "Dine-In"] as const).map((channel) => {
                        const count = metrics.byType[channel];
                        const pct =
                          metrics.validOrders > 0
                            ? Math.round((count / metrics.validOrders) * 100)
                            : 0;
                        return (
                          <div key={channel} className="space-y-1">
                            <div className="flex justify-between text-xs font-semibold">
                              <span>{channel}</span>
                              <span className="tabular-nums text-[#2F2219]/70">
                                {count} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2.5 rounded-full bg-[#E5DBCF] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#8B5E3C] transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[#FAF6F1] border border-[#2F2219]/12 p-5 space-y-4">
                    <h3 className="font-[Fraunces] text-xl font-extrabold text-[#3B2719]">
                      Payment Methods
                    </h3>
                    <div className="space-y-3">
                      {(["Cash on Delivery", "Google Pay / UPI", "Pay at Café"] as const).map(
                        (pm) => {
                          const count = metrics.byPayment[pm];
                          const pct =
                            metrics.validOrders > 0
                              ? Math.round((count / metrics.validOrders) * 100)
                              : 0;
                          return (
                            <div key={pm} className="space-y-1">
                              <div className="flex justify-between text-xs font-semibold">
                                <span>{pm}</span>
                                <span className="tabular-nums text-[#2F2219]/70">
                                  {count} ({pct}%)
                                </span>
                              </div>
                              <div className="h-2.5 rounded-full bg-[#E5DBCF] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#2F2219] transition-all"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        },
                      )}
                    </div>
                  </div>
                </div>

                {/* Recent pending orders preview */}
                <div className="rounded-2xl bg-[#FAF6F1] border border-[#2F2219]/12 p-5 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-[Fraunces] text-xl font-extrabold text-[#3B2719]">
                      Pending Confirmation
                    </h3>
                    <button
                      type="button"
                      onClick={() => setTab("orders")}
                      className="text-xs font-semibold text-[#8B5E3C] underline underline-offset-4 cursor-pointer"
                    >
                      Open Live Orders →
                    </button>
                  </div>
                  {orders.filter((o) => o.status === "placed").length === 0 ? (
                    <div className="flex items-center gap-2 text-sm text-[#2F2219]/65 py-2">
                      <CheckCircle2 size={16} className="text-emerald-700" />
                      All caught up — no unconfirmed orders right now.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {orders
                        .filter((o) => o.status === "placed")
                        .slice(0, 4)
                        .map((o) => (
                          <div
                            key={o.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F2ECE4] p-3.5"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-sm text-[#3B2719]">
                                {o.orderCode} · {o.customerName}
                              </div>
                              <div className="text-xs text-[#2F2219]/70 truncate max-w-md">
                                {o.orderType} · {o.itemsSummary}
                              </div>
                            </div>
                            <div className="flex items-center gap-2.5">
                              <span className="font-[Fraunces] font-extrabold text-[#3B2719] tabular-nums">
                                ₹{o.total}
                                {o.hasUnpricedItems ? "+" : ""}
                              </span>
                              <button
                                type="button"
                                disabled={busyId === o.id}
                                onClick={() => void handleStatusUpdate(o, "confirmed")}
                                className="rounded-full bg-[#2F2219] text-[#F2ECE4] px-3.5 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-50"
                              >
                                Confirm
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ── LIVE ORDERS TAB ────────────────────────────────────────── */}
            {tab === "orders" && (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search
                      size={15}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#2F2219]/45"
                    />
                    <input
                      type="text"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Search order code, guest name, phone, or dish…"
                      className="w-full rounded-full border border-[#2F2219]/20 bg-[#FAF6F1] py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#8B5E3C]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      "all",
                      "placed",
                      "confirmed",
                      "preparing",
                      "out_for_delivery",
                      "ready",
                      "delivered",
                      "cancelled",
                    ] as const
                  ).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                        statusFilter === st
                          ? "bg-[#2F2219] text-[#F2ECE4]"
                          : "bg-[#E7DDD0] text-[#2F2219] hover:bg-[#DDD0BF]"
                      }`}
                    >
                      {st === "all" ? `All (${orders.length})` : ORDER_STATUS_LABEL[st]}
                    </button>
                  ))}
                </div>

                {loading ? (
                  <p className="py-10 text-center text-sm text-[#2F2219]/65">
                    Loading live orders…
                  </p>
                ) : filteredOrders.length === 0 ? (
                  <div className="rounded-2xl bg-[#FAF6F1] border border-[#2F2219]/12 p-10 text-center">
                    <Package size={28} className="mx-auto text-[#8B5E3C] mb-2" />
                    <p className="font-[Fraunces] text-lg font-extrabold text-[#3B2719]">
                      No matching orders
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredOrders.map((order) => {
                      const pill = getStatusPill(order.status);
                      const expanded = expandedOrderId === order.id;
                      const items = itemsCache[order.id];
                      const waNum = cleanWaPhone(order.customerPhone);
                      return (
                        <article
                          key={order.id}
                          className="rounded-2xl bg-[#FAF6F1] border border-[#2F2219]/14 p-5 space-y-3.5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-[Fraunces] text-xl font-extrabold text-[#3B2719] tabular-nums">
                                  {order.orderCode}
                                </span>
                                <span
                                  className="px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                                  style={{ backgroundColor: pill.bg, color: pill.color }}
                                >
                                  {ORDER_STATUS_LABEL[order.status]}
                                </span>
                                <span className="text-xs font-semibold text-[#8B5E3C]">
                                  {order.orderType}
                                </span>
                              </div>
                              <p className="text-xs text-[#2F2219]/65 mt-1">
                                {formatDate(order.createdAt)} · {order.paymentMethod}
                              </p>
                            </div>
                            <div className="text-right">
                              <div className="font-[Fraunces] text-2xl font-extrabold text-[#3B2719] tabular-nums">
                                ₹{order.total}
                                {order.hasUnpricedItems ? "+" : ""}
                              </div>
                              {order.hasUnpricedItems && (
                                <div className="text-[11px] font-semibold text-[#8B5E3C]">
                                  Confirm drink total
                                </div>
                              )}
                            </div>
                          </div>

                          <p className="text-sm text-[#2F2219]/88">{order.itemsSummary}</p>

                          <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-[#2F2219]/78 pt-2 border-t border-[#2F2219]/10">
                            <span className="inline-flex items-center gap-1.5 font-semibold">
                              <Phone size={12} className="text-[#8B5E3C]" />
                              {order.customerName} · {order.customerPhone}
                            </span>
                            {order.deliveryAddress && (
                              <span className="inline-flex items-start gap-1.5">
                                <MapPin size={12} className="text-[#8B5E3C] shrink-0 mt-0.5" />
                                {order.deliveryAddress}
                              </span>
                            )}
                            {order.note && (
                              <span className="italic text-[#2F2219]/65">Note: {order.note}</span>
                            )}
                          </div>

                          {expanded && (
                            <div className="rounded-xl bg-[#F2ECE4] p-3.5 text-xs space-y-1.5">
                              {!items ? (
                                <p className="text-[#2F2219]/60">Loading items…</p>
                              ) : (
                                <>
                                  {items.map((it) => (
                                    <div key={it.id} className="flex justify-between gap-2">
                                      <span>
                                        {it.qty}× {it.name}
                                      </span>
                                      <span className="font-semibold tabular-nums">
                                        {it.unitPrice !== null
                                          ? `₹${it.unitPrice * it.qty}`
                                          : "Price on confirm"}
                                      </span>
                                    </div>
                                  ))}
                                  <div className="pt-1.5 border-t border-[#2F2219]/12 flex justify-between">
                                    <span>Delivery fee</span>
                                    <span className="tabular-nums font-semibold">
                                      {order.deliveryFee === 0 ? "FREE" : `₹${order.deliveryFee}`}
                                    </span>
                                  </div>
                                </>
                              )}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                            <div className="flex flex-wrap items-center gap-3">
                              <button
                                type="button"
                                onClick={() => void toggleItems(order.id)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#3B2719] underline underline-offset-4 cursor-pointer"
                              >
                                {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                                {expanded ? "Hide items" : `${order.itemCount} items`}
                              </button>
                              {waNum && (
                                <a
                                  href={`https://wa.me/${waNum}?text=${encodeURIComponent(
                                    `Hi ${order.customerName}! Update on your Fursat Café order ${order.orderCode}: ${ORDER_STATUS_LABEL[order.status]}.`,
                                  )}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline"
                                >
                                  <MessageCircle size={13} /> WhatsApp Guest
                                </a>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {order.hasUnpricedItems &&
                                order.status !== "delivered" &&
                                order.status !== "cancelled" && (
                                  <input
                                    type="number"
                                    min={0}
                                    max={50000}
                                    value={confirmSubtotals[order.id] ?? ""}
                                    onChange={(e) =>
                                      setConfirmSubtotals((prev) => ({
                                        ...prev,
                                        [order.id]: e.target.value,
                                      }))
                                    }
                                    placeholder={`Subtotal ₹${order.subtotal}`}
                                    className="w-32 rounded-full border border-[#2F2219]/25 bg-white px-3 py-1.5 text-xs tabular-nums"
                                  />
                                )}
                              {nextActions(order).map((act) => (
                                <button
                                  key={act.status}
                                  type="button"
                                  disabled={busyId === order.id}
                                  onClick={() => void handleStatusUpdate(order, act.status)}
                                  className={`rounded-full px-4 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-50 ${
                                    act.danger
                                      ? "border border-[#9E4632]/40 text-[#7A2E1D] hover:bg-[#FBECE8]"
                                      : "bg-[#2F2219] text-[#F2ECE4] hover:bg-[#3B2719]"
                                  }`}
                                >
                                  {act.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ── MENU & PRICES TAB ──────────────────────────────────────── */}
            {tab === "menu" && (
              <div className="space-y-5">
                <p className="text-xs sm:text-sm text-[#2F2219]/75">
                  Update any dish price (including setting prices for coffee, shakes &amp; coolers) or mark items Sold Out — changes go live on the public menu instantly.
                </p>

                <div className="relative">
                  <Search
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#2F2219]/45"
                  />
                  <input
                    type="text"
                    value={menuSearch}
                    onChange={(e) => setMenuSearch(e.target.value)}
                    placeholder="Search dish name or category…"
                    className="w-full rounded-full border border-[#2F2219]/20 bg-[#FAF6F1] py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#8B5E3C]"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  {MENU_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setMenuCategory(cat)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                        menuCategory === cat
                          ? "bg-[#2F2219] text-[#F2ECE4]"
                          : "bg-[#E7DDD0] text-[#2F2219]"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {filteredMenu.map((item) => {
                    const ov = menuOverrides[item.id];
                    const available = ov?.available ?? true;
                    const effectivePrice = ov?.price !== undefined ? ov.price : item.price;
                    const draft =
                      priceDrafts[item.id] ??
                      (effectivePrice !== null ? String(effectivePrice) : "");
                    const isSaving = savingMenuId === item.id;

                    return (
                      <div
                        key={item.id}
                        className={`rounded-2xl border p-4 flex flex-col gap-3 ${
                          available
                            ? "bg-[#FAF6F1] border-[#2F2219]/12"
                            : "bg-[#EAE2D8] border-[#9E4632]/25 opacity-80"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold text-[#8B5E3C]">
                              {item.category}
                            </div>
                            <div className="font-[Fraunces] text-lg font-extrabold text-[#3B2719] leading-tight">
                              {item.name}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() =>
                              void handleSaveMenuItem(item.id, item.price, {
                                available: !available,
                              })
                            }
                            className={`rounded-full px-3 py-1 text-[11px] font-bold shrink-0 cursor-pointer disabled:opacity-50 ${
                              available
                                ? "bg-[#DFF1E5] text-[#1B5E31]"
                                : "bg-[#FBE9E5] text-[#8A2B17]"
                            }`}
                          >
                            {available ? "In Stock" : "Sold Out"}
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="relative flex-1">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#2F2219]/55">
                              ₹
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={5000}
                              value={draft}
                              onChange={(e) =>
                                setPriceDrafts((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              placeholder="Ask"
                              className="w-full rounded-full border border-[#2F2219]/20 bg-white pl-7 pr-3 py-1.5 text-sm font-semibold tabular-nums outline-none focus:border-[#8B5E3C]"
                            />
                          </div>
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() =>
                              void handleSaveMenuItem(item.id, item.price, {
                                useDraftPrice: true,
                              })
                            }
                            className="rounded-full bg-[#2F2219] text-[#F2ECE4] px-4 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            {isSaving ? "Saving…" : "Save"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── CUSTOMERS TAB ──────────────────────────────────────────── */}
            {tab === "customers" && (
              <div className="space-y-4">
                {customers.length === 0 ? (
                  <div className="rounded-2xl bg-[#FAF6F1] border border-[#2F2219]/12 p-10 text-center text-sm text-[#2F2219]/65">
                    Guest profiles appear here automatically once online orders arrive.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {customers.map((c) => {
                      const waNum = cleanWaPhone(c.phone);
                      return (
                        <div
                          key={c.key}
                          className="rounded-2xl bg-[#FAF6F1] border border-[#2F2219]/12 p-5 flex items-start justify-between gap-4"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="font-[Fraunces] text-lg font-extrabold text-[#3B2719] truncate">
                              {c.name}
                            </div>
                            <div className="text-xs text-[#2F2219]/75 tabular-nums">
                              {c.phone}
                            </div>
                            {c.address && (
                              <div className="text-xs text-[#2F2219]/60 line-clamp-2">
                                {c.address}
                              </div>
                            )}
                            <div className="pt-1 text-[11px] font-semibold text-[#8B5E3C]">
                              {c.orderCount} order{c.orderCount === 1 ? "" : "s"} · Last:{" "}
                              {formatDate(c.lastOrder)}
                            </div>
                          </div>
                          <div className="text-right shrink-0 space-y-2">
                            <div className="font-[Fraunces] text-xl font-extrabold text-[#3B2719] tabular-nums">
                              ₹{c.totalSpent}
                            </div>
                            {waNum && (
                              <a
                                href={`https://wa.me/${waNum}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded-full bg-[#2F2219] text-[#F2ECE4] px-3 py-1 text-[11px] font-semibold no-underline"
                              >
                                <MessageCircle size={11} /> Chat
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
