import { useEffect, useState } from "react";
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  MapPin,
  Package,
  Phone,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import { CAFE_INFO } from "../lib/constants";
import { db, handleFirestoreError, OperationType } from "../lib/firebase";
import {
  cancelOrderByCustomer,
  fetchOrderItems,
  getOrderSteps,
  ORDER_STATUS_LABEL,
  OrderItemRecord,
  OrderRecord,
  OrderStatus,
  updateOrderByAdmin,
} from "../lib/orders";
import { useAuth } from "./AuthContext";

interface OrdersPanelProps {
  mode: null | "mine" | "admin";
  highlightOrderId?: string | null;
  onSwitchMode: (mode: "mine" | "admin") => void;
  onClose: () => void;
  onOpenAuth: () => void;
  onToast: (msg: string) => void;
}

function getStatusBadgeStyle(status: OrderStatus): { bg: string; color: string } {
  switch (status) {
    case "delivered":
      return { bg: "#E4F2E8", color: "#1F5A32" };
    case "cancelled":
      return { bg: "#FBECE8", color: "#7A2E1D" };
    case "out_for_delivery":
    case "ready":
      return { bg: "#F9EEDB", color: "#7A4B12" };
    case "preparing":
    case "confirmed":
      return { bg: "#EFE5D8", color: "#5C3921" };
    default:
      return { bg: "#2F2219", color: "#F2ECE4" };
  }
}

