import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { auth } from "@/auth";
import { hasPermission, isStaffRole, PERMISSIONS } from "@/lib/rbac";
import { PrintButton } from "@/components/admin/print-button";
import { formatDateTime, formatVND, paymentMethodLabel } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function PrintOrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ type?: string }>;
}) {
  const session = await auth();
  if (!session?.user || !isStaffRole(session.user.role) || !hasPermission(session.user.permissions, PERMISSIONS.ORDERS_VIEW)) {
    notFound();
  }

  const { id } = await params;
  const { type = "package" } = await searchParams;
  const isShipping = type === "shipping";

  const [order, store] = await Promise.all([
    prisma.order.findUnique({
      where: { id },
      include: { items: true, payment: true },
    }),
    prisma.setting.findUnique({ where: { key: "store" } }).then((r) => (r?.value as { name?: string; hotline?: string; address?: string } | null) ?? null),
  ]);
  if (!order) notFound();

  const storeName = store?.name || "NEA Stationery";

  return (
    <div className="min-h-screen bg-white p-6 text-[13px] text-black print:p-0">
      <style>{`@page { size: A5; margin: 10mm; } body { background: #fff; }`}</style>

      <div className="mx-auto max-w-[148mm]">
        <div className="no-print mb-4 flex items-center justify-between gap-3">
          <p className="text-xs text-stone-500">
            {isShipping ? "Phiếu thông tin giao hàng" : "Phiếu đóng gói hàng"} – {order.code}
          </p>
          <PrintButton />
        </div>

        <header className="flex items-start justify-between border-b-2 border-black pb-3">
          <div>
            <h1 className="text-xl font-bold">{storeName}</h1>
            <p className="text-xs">{store?.hotline ? `Hotline: ${store.hotline}` : ""}</p>
            <p className="text-xs">{store?.address || ""}</p>
          </div>
          <div className="text-right">
            <p className="text-base font-bold">{isShipping ? "PHIẾU GIAO HÀNG" : "PHIẾU ĐÓNG GÓI"}</p>
            <p className="text-xs">Mã đơn: <b>{order.code}</b></p>
            <p className="text-xs">Ngày in: {formatDateTime(new Date())}</p>
          </div>
        </header>

        <section className="mt-3 grid grid-cols-2 gap-3 border-b border-dashed border-black pb-3 text-xs">
          <div>
            <p className="font-bold uppercase">Người gửi</p>
            <p>{storeName}</p>
            <p>{store?.address || ""}</p>
            {!isShipping && <p className="mt-1">SĐT: {store?.hotline || ""}</p>}
          </div>
          <div>
            <p className="font-bold uppercase">Người nhận</p>
            <p className="text-sm font-semibold">{order.shippingName}</p>
            <p>SĐT: <b>{order.shippingPhone}</b></p>
            <p>{order.shippingAddress}, {order.shippingWard}, {order.shippingDistrict}, {order.shippingProvince}</p>
          </div>
        </section>

        {isShipping ? (
          <>
            <section className="mt-3 border-b border-dashed border-black pb-3 text-xs">
              <p><b>Phương thức thanh toán:</b> {paymentMethodLabel(order.paymentMethod)}</p>
              {order.paymentMethod === "COD" ? (
                <p className="mt-1 text-base font-bold">TIỀN THU HỘ (COD): {formatVND(order.codAmount ?? order.total)}</p>
              ) : (
                <p className="mt-1 font-bold">Đã thanh toán / không thu tiền khi giao — Tổng đơn: {formatVND(order.total)}</p>
              )}
              {order.note && <p className="mt-1"><b>Ghi chú:</b> {order.note}</p>}
              <p className="mt-1"><b>Mã vận đơn:</b> {order.trackingCode || "……………………"}</p>
              <p><b>Đơn vị vận chuyển:</b> {order.shippingProvider || "……………………"}</p>
            </section>
            <section className="mt-4 text-xs">
              <p className="font-bold uppercase">Danh sách sản phẩm (kiểm tra khi giao)</p>
              <table className="mt-3 w-full border-collapse">
                <tbody>
                  {order.items.map((i) => (
                    <tr key={i.id} className="border-b border-dotted border-black">
                      <td className="py-1.5">{i.productName} – {i.variantName}</td>
                      <td className="py-1.5 text-center w-12">x{i.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        ) : (
          <>
            <section className="mt-3">
              <p className="text-xs font-bold uppercase">Danh sách sản phẩm cần đóng gói</p>
              <table className="mt-2 w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-black text-left">
                    <th className="py-1.5">STT</th>
                    <th className="py-1.5">SKU</th>
                    <th className="py-1.5">Sản phẩm</th>
                    <th className="py-1.5 text-center">SL</th>
                    <th className="py-1.5 text-right">Thành tiền</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((i, idx) => (
                    <tr key={i.id} className="border-b border-dotted border-black">
                      <td className="py-1.5">{idx + 1}</td>
                      <td className="py-1.5 font-mono">{i.sku}</td>
                      <td className="py-1.5">{i.productName} – {i.variantName}</td>
                      <td className="py-1.5 text-center font-bold">{i.quantity}</td>
                      <td className="py-1.5 text-right">{formatVND(i.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-3 ml-auto w-56 space-y-1 text-xs">
                <div className="flex justify-between"><span>Tạm tính</span><span>{formatVND(order.subtotal)}</span></div>
                {Number(order.tierDiscount) > 0 && <div className="flex justify-between"><span>Giảm mua nhiều</span><span>-{formatVND(order.tierDiscount)}</span></div>}
                {Number(order.couponDiscount) > 0 && <div className="flex justify-between"><span>Mã {order.couponCode}</span><span>-{formatVND(order.couponDiscount)}</span></div>}
                <div className="flex justify-between"><span>Phí vận chuyển</span><span>{formatVND(order.shippingFee)}</span></div>
                <div className="flex justify-between border-t border-black pt-1 text-sm font-bold"><span>Tổng cộng</span><span>{formatVND(order.total)}</span></div>
              </div>
            </section>
            <section className="mt-4 border-t border-dashed border-black pt-2 text-xs">
              <p><b>Ghi chú khách hàng:</b> {order.note || "Không có"}</p>
              <p><b>Ghi chú nội bộ:</b> {order.internalNote || "Không có"}</p>
              <p className="mt-1">☐ Đã đóng gói đủ sản phẩm & kiểm tra chất lượng</p>
              <p>☐ Đã kèm quà tặng / phiếu cảm ơn (nếu có)</p>
            </section>
          </>
        )}

        <footer className="mt-6 text-center text-[10px] text-stone-500">
          Cảm ơn quý khách đã mua sắm tại {storeName} ♥
        </footer>
      </div>
    </div>
  );
}
