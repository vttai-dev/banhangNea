"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="no-print inline-flex items-center gap-1.5 rounded-full bg-[#3D3730] px-4 py-2 text-sm font-medium text-white"
    >
      <Printer className="h-4 w-4" /> In ngay
    </button>
  );
}
