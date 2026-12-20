import type { Metadata } from "next";
import { WishlistView } from "@/components/shop/wishlist-view";

export const metadata: Metadata = {
  title: "Sản phẩm yêu thích",
  robots: { index: false, follow: false },
};

export default function WishlistPage() {
  return <WishlistView />;
}
