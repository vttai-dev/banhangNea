import { prisma } from "@/lib/db";
import { getStoreSettings } from "@/lib/settings";
import { ShopHeader, type NavCategory } from "@/components/shop/header";
import { ShopFooter } from "@/components/shop/footer";

export const dynamic = "force-dynamic";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [store, categories] = await Promise.all([
    getStoreSettings(),
    prisma.category.findMany({
      where: { isActive: true, parentId: null },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        slug: true,
        children: {
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
          select: { id: true, name: true, slug: true },
        },
      },
    }),
  ]);

  return (
    <div className="flex min-h-screen flex-col">
      <ShopHeader store={store} categories={categories as NavCategory[]} />
      <main className="flex-1">{children}</main>
      <ShopFooter store={store} />
    </div>
  );
}
