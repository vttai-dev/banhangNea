"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  Clock,
  Loader2,
  Package,
  RefreshCw,
  ShoppingCart,
  TrendingUp,
  Users,
  XCircle,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatNumber, formatVND, orderStatusLabel, paymentMethodLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

interface DashboardData {
  range: string;
  revenue: { today: number; month: number; year: number; range: number; rangeOrders: number; totalPaidOrders: number };
  profit: number | null;
  orders: { total: number; newToday: number; statusCounts: Record<string, number>; pending: number; delivered: number; cancelled: number };
  cod: { pendingCount: number; pendingAmount: number };
  paymentMethods: { method: string; count: number; amount: number }[];
  chart: { key: string; label: string; revenue: number; orders: number }[];
  topProducts: { id: string; name: string; slug: string; soldCount: number; price: number; images: { thumbUrl: string | null; url: string }[] }[];
  lowStock: { variantId: string; sku: string; variantName: string; productName: string; quantity: number; reserved: number; available: number; threshold: number }[];
  customers: { total: number; newThisMonth: number };
}

const RANGES = [
  { value: "day", label: "Hôm nay" },
  { value: "week", label: "7 ngày" },
  { value: "month", label: "Tháng này" },
  { value: "year", label: "Năm nay" },
];

const PIE_COLORS = ["#A98B6F", "#93A786", "#D09A8F", "#DCC6A4", "#B2C1A7", "#9C8FB0"];

