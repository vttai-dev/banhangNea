import type { Metadata } from "next";
import { ReviewManager } from "@/components/admin/review-manager";

export const metadata: Metadata = { title: "Đánh giá" };

export default function AdminReviewsPage() {
  return <ReviewManager />;
}
