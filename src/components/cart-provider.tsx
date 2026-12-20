"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";

export interface ClientCartLine {
  variantId: string;
  productId: string;
  productSlug: string;
  productName: string;
  variantName: string;
  sku: string;
  image: string | null;
  unitPrice: number;
  originalUnitPrice: number;
  quantity: number;
  lineTotal: number;
  stockAvailable: number;
}

export interface ClientCartSummary {
  lines: ClientCartLine[];
  issues: string[];
  subtotal: number;
  totalQty: number;
  tierDiscount: number;
  tierPercent: number;
  tierName: string | null;
  couponCode: string;
  couponValid: boolean;
  couponDiscount: number;
  couponMessage: string;
  shippingOriginalFee: number;
  shippingFee: number;
  shippingDiscount: number;
  freeShip: boolean;
  estimatedDelivery: string;
  total: number;
  couponId: string | null;
}

const EMPTY: ClientCartSummary = {
  lines: [],
  issues: [],
  subtotal: 0,
  totalQty: 0,
  tierDiscount: 0,
  tierPercent: 0,
  tierName: null,
  couponCode: "",
  couponValid: false,
  couponDiscount: 0,
  couponMessage: "",
  shippingOriginalFee: 0,
  shippingFee: 0,
  shippingDiscount: 0,
  freeShip: false,
  estimatedDelivery: "",
  total: 0,
  couponId: null,
};

interface CartContextValue {
  summary: ClientCartSummary;
  loading: boolean;
  addItem: (variantId: string, quantity?: number, opts?: { silent?: boolean }) => Promise<boolean>;
  updateItem: (variantId: string, quantity: number) => Promise<void>;
  removeItem: (variantId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  refresh: (opts?: { coupon?: string; province?: string }) => Promise<void>;
  setSummary: (s: ClientCartSummary) => void;
  open: boolean;
  setOpen: (v: boolean) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [summary, setSummary] = useState<ClientCartSummary>(EMPTY);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const loaded = useRef(false);

  const fetchSummary = useCallback(async (opts?: { coupon?: string; province?: string }) => {
    try {
      const params = new URLSearchParams();
      if (opts?.coupon) params.set("coupon", opts.coupon);
      if (opts?.province) params.set("province", opts.province);
      const res = await fetch(`/api/cart?${params.toString()}`, { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      if (json.summary) setSummary(json.summary);
      if (json.summary?.issues?.length) {
        json.summary.issues.slice(0, 2).forEach((msg: string) => toast.warning(msg));
      }
    } catch {
      // bỏ qua lỗi mạng tạm thời
    }
  }, []);

  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    fetchSummary();
  }, [fetchSummary]);

  const addItem = useCallback(
    async (variantId: string, quantity = 1, opts?: { silent?: boolean }) => {
      setLoading(true);
      try {
        const res = await fetch("/api/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ variantId, quantity }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          toast.error(json.error || "Không thêm được vào giỏ hàng");
          return false;
        }
        if (json.summary) setSummary(json.summary);
        if (!opts?.silent) {
          toast.success(json.message || "Đã thêm vào giỏ hàng");
          setOpen(true);
        }
        return true;
      } catch {
        toast.error("Không kết nối được máy chủ");
        return false;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const updateItem = useCallback(async (variantId: string, quantity: number) => {
    setLoading(true);
    try {
      const res = await fetch("/api/cart", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantId, quantity }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.summary) setSummary(json.summary);
      if (!res.ok) toast.error(json.error || "Không cập nhật được giỏ hàng");
    } finally {
      setLoading(false);
    }
  }, []);

  const removeItem = useCallback(async (variantId: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/cart?variantId=${encodeURIComponent(variantId)}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.summary) setSummary(json.summary);
    } finally {
      setLoading(false);
    }
  }, []);

  const clearCart = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/cart", { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.summary) setSummary(json.summary);
    } finally {
      setLoading(false);
    }
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({
      summary,
      loading,
      addItem,
      updateItem,
      removeItem,
      clearCart,
      refresh: fetchSummary,
      setSummary,
      open,
      setOpen,
    }),
    [summary, loading, addItem, updateItem, removeItem, clearCart, fetchSummary, open]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart phải nằm trong CartProvider");
  return ctx;
}
