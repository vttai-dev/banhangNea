"use client";

import { Plus } from "lucide-react";
import { useCart } from "@/components/cart-provider";
import { cn } from "@/lib/utils";

export function QuickAddButton({ variantId, className }: { variantId: string; className?: string }) {
  const { addItem, loading } = useCart();
  return (
    <button
      type="button"
      disabled={loading}
      aria-label="Thêm nhanh vào giỏ hàng"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        addItem(variantId, 1);
      }}
      className={cn(
        "flex h-9 w-9 items-center justify-center rounded-full bg-white text-brand-700 shadow-card transition-[background-color,color,transform] duration-200 ease-soft hover:scale-105 hover:bg-brand-500 hover:text-white active:scale-90 disabled:opacity-50 motion-reduce:transform-none",
        className
      )}
    >
      <Plus className="h-4 w-4" />
    </button>
  );
}
