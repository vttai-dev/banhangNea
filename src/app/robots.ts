import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/utils";

export default function robots(): MetadataRoute.Robots {
  const base = getSiteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/admin/", "/api/", "/tai-khoan", "/gio-hang", "/thanh-toan", "/don-hang/", "/thanh-toan-mo-phong/"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
