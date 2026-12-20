import type { Metadata } from "next";
import { CartView } from "@/components/shop/cart-view";
import { Breadcrumb } from "@/components/shop/breadcrumb";
import { getShippingSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Giỏ hàng của bạn",
  description: "Xem lại sản phẩm trong giỏ hàng NEA Stationery trước khi thanh toán.",
  robots: { index: false, follow: true },
};

export default async function CartPage() {
  const shipping = await getShippingSettings();
  return (
    <div className="container-page py-6 sm:py-8">
      <Breadcrumb items={[{ label: "Giỏ hàng" }]} />
      <h1 className="section-title mb-5">Giỏ hàng của bạn</h1>
      <CartView freeShipThreshold={shipping.freeShipEnabled ? shipping.freeShipThreshold : Number.MAX_SAFE_INTEGER} />
    </div>
  );
}
