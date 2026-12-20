"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function MockPayButtons({ orderCode }: { orderCode: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState<"success" | "failure" | null>(null);

  async function complete(outcome: "success" | "failure") {
    setLoading(outcome);
    try {
      const res = await fetch("/api/payments/mock/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderCode, outcome }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Không mô phỏng được giao dịch");
        return;
      }
      toast.success(json.message || "Đã xử lý giao dịch thử nghiệm");
      router.push(`/don-hang/${orderCode}`);
      router.refresh();
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Button size="lg" onClick={() => complete("success")} disabled={!!loading}>
        {loading === "success" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-1.5 h-4 w-4" />}
        Mô phỏng thanh toán THÀNH CÔNG
      </Button>
      <Button size="lg" variant="outline" onClick={() => complete("failure")} disabled={!!loading} className="border-red-200 text-red-600 hover:bg-red-50">
        {loading === "failure" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <XCircle className="mr-1.5 h-4 w-4" />}
        Mô phỏng thanh toán THẤT BẠI
      </Button>
    </div>
  );
}