function formatTimestamp(ts?: { toDate?: () => Date } | null): string {
  if (!ts || typeof ts.toDate !== "function") return "Just now";
  const date = ts.toDate();
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getNextAdminActions(order: OrderRecord): { label: string; status: OrderStatus }[] {
  if (order.status === "placed") {
    return [
      { label: "Confirm Order", status: "confirmed" },
      { label: "Cancel", status: "cancelled" },
    ];
  }
  if (order.status === "confirmed") {
    return [{ label: "Start Preparing", status: "preparing" }];
  }
  if (order.status === "preparing") {
    return [
      order.orderType === "Delivery"
        ? { label: "Out for Delivery", status: "out_for_delivery" }
        : { label: "Mark Ready", status: "ready" },
    ];
  }
  if (order.status === "ready" || order.status === "out_for_delivery") {
    return [
      {
        label: order.orderType === "Delivery" ? "Mark Delivered" : "Mark Completed",
        status: "delivered",
      },
    ];
  }
  return [];
}

export function OrdersPanel({
  mode,
  highlightOrderId,
  onSwitchMode,
  onClose,
  onOpenAuth,
  onToast,
}: OrdersPanelProps) {
  const { authReady, user, isAdmin } = useAuth();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [itemsByOrder, setItemsByOrder] = useState<Record<string, OrderItemRecord[]>>({});
  const [adminFilter, setAdminFilter] = useState<"all" | "active" | "completed">("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmTotals, setConfirmTotals] = useState<Record<string, string>>({});

  useEffect(() => {
    if (highlightOrderId) setExpandedId(highlightOrderId);
  }, [highlightOrderId]);

  const uid = user?.uid ?? null;
  const activeMode = mode === "admin" && !isAdmin ? "mine" : mode;

  useEffect(() => {
    if (!activeMode || !authReady || !uid) {
      setOrders([]);
      return;
    }

    setLoading(true);
    setError(null);

    const path = "orders";
    const q =
      activeMode === "admin"
        ? query(collection(db, path), limit(50))
        : query(collection(db, path), where("userId", "==", uid), limit(25));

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
        list.sort((a, b) => {
          const ta = a.createdAt?.toMillis?.() ?? 0;
          const tb = b.createdAt?.toMillis?.() ?? 0;
          return tb - ta;
        });
        setOrders(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        setError("Could not load orders right now.");
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch {
          // Already logged inside handleFirestoreError
        }
      },
    );

    return unsubscribe;
  }, [activeMode, authReady, uid]);

  if (!activeMode) return null;

  const toggleExpand = async (orderId: string) => {
    if (expandedId === orderId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(orderId);
    if (!itemsByOrder[orderId]) {
      try {
        const items = await fetchOrderItems(orderId);
        setItemsByOrder((prev) => ({ ...prev, [orderId]: items }));
      } catch {
        // Logged in fetchOrderItems
      }
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    setBusyId(orderId);
    try {
      await cancelOrderByCustomer(orderId);
      onToast("Order cancelled");
    } catch {
      setError("Could not cancel this order. It may already be confirmed.");
    } finally {
      setBusyId(null);
    }
  };

  const handleAdminStatus = async (order: OrderRecord, status: OrderStatus) => {
    setBusyId(order.id);
    setError(null);
    try {
      const overrideRaw = confirmTotals[order.id];
      const parsedSubtotal = overrideRaw ? Number(overrideRaw) : NaN;
      if (!Number.isNaN(parsedSubtotal) && parsedSubtotal >= 0) {
        await updateOrderByAdmin(order.id, {
          status,
          subtotal: parsedSubtotal,
          deliveryFee: order.deliveryFee,
          hasUnpricedItems: false,
        });
      } else {
        await updateOrderByAdmin(order.id, { status });
      }
      onToast(`Order ${order.orderCode} → ${ORDER_STATUS_LABEL[status]}`);
    } catch {
      setError("Could not update order status.");
    } finally {
      setBusyId(null);
    }
  };

  const visibleOrders =
    activeMode === "admin"
      ? orders.filter((o) => {
          if (adminFilter === "active")
            return o.status !== "delivered" && o.status !== "cancelled";
          if (adminFilter === "completed")
            return o.status === "delivered" || o.status === "cancelled";
          return true;
        })
      : orders;

  return (
    <div
      className="fixed inset-0 z-[71] flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(31, 21, 15, 0.62)" }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={activeMode === "admin" ? "Café Orders Dashboard" : "My Orders"}
    >
      <div
        className="relative w-full max-w-2xl rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: "#F2ECE4",
          color: "#2F2219",
          border: "1px solid rgba(47, 34, 25, 0.16)",
          maxHeight: "90vh",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 border-b"
          style={{ borderColor: "rgba(47, 34, 25, 0.12)" }}
        >
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8B5E3C] mb-1">
              {activeMode === "admin" ? (
                <>
                  <ShieldCheck size={13} /> Café Admin · Live Orders
                </>
              ) : (
                <>
                  <Package size={13} /> {CAFE_INFO.name} · Live Tracking
                </>
              )}
            </p>
            <h2 className="font-[Fraunces] text-2xl sm:text-3xl font-extrabold text-[#3B2719]">
              {activeMode === "admin" ? "Manage Incoming Orders" : "My Orders"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close orders panel"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#2F2219]/20 hover:bg-[#2F2219] hover:text-[#F2ECE4] transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Mode switch & Admin filters */}
        {(isAdmin || activeMode === "admin") && (
          <div className="px-6 py-3 border-b border-[#2F2219]/10 bg-[#EAE1D5]/65 flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => onSwitchMode("mine")}
                className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                  activeMode === "mine"
                    ? "bg-[#2F2219] text-[#F2ECE4]"
                    : "bg-[#F8F3EC] text-[#2F2219]"
                }`}
              >
                My Orders
              </button>
              <button
                type="button"
                onClick={() => onSwitchMode("admin")}
                className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                  activeMode === "admin"
                    ? "bg-[#2F2219] text-[#F2ECE4]"
                    : "bg-[#F8F3EC] text-[#2F2219]"
                }`}
              >
                Café Admin ({orders.length})
              </button>
            </div>

            {activeMode === "admin" && (
              <div className="flex gap-1.5">
                {(["all", "active", "completed"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setAdminFilter(f)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize cursor-pointer ${
                      adminFilter === f
                        ? "bg-[#8B5E3C] text-[#F2ECE4]"
                        : "bg-white/70 text-[#2F2219]"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {!user ? (
            <div className="text-center py-10 space-y-4">
              <p className="text-sm text-[#2F2219]/75">
                Sign in with Google or email to place online orders and track them live.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                className="cta-mocha"
              >
                Login / Sign Up
              </button>
            </div>
          ) : loading ? (
            <p className="text-center py-8 text-sm text-[#2F2219]/65">Loading orders…</p>
          ) : error ? (
            <div className="rounded-xl bg-[#FBECE8] border border-[#9E4632]/30 px-4 py-3 text-xs text-[#7A2E1D]">
              {error}
            </div>
          ) : visibleOrders.length === 0 ? (
            <div className="text-center py-10 space-y-2">
              <p className="font-[Fraunces] text-xl font-extrabold text-[#3B2719]">
                No orders yet
              </p>
              <p className="text-sm text-[#2F2219]/68">
                Add burgers, pizza, pasta, or drinks to your order bag to place your first online order.
              </p>
            </div>
          ) : (
            visibleOrders.map((order) => {
              const badge = getStatusBadgeStyle(order.status);
              const steps = getOrderSteps(order.orderType);
              const activeStepIdx = steps.findIndex((s) => s.status === order.status);
              const isExpanded = expandedId === order.id;
              const items = itemsByOrder[order.id];

              return (
                <article
                  key={order.id}
                  className="rounded-2xl border bg-[#FAF6F1] p-4 sm:p-5 space-y-3.5"
                  style={{
                    borderColor:
                      highlightOrderId === order.id
                        ? "#8B5E3C"
                        : "rgba(47, 34, 25, 0.14)",
                  }}
                >
                  {/* Top row */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-[Fraunces] text-lg font-extrabold text-[#3B2719] tabular-nums">
                          {order.orderCode}
                        </span>
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                          style={{ backgroundColor: badge.bg, color: badge.color }}
                        >
                          {ORDER_STATUS_LABEL[order.status]}
                        </span>
                        <span className="text-[11px] font-semibold text-[#8B5E3C]">
                          {order.orderType}
                        </span>
                      </div>
                      <p className="text-xs text-[#2F2219]/65 mt-0.5 inline-flex items-center gap-1">
                        <Clock size={11} /> {formatTimestamp(order.createdAt)} ·{" "}
                        {order.paymentMethod}
                      </p>
                    </div>

                    <div className="text-right">
                      <div className="font-[Fraunces] text-xl font-extrabold text-[#3B2719] tabular-nums">
                        ₹{order.total}
                        {order.hasUnpricedItems ? "+" : ""}
                      </div>
                      {order.hasUnpricedItems && (
                        <div className="text-[10.5px] font-semibold text-[#8B5E3C]">
                          Drink price on confirm
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Summary */}
                  <p className="text-sm text-[#2F2219]/85 leading-snug">
                    {order.itemsSummary}
                  </p>

                  {/* Zomato-style Progress Stepper */}
                  {order.status !== "cancelled" ? (
                    <div className="pt-1 pb-1">
                      <div className="flex items-center justify-between gap-1">
                        {steps.map((step, idx) => {
                          const reached =
                            activeStepIdx >= idx || order.status === "delivered";
                          return (
                            <div
                              key={step.status}
                              className="flex-1 flex flex-col items-center gap-1 min-w-0"
                            >
                              <div className="w-full flex items-center">
                                <span
                                  className={`h-1.5 flex-1 rounded-full ${
                                    idx === 0
                                      ? "bg-transparent"
                                      : reached
                                        ? "bg-[#8B5E3C]"
                                        : "bg-[#2F2219]/12"
                                  }`}
                                />
                                <span
                                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-[10px] ${
                                    reached
                                      ? "bg-[#8B5E3C] text-[#F2ECE4]"
                                      : "bg-[#E5DBCF] text-[#2F2219]/45"
                                  }`}
                                >
                                  {reached ? <CheckCircle2 size={12} /> : idx + 1}
                                </span>
                                <span
                                  className={`h-1.5 flex-1 rounded-full ${
                                    idx === steps.length - 1
                                      ? "bg-transparent"
                                      : activeStepIdx > idx || order.status === "delivered"
                                        ? "bg-[#8B5E3C]"
                                        : "bg-[#2F2219]/12"
                                  }`}
                                />
                              </div>
                              <span
                                className={`text-[10px] font-semibold text-center leading-tight truncate w-full ${
                                  reached ? "text-[#3B2719]" : "text-[#2F2219]/45"
                                }`}
                              >
                                {step.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7A2E1D]">
                      <XCircle size={14} /> This order was cancelled.
                    </div>
                  )}

                  {/* Delivery / Contact details */}
                  {(activeMode === "admin" || order.orderType === "Delivery") && (
                    <div className="text-xs text-[#2F2219]/75 space-y-1 pt-2 border-t border-[#2F2219]/10">
                      <div className="inline-flex items-center gap-1.5 mr-4">
                        <Phone size={12} className="text-[#8B5E3C]" />
                        {order.customerName} · {order.customerPhone}
                      </div>
                      {order.deliveryAddress && (
                        <div className="flex items-start gap-1.5">
                          <MapPin size={12} className="text-[#8B5E3C] shrink-0 mt-0.5" />
                          <span>{order.deliveryAddress}</span>
                        </div>
                      )}
                      {order.note && (
                        <p className="italic text-[#2F2219]/65">Note: {order.note}</p>
                      )}
                    </div>
                  )}

                  {/* Expand items */}
                  {isExpanded && (
                    <div className="rounded-xl bg-[#F2ECE4] p-3 text-xs space-y-1.5">
                      {!items ? (
                        <p className="text-[#2F2219]/60">Loading item breakdown…</p>
                      ) : (
                        <>
                          {items.map((it) => (
                            <div
                              key={it.id}
                              className="flex items-center justify-between gap-3"
                            >
                              <span>
                                {it.qty}× {it.name}
                              </span>
                              <span className="tabular-nums font-semibold">
                                {it.unitPrice !== null
                                  ? `₹${it.unitPrice * it.qty}`
                                  : "On confirm"}
                              </span>
                            </div>
                          ))}
                          <div className="pt-1.5 mt-1.5 border-t border-[#2F2219]/12 flex justify-between">
                            <span>Delivery fee</span>
                            <span className="tabular-nums">
                              {order.deliveryFee === 0 ? "FREE" : `₹${order.deliveryFee}`}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void toggleExpand(order.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#3B2719] underline underline-offset-4 cursor-pointer"
                    >
                      {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      {isExpanded ? "Hide items" : `View ${order.itemCount} items`}
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      {activeMode === "mine" && order.status === "placed" && (
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => void handleCancelOrder(order.id)}
                          className="rounded-full border border-[#9E4632]/40 px-3 py-1 text-xs font-semibold text-[#7A2E1D] hover:bg-[#FBECE8] cursor-pointer disabled:opacity-50"
                        >
                          Cancel Order
                        </button>
                      )}

                      {activeMode === "mine" && (
                        <a
                          href={`https://wa.me/${CAFE_INFO.phoneRaw}?text=${encodeURIComponent(
                            `Hi Fursat Café! Checking status for my order ${order.orderCode} (${order.orderType}).`,
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-full border border-[#2F2219]/25 px-3 py-1 text-xs font-semibold text-[#2F2219] hover:bg-[#2F2219] hover:text-[#F2ECE4] no-underline transition-colors"
                        >
                          WhatsApp Support
                        </a>
                      )}

                      {activeMode === "admin" &&
                        order.hasUnpricedItems &&
                        order.status !== "cancelled" &&
                        order.status !== "delivered" && (
                          <input
                            type="number"
                            min={0}
                            max={50000}
                            placeholder={`Subtotal ₹${order.subtotal}`}
                            value={confirmTotals[order.id] ?? ""}
                            onChange={(e) =>
                              setConfirmTotals((prev) => ({
                                ...prev,
                                [order.id]: e.target.value,
                              }))
                            }
                            className="w-28 rounded-full border border-[#2F2219]/25 bg-white px-2.5 py-1 text-xs tabular-nums"
                          />
                        )}

                      {activeMode === "admin" &&
                        getNextAdminActions(order).map((act) => (
                          <button
                            key={act.status}
                            type="button"
                            disabled={busyId === order.id}
                            onClick={() => void handleAdminStatus(order, act.status)}
                            className={`rounded-full px-3.5 py-1 text-xs font-bold cursor-pointer disabled:opacity-50 ${
                              act.status === "cancelled"
                                ? "border border-[#9E4632]/40 text-[#7A2E1D]"
                                : "bg-[#2F2219] text-[#F2ECE4]"
                            }`}
                          >
                            {act.label}
                          </button>
                        ))}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
