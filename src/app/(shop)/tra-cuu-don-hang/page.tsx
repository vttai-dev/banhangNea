import type { Metadata } from "next";
import { Breadcrumb } from "@/components/shop/breadcrumb";
import { LookupForm } from "@/components/shop/lookup-form";

export const metadata: Metadata = {
  title: "Tra cứu đơn hàng",
  description: "Tra cứu trạng thái đơn hàng NEA Stationery bằng mã đơn hàng và số điện thoại đặt hàng.",
  alternates: { canonical: "/tra-cuu-don-hang" },
};

export default function LookupPage() {
  return (
    <div className="container-page py-6 sm:py-8">
      <Breadcrumb items={[{ label: "Tra cứu đơn hàng" }]} />
      <LookupForm />
    </div>
  );
}
