import type { User } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import {
  BLUEPRINT_LIMITS,
  db,
  handleFirestoreError,
  OperationType,
} from "./firebase";

export type OrderType = "Delivery" | "Takeaway" | "Dine-In";
export type PaymentMethod = "Cash on Delivery" | "Google Pay / UPI" | "Pay at Café";
export type OrderStatus =
  | "placed"
  | "confirmed"
  | "preparing"
  | "ready"
  | "out_for_delivery"
  | "delivered"
  | "cancelled";

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  savedAddress?: string;
  photoURL?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface OrderItemInput {
  id: string;
  name: string;
  category: string;
  price: number | null;
  qty: number;
}

export interface OrderItemRecord {
  id: string;
  menuItemId: string;
  name: string;
  category: string;
  qty: number;
  unitPrice: number | null;
  isPriceOnConfirm: boolean;
}

export interface OrderRecord {
  id: string;
  orderCode: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  orderType: OrderType;
  deliveryAddress: string;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  subtotal: number;
  deliveryFee: number;
  total: number;
  hasUnpricedItems: boolean;
  itemCount: number;
  note: string;
  itemsSummary: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export const FREE_DELIVERY_THRESHOLD = 299;
export const STANDARD_DELIVERY_FEE = 30;

export function calcDeliveryFee(orderType: OrderType, subtotal: number): number {
  if (orderType !== "Delivery") return 0;
  return subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : STANDARD_DELIVERY_FEE;
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  placed: "Order Placed",
  confirmed: "Confirmed",
  preparing: "Preparing",
  ready: "Ready",
  out_for_delivery: "Out for Delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export function getOrderSteps(orderType: OrderType): { status: OrderStatus; label: string }[] {
  if (orderType === "Delivery") {
    return [
      { status: "placed", label: "Placed" },
      { status: "confirmed", label: "Confirmed" },
      { status: "preparing", label: "Preparing" },
      { status: "out_for_delivery", label: "On the Way" },
      { status: "delivered", label: "Delivered" },
    ];
  }
  return [
    { status: "placed", label: "Placed" },
    { status: "confirmed", label: "Confirmed" },
    { status: "preparing", label: "Preparing" },
    { status: "ready", label: "Ready" },
    { status: "delivered", label: "Completed" },
  ];
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 64);
  return cleaned.length > 0 ? cleaned : "item";
}

