import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Playfair_Display } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { getSiteUrl } from "@/lib/utils";

const sans = Be_Vietnam_Pro({
  subsets: ["vietnamese", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const display = Playfair_Display({
  subsets: ["vietnamese", "latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "NEA Stationery – Văn phòng phẩm tối giản, dụng cụ học tập xinh xắn",
    template: "%s | NEA Stationery",
  },
  description:
    "NEA Stationery – cửa hàng văn phòng phẩm, bút viết, sổ tay, giấy ghi chú và phụ kiện học tập theo phong cách tối giản Hàn Quốc. Giao hàng toàn quốc, COD & VietQR.",
  keywords: [
    "văn phòng phẩm",
    "dụng cụ học tập",
    "bút gel",
    "sổ tay",
    "NEA Stationery",
    "stationery",
  ],
  applicationName: "NEA Stationery",
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: "NEA Stationery",
    title: "NEA Stationery – Văn phòng phẩm tối giản",
    description:
      "Văn phòng phẩm, dụng cụ học tập, bút viết, sổ tay và phụ kiện phong cách Hàn Quốc – tối giản, dịu nhẹ.",
  },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#FAF5EC",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={`${sans.variable} ${display.variable}`}>
      <body className="min-h-screen bg-cream-50 font-sans text-ink">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
