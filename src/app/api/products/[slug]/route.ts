import { fail, ok } from "@/lib/api";
import { getProductBySlug, getRelatedFallback } from "@/lib/catalog";
import { prisma } from "@/lib/db";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;
    const product = await getProductBySlug(slug);
    if (!product) return fail("Không tìm thấy sản phẩm", 404);

    const reviews = await prisma.review.findMany({
      where: { productId: product.id, status: "APPROVED" },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        customerName: true,
        rating: true,
        content: true,
        images: true,
        adminReply: true,
        createdAt: true,
      },
    });

    const related =
      product.related.length > 0
        ? product.related
        : await getRelatedFallback(product.categoryId, product.id, 8);

    const { relatedTo: _relatedTo, ...rest } = product;
    void _relatedTo;

    return ok({ product: rest, reviews, related });
  } catch (err) {
    console.error("[api/products/slug]", (err as Error).message);
    return fail("Không tải được sản phẩm", 500);
  }
}