function generateOrderCode(): string {
  const num = Math.floor(100000 + Math.random() * 899999);
  return `FC-${num}`;
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, "users", uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(
  user: User,
  updates: { displayName?: string; phone?: string; savedAddress?: string },
): Promise<UserProfile | null> {
  if (!user.emailVerified || !user.email) return null;
  const uid = user.uid;
  const ref = doc(db, "users", uid);
  const path = `users/${uid}`;

  try {
    const existingSnap = await getDoc(ref);
    const displayName = (
      updates.displayName ??
      (existingSnap.exists()
        ? (existingSnap.data() as UserProfile).displayName
        : user.displayName) ??
      user.email.split("@")[0] ??
      "Guest"
    )
      .trim()
      .slice(0, BLUEPRINT_LIMITS.maxNameLen);

    const phone = (
      updates.phone ??
      (existingSnap.exists() ? (existingSnap.data() as UserProfile).phone ?? "" : "")
    )
      .trim()
      .slice(0, BLUEPRINT_LIMITS.maxPhoneLen);

    const savedAddress = (
      updates.savedAddress ??
      (existingSnap.exists()
        ? (existingSnap.data() as UserProfile).savedAddress ?? ""
        : "")
    )
      .trim()
      .slice(0, BLUEPRINT_LIMITS.maxAddressLen);

    const photoURL = (user.photoURL ?? "").trim().slice(0, BLUEPRINT_LIMITS.maxPhotoUrlLen);

    if (!existingSnap.exists()) {
      const payload: Record<string, unknown> = {
        uid,
        displayName: displayName || "Guest",
        email: user.email.slice(0, BLUEPRINT_LIMITS.maxEmailLen),
        phone: BLUEPRINT_LIMITS.optionalPhoneRegex.test(phone) ? phone : "",
        savedAddress,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (photoURL) payload.photoURL = photoURL;
      await setDoc(ref, payload);
    } else {
      const patch: Record<string, unknown> = {
        displayName: displayName || "Guest",
        phone: BLUEPRINT_LIMITS.optionalPhoneRegex.test(phone) ? phone : "",
        savedAddress,
        updatedAt: serverTimestamp(),
      };
      if (photoURL) patch.photoURL = photoURL;
      await updateDoc(ref, patch);
    }

    const fresh = await getDoc(ref);
    return fresh.exists() ? (fresh.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface PlaceOrderPayload {
  items: OrderItemInput[];
  customerName: string;
  customerPhone: string;
  orderType: OrderType;
  deliveryAddress: string;
  paymentMethod: PaymentMethod;
  note: string;
}

export async function placeOnlineOrder(
  user: User,
  payload: PlaceOrderPayload,
): Promise<OrderRecord> {
  if (!user.emailVerified) {
    throw new Error("Please verify your email address before placing an online order.");
  }

  const trimmedName = payload.customerName.trim().slice(0, BLUEPRINT_LIMITS.maxNameLen);
  const trimmedPhone = payload.customerPhone.trim().slice(0, BLUEPRINT_LIMITS.maxPhoneLen);
  const trimmedAddress = payload.deliveryAddress
    .trim()
    .slice(0, BLUEPRINT_LIMITS.maxAddressLen);
  const trimmedNote = payload.note.trim().slice(0, BLUEPRINT_LIMITS.maxNoteLen);

  if (!trimmedName) {
    throw new Error("Please enter your full name.");
  }
  if (!BLUEPRINT_LIMITS.phoneRegex.test(trimmedPhone)) {
    throw new Error("Please enter a valid 10-digit phone number.");
  }
  if (payload.orderType === "Delivery" && trimmedAddress.length < 5) {
    throw new Error("Please enter your delivery address in Raebareli.");
  }
  if (payload.items.length === 0) {
    throw new Error("Your order bag is empty.");
  }

  const boundedItems = payload.items.slice(0, BLUEPRINT_LIMITS.maxOrderItems);
  const subtotal = boundedItems.reduce(
    (sum, item) => sum + (item.price !== null ? Math.round(item.price) * item.qty : 0),
    0,
  );
  const deliveryFee = calcDeliveryFee(payload.orderType, subtotal);
  const total = subtotal + deliveryFee;
  const hasUnpricedItems = boundedItems.some((i) => i.price === null);
  const itemCount = Math.min(
    BLUEPRINT_LIMITS.maxOrderItems,
    boundedItems.reduce((sum, i) => sum + Math.max(1, Math.min(20, Math.round(i.qty))), 0),
  );
  const itemsSummary = boundedItems
    .map((i) => `${i.qty}x ${i.name}`)
    .join(", ")
    .slice(0, BLUEPRINT_LIMITS.maxItemsSummaryLen);

  const orderRef = doc(collection(db, "orders"));
  const orderCode = generateOrderCode();
  const orderPath = `orders/${orderRef.id}`;

  const orderData = {
    orderCode,
    userId: user.uid,
    customerName: trimmedName,
    customerPhone: trimmedPhone,
    orderType: payload.orderType,
    deliveryAddress: payload.orderType === "Delivery" ? trimmedAddress : "",
    paymentMethod: payload.paymentMethod,
    status: "placed" as OrderStatus,
    subtotal,
    deliveryFee,
    total,
    hasUnpricedItems,
    itemCount,
    note: trimmedNote,
    itemsSummary: itemsSummary || "Menu order",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(orderRef, orderData);

    boundedItems.forEach((item, idx) => {
      const itemId = `${idx + 1}-${sanitizeId(item.id)}`;
      const itemRef = doc(db, "orders", orderRef.id, "items", itemId);
      const itemDoc: Record<string, unknown> = {
        menuItemId: sanitizeId(item.id),
        name: item.name.trim().slice(0, BLUEPRINT_LIMITS.maxItemNameLen),
        category: item.category.trim().slice(0, BLUEPRINT_LIMITS.maxItemCategoryLen),
        qty: Math.max(1, Math.min(BLUEPRINT_LIMITS.maxItemQty, Math.round(item.qty))),
        isPriceOnConfirm: item.price === null,
        createdAt: serverTimestamp(),
      };
      if (item.price !== null) {
        itemDoc.unitPrice = Math.max(0, Math.round(item.price));
      }
      batch.set(itemRef, itemDoc);
    });

    await batch.commit();

    // Save contact details quietly to profile for faster future checkouts
    void saveUserProfile(user, {
      displayName: trimmedName,
      phone: trimmedPhone,
      savedAddress: payload.orderType === "Delivery" ? trimmedAddress : undefined,
    }).catch(() => {});

    return {
      id: orderRef.id,
      ...orderData,
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, orderPath);
  }
}

export async function cancelOrderByCustomer(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, "orders", orderId), {
      status: "cancelled",
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateOrderByAdmin(
  orderId: string,
  patch: {
    status: OrderStatus;
    subtotal?: number;
    deliveryFee?: number;
    hasUnpricedItems?: boolean;
  },
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    const update: Record<string, unknown> = {
      status: patch.status,
      updatedAt: serverTimestamp(),
    };
    if (
      typeof patch.subtotal === "number" &&
      typeof patch.deliveryFee === "number"
    ) {
      const subtotal = Math.max(0, Math.min(BLUEPRINT_LIMITS.maxSubtotal, Math.round(patch.subtotal)));
      const deliveryFee = Math.max(
        0,
        Math.min(BLUEPRINT_LIMITS.maxDeliveryFee, Math.round(patch.deliveryFee)),
      );
      update.subtotal = subtotal;
      update.deliveryFee = deliveryFee;
      update.total = subtotal + deliveryFee;
      update.hasUnpricedItems = Boolean(patch.hasUnpricedItems);
    }
    await updateDoc(doc(db, "orders", orderId), update);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchOrderItems(orderId: string): Promise<OrderItemRecord[]> {
  const path = `orders/${orderId}/items`;
  try {
    const q = query(collection(db, "orders", orderId, "items"), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        menuItemId: String(data.menuItemId ?? ""),
        name: String(data.name ?? ""),
        category: String(data.category ?? ""),
        qty: Number(data.qty ?? 1),
        unitPrice: typeof data.unitPrice === "number" ? data.unitPrice : null,
        isPriceOnConfirm: Boolean(data.isPriceOnConfirm),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface MenuConfigOverride {
  price: number | null;
  available: boolean;
}

export async function saveMenuConfig(
  itemId: string,
  config: { price: number | null; available: boolean },
): Promise<void> {
  const safeId = sanitizeId(itemId);
  const path = `menuConfig/${safeId}`;
  try {
    const payload: Record<string, unknown> = {
      available: Boolean(config.available),
      updatedAt: serverTimestamp(),
    };
    if (config.price !== null && Number.isFinite(config.price) && config.price >= 0) {
      payload.price = Math.min(5000, Math.round(config.price));
    } else {
      payload.price = null;
    }
    await setDoc(doc(db, "menuConfig", safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

