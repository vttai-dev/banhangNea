import type { Metadata } from "next";
import { OrderHistory } from "@/components/shop/order-history";

export const metadata: Metadata = {
  title: "Lịch sử mua hàng",
  robots: { index: false, follow: false },
};

export default function OrderHistoryPage() {
  return <OrderHistory />;
}