export function DashboardView() {
  const [range, setRange] = useState("month");
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (r: string) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/dashboard?range=${r}`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Không tải được dữ liệu dashboard");
        return;
      }
      setData(json);
    } catch {
      setError("Không kết nối được máy chủ");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(range);
  }, [range, load]);

  if (loading && !data) {
    return (
      <div className="flex h-64 items-center justify-center text-ink-muted">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Đang tải dashboard...
      </div>
    );
  }

  if (error && !data) {
    return (
      <Card className="p-6 text-center">
        <p className="text-sm text-red-600">{error}</p>
        <Button className="mt-3" size="sm" onClick={() => load(range)}>Thử lại</Button>
      </Card>
    );
  }

  if (!data) return null;

  const kpis = [
    {
      label: `Doanh thu (${RANGES.find((r) => r.value === range)?.label.toLowerCase()})`,
      value: formatVND(data.revenue.range),
      sub: `${data.revenue.rangeOrders} đơn đã thanh toán`,
      icon: TrendingUp,
      tone: "bg-sage-100 text-sage-700",
    },
    {
      label: "Hôm nay",
      value: formatVND(data.revenue.today),
      sub: `${data.orders.newToday} đơn mới hôm nay`,
      icon: Banknote,
      tone: "bg-brand-100 text-brand-700",
    },
    {
      label: "Tháng này",
      value: formatVND(data.revenue.month),
      sub: `Năm nay: ${formatVND(data.revenue.year)}`,
      icon: ArrowUpRight,
      tone: "bg-cream-200 text-brand-800",
    },
    {
      label: "Lợi nhuận dự kiến (kỳ)",
      value: data.profit == null ? "Không có quyền xem" : formatVND(data.profit),
      sub: data.profit == null ? "Cần quyền xem giá nhập" : "Đã trừ giá nhập, chưa trừ phí vận hành",
      icon: TrendingUp,
      tone: "bg-blush-100 text-blush-500",
    },
  ];

  const orderKpis = [
    { label: "Tổng đơn hàng", value: formatNumber(data.orders.total), icon: ShoppingCart, tone: "bg-cream-200 text-brand-800", href: "/admin/don-hang" },
    { label: "Chờ xác nhận / thanh toán", value: formatNumber(data.orders.pending), icon: Clock, tone: "bg-amber-100 text-amber-800", href: "/admin/don-hang?status=PENDING_CONFIRMATION" },
    { label: "Đã giao / hoàn thành", value: formatNumber(data.orders.delivered), icon: CheckCircle2, tone: "bg-sage-100 text-sage-700", href: "/admin/don-hang?status=DELIVERED" },
    { label: "Đã hủy", value: formatNumber(data.orders.cancelled), icon: XCircle, tone: "bg-red-100 text-red-700", href: "/admin/don-hang?status=CANCELLED" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Tổng quan cửa hàng</h1>
          <p className="mt-0.5 text-sm text-ink-muted">Số liệu thực từ đơn hàng đã thanh toán (không gồm giao dịch thử nghiệm).</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-full border border-cream-300 bg-white p-1">
            {RANGES.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => setRange(r.value)}
                className={cn(
                  "rounded-full px-3 py-1.5 text-xs font-medium transition",
                  range === r.value ? "bg-brand-500 text-white" : "text-ink-muted hover:bg-cream-100"
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
          <Button variant="outline" size="icon-sm" onClick={() => load(range)} disabled={loading} aria-label="Tải lại">
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          </Button>
        </div>
      </div>

      {/* KPI chính */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label} className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs text-ink-muted">{k.label}</p>
                <p className="mt-1 truncate font-display text-xl font-semibold text-ink sm:text-2xl">{k.value}</p>
                <p className="mt-0.5 truncate text-[11px] text-ink-light">{k.sub}</p>
              </div>
              <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", k.tone)}>
                <k.icon className="h-4 w-4" />
              </span>
            </div>
          </Card>
        ))}
      </div>

      {/* KPI đơn hàng */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {orderKpis.map((k) => (
          <Link key={k.label} href={k.href}>
            <Card className="h-full p-3.5 transition hover:-translate-y-0.5 hover:shadow-card">
              <div className="flex items-center gap-2.5">
                <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", k.tone)}>
                  <k.icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-lg font-semibold text-ink">{k.value}</p>
                  <p className="truncate text-[11px] text-ink-muted">{k.label}</p>
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        {/* Biểu đồ doanh thu */}
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">Biểu đồ doanh thu</h2>
              <p className="text-xs text-ink-muted">
                {range === "year" ? "Theo tháng trong năm" : range === "day" ? "Hôm nay" : "Theo ngày"}
              </p>
            </div>
            <Badge variant="secondary">Đơn đã thanh toán</Badge>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.chart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="revGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#A98B6F" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#A98B6F" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#EADBC2" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#7C746A" }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                <YAxis tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`} tick={{ fontSize: 11, fill: "#7C746A" }} axisLine={false} tickLine={false} width={44} />
                <Tooltip
                  formatter={(value) => [formatVND(Number(value)), "Doanh thu"]}
                  labelStyle={{ color: "#3D3730", fontWeight: 600 }}
                  contentStyle={{ borderRadius: 12, border: "1px solid #EADBC2", fontSize: 12 }}
                />
                <Area type="monotone" dataKey="revenue" stroke="#A98B6F" strokeWidth={2} fill="url(#revGradient)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Phương thức thanh toán */}
        <Card className="p-5">
          <h2 className="mb-1 font-display text-lg font-semibold text-ink">Phương thức thanh toán</h2>
          <p className="mb-2 text-xs text-ink-muted">Số đơn theo từng phương thức</p>
          {data.paymentMethods.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-muted">Chưa có dữ liệu</p>
          ) : (
            <>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.paymentMethods} dataKey="count" nameKey="method" innerRadius={42} outerRadius={68} paddingAngle={3}>
                      {data.paymentMethods.map((m, i) => (
                        <Cell key={m.method} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value, name) => [`${value} đơn`, paymentMethodLabel(String(name))]} contentStyle={{ borderRadius: 12, border: "1px solid #EADBC2", fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 space-y-1.5">
                {data.paymentMethods.map((m, i) => (
                  <div key={m.method} className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                      <span className="truncate text-ink-muted">{paymentMethodLabel(m.method)}</span>
                    </span>
                    <span className="shrink-0 font-medium text-ink">{m.count} đơn · {formatVND(m.amount)}</span>
                  </div>
                ))}
              </div>
            </>
          )}

          <div className="mt-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
            <p className="flex items-center gap-1.5 font-semibold"><Banknote className="h-3.5 w-3.5" /> COD chưa đối soát</p>
            <p className="mt-1">
              {data.cod.pendingCount} đơn · {formatVND(data.cod.pendingAmount)}
            </p>
            <Link href="/admin/don-hang?paymentMethod=COD&paymentStatus=UNPAID" className="mt-1 inline-block font-medium underline">
              Xem danh sách COD →
            </Link>
          </div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Top sản phẩm bán chạy */}
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-ink">Sản phẩm bán chạy</h2>
            <Link href="/admin/san-pham" className="text-xs font-medium text-brand-700 hover:underline">Quản lý sản phẩm →</Link>
          </div>
          {data.topProducts.length === 0 ? (
            <p className="py-6 text-center text-sm text-ink-muted">Chưa có sản phẩm</p>
          ) : (
            <div className="space-y-2.5">
              {data.topProducts.map((p, i) => (
                <Link key={p.id} href={`/admin/san-pham/${p.id}`} className="flex items-center gap-3 rounded-xl p-1.5 transition hover:bg-cream-50">
                  <span className="w-5 text-center font-display text-sm font-semibold text-ink-light">{i + 1}</span>
                  <span className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-cream-100">
                    {p.images[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.images[0].thumbUrl || p.images[0].url} alt={p.name} className="h-full w-full object-cover" loading="lazy" />
                    ) : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-1 text-sm font-medium text-ink">{p.name}</span>
                    <span className="text-[11px] text-ink-muted">{formatVND(p.price)}</span>
                  </span>
                  <span className="shrink-0 rounded-full bg-cream-100 px-2 py-0.5 text-[11px] font-medium text-brand-800">
                    Đã bán {p.soldCount}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </Card>

        {/* Sắp hết hàng */}
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 font-display text-lg font-semibold text-ink">
              <AlertTriangle className="h-4 w-4 text-amber-500" /> Sản phẩm sắp hết hàng
            </h2>
            <Link href="/admin/kho?low=1" className="text-xs font-medium text-brand-700 hover:underline">Quản lý kho →</Link>
          </div>
          {data.lowStock.length === 0 ? (
            <p className="flex items-center gap-2 py-6 text-center text-sm text-ink-muted">
              <Package className="h-4 w-4" /> Không có SKU nào sắp hết hàng 🎉
            </p>
          ) : (
            <div className="space-y-2">
              {data.lowStock.map((l) => (
                <div key={l.variantId} className="flex items-center justify-between gap-2 rounded-xl border border-cream-200 p-2.5">
                  <div className="min-w-0">
                    <p className="line-clamp-1 text-sm font-medium text-ink">{l.productName}</p>
                    <p className="text-[11px] text-ink-muted">{l.variantName} · {l.sku}</p>
                  </div>
                  <div className="text-right">
                    <p className={cn("text-sm font-semibold", l.available <= 0 ? "text-red-600" : "text-amber-700")}>
                      {l.available <= 0 ? "Hết hàng" : `Còn ${l.available}`}
                    </p>
                    <p className="text-[10px] text-ink-light">Đang giữ: {l.reserved}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Thống kê trạng thái đơn + khách hàng */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-3 font-display text-lg font-semibold text-ink">Trạng thái đơn hàng</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {Object.entries(data.orders.statusCounts).map(([status, count]) => (
              <Link
                key={status}
                href={`/admin/don-hang?status=${status}`}
                className="rounded-xl border border-cream-200 p-3 transition hover:border-brand-300 hover:bg-cream-50"
              >
                <p className="font-display text-xl font-semibold text-ink">{count}</p>
                <p className="text-[11px] text-ink-muted">{orderStatusLabel(status)}</p>
              </Link>
            ))}
            {Object.keys(data.orders.statusCounts).length === 0 && (
              <p className="col-span-full py-4 text-center text-sm text-ink-muted">Chưa có đơn hàng</p>
            )}
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-ink">Khách hàng</h2>
            <Link href="/admin/khach-hang" className="text-xs font-medium text-brand-700 hover:underline">Quản lý khách hàng →</Link>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-cream-200 text-brand-700">
              <Users className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display text-2xl font-semibold text-ink">{formatNumber(data.customers.total)}</p>
              <p className="text-xs text-ink-muted">Tổng khách hàng · {data.customers.newThisMonth} khách mới tháng này</p>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2 rounded-xl bg-cream-50 p-3 text-xs text-ink-muted">
            <ArrowDownRight className="h-4 w-4 shrink-0 text-brand-500" />
            <span>Doanh thu chỉ ghi nhận đơn đã thanh toán, đã loại giao dịch thử nghiệm và đơn hủy/hoàn trả.</span>
          </div>
        </Card>
      </div>
    </div>
  );
}
