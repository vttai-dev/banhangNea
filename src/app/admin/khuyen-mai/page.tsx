import type { Metadata } from "next";
import { PromotionManager } from "@/components/admin/promotion-manager";

export const metadata: Metadata = { title: "Khuyến mãi" };

export default function AdminPromotionsPage() {
  return <PromotionManager />;
}
