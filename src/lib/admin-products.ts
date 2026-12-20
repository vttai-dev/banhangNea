import type { Prisma, ProductStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { normalizeVi, slugify } from "@/lib/utils";
import { productInputSchema, type variantInputSchema } from "@/lib/validation";
import { adjustInventory } from "@/lib/inventory";
import { getGeneralSettings } from "@/lib/settings";

export type ProductInput = z.infer<typeof productInputSchema>;
type VariantInput = z.infer<typeof variantInputSchema>;

/** Chuẩn hóa giá khuyến mãi: chỉ giữ khi > 0 và < giá bán */
function cleanSale(price: number, salePrice?: number | null): number | null {
  if (salePrice == null || salePrice <= 0 || salePrice >= price) return null;
  return salePrice;
}

function buildSearchText(name: string, sku: string, tags?: string[]): string {
  return normalizeVi(`${name} ${sku} ${(tags ?? []).join(" ")}`).trim();
}

function parseDate(v?: string | null): Date | null {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

/* ─────────────────────────── Tạo sản phẩm ─────────────────────────── */

export async function createProduct(input: ProductInput, actorId?: string) {
  const general = await getGeneralSettings();

  // Kiểm tra trùng slug / SKU
  const dup = await prisma.product.findFirst({
    where: { OR: [{ slug: input.slug }, { sku: input.sku }] },
    select: { slug: true, sku: true },
  });
  if (dup) throw new Error(dup.slug === input.slug ? "Slug sản phẩm đã tồn tại" : "Mã SKU sản phẩm đã tồn tại");

  const variantSkus = input.variants.map((v) => v.sku);
  if (new Set(variantSkus).size !== variantSkus.length) {
    throw new Error("Các biến thể không được trùng SKU");
  }
  const dupSku = await prisma.productVariant.findFirst({
    where: { sku: { in: variantSkus } },
    select: { sku: true },
  });
  if (dupSku) throw new Error(`SKU biến thể "${dupSku.sku}" đã tồn tại`);

  const category = await prisma.category.findUnique({ where: { id: input.categoryId } });
  if (!category) throw new Error("Danh mục không tồn tại");

  const publishedAt = parseDate(input.publishedAt);
  const status: ProductStatus =
    input.status === "SCHEDULED" && !publishedAt ? "DRAFT" : (input.status ?? "ACTIVE");

  const product = await prisma.$transaction(async (tx) => {
    const created = await tx.product.create({
      data: {
        name: input.name,
        slug: input.slug,
        sku: input.sku,
        categoryId: input.categoryId,
        brandId: input.brandId || null,
        shortDescription: input.shortDescription || null,
        description: input.description || null,
        price: input.price,
        originalPrice: input.originalPrice ?? null,
        salePrice: cleanSale(input.price, input.salePrice),
        costPrice: input.costPrice ?? null,
        status,
        isFeatured: input.isFeatured ?? false,
        weightGram: input.weightGram ?? 0,
        lengthCm: input.lengthCm ?? null,
        widthCm: input.widthCm ?? null,
        heightCm: input.heightCm ?? null,
        seoTitle: input.seoTitle || input.name,
        seoDescription: input.seoDescription || input.shortDescription || null,
        tags: input.tags ?? [],
        searchText: buildSearchText(input.name, input.sku, input.tags),
        publishedAt: publishedAt ?? (status === "ACTIVE" ? new Date() : null),
      },
    });

    for (let i = 0; i < input.variants.length; i++) {
      const v = input.variants[i];
      const stock = Math.max(0, v.stock ?? 0);
      const variant = await tx.productVariant.create({
        data: {
          productId: created.id,
          sku: v.sku,
          name: v.name,
          color: v.color || null,
          size: v.size || null,
          pattern: v.pattern || null,
          price: v.price,
          originalPrice: v.originalPrice ?? input.originalPrice ?? null,
          salePrice: cleanSale(v.price, v.salePrice),
          image: v.image || null,
          isActive: v.isActive ?? true,
          sortOrder: v.sortOrder ?? i,
          inventory: {
            create: {
              quantity: stock,
              reserved: 0,
              lowStockThreshold: v.lowStockThreshold ?? general.lowStockThreshold,
            },
          },
        },
      });

      if (stock > 0) {
        await tx.inventoryTransaction.create({
          data: {
            variantId: variant.id,
            type: "IMPORT",
            quantity: stock,
            beforeQty: 0,
            afterQty: stock,
            note: "Tồn kho ban đầu khi tạo sản phẩm",
            createdById: actorId ?? null,
          },
        });
      }
    }

    if (input.images?.length) {
      let primarySet = false;
      for (let i = 0; i < input.images.length; i++) {
        const img = input.images[i];
        const isPrimary = img.isPrimary && !primarySet ? true : false;
        if (isPrimary) primarySet = true;
        await tx.productImage.create({
          data: {
            productId: created.id,
            variantId: img.variantId || null,
            url: img.url,
            thumbUrl: img.thumbUrl ?? null,
            smUrl: img.smUrl ?? null,
            mdUrl: img.mdUrl ?? null,
            lgUrl: img.lgUrl ?? null,
            alt: img.alt || input.name,
            width: img.width ?? null,
            height: img.height ?? null,
            sizeBytes: img.sizeBytes ?? null,
            lqip: img.lqip ?? null,
            sortOrder: img.sortOrder ?? i,
            isPrimary,
          },
        });
      }
    }

    if (input.videos?.length) {
      for (let i = 0; i < input.videos.length; i++) {
        const video = input.videos[i];
        await tx.productVideo.create({
          data: {
            productId: created.id,
            url: video.url,
            thumbnailUrl: video.thumbnailUrl ?? null,
            title: video.title || null,
            sortOrder: video.sortOrder ?? i,
            sizeBytes: video.sizeBytes ?? null,
          },
        });
      }
    }

    if (input.relatedIds?.length) {
      await tx.relatedProduct.createMany({
        data: input.relatedIds
          .filter((rid) => rid !== created.id)
          .map((relatedId) => ({ productId: created.id, relatedId })),
        skipDuplicates: true,
      });
    }

    return created;
  });

  return product;
}

/* ─────────────────────────── Cập nhật sản phẩm ─────────────────────────── */

export async function updateProduct(id: string, input: ProductInput, actorId?: string) {
  const existing = await prisma.product.findUnique({
    where: { id },
    include: { variants: { include: { inventory: true } } },
  });
  if (!existing) throw new Error("Không tìm thấy sản phẩm");

  const general = await getGeneralSettings();

  const dup = await prisma.product.findFirst({
    where: { id: { not: id }, OR: [{ slug: input.slug }, { sku: input.sku }] },
    select: { slug: true, sku: true },
  });
  if (dup) throw new Error(dup.slug === input.slug ? "Slug sản phẩm đã tồn tại" : "Mã SKU sản phẩm đã tồn tại");

  const variantSkus = input.variants.map((v) => v.sku);
  if (new Set(variantSkus).size !== variantSkus.length) {
    throw new Error("Các biến thể không được trùng SKU");
  }
  const dupSku = await prisma.productVariant.findFirst({
    where: { sku: { in: variantSkus }, productId: { not: id } },
    select: { sku: true },
  });
  if (dupSku) throw new Error(`SKU biến thể "${dupSku.sku}" đã tồn tại`);

  const publishedAt = parseDate(input.publishedAt);
  const status: ProductStatus =
    input.status === "SCHEDULED" && !publishedAt ? "DRAFT" : (input.status ?? existing.status);

  const existingVariantIds = new Set(existing.variants.map((v) => v.id));
  const incomingIds = new Set(input.variants.map((v) => v.id).filter(Boolean) as string[]);

  // Kiểm tra xóa biến thể đang được tham chiếu trong đơn hàng chưa hoàn tất
  const toRemove = [...existingVariantIds].filter((vid) => !incomingIds.has(vid));
  for (const vid of toRemove) {
    const activeOrderItem = await prisma.orderItem.findFirst({
      where: {
        variantId: vid,
        order: { status: { in: ["PENDING_PAYMENT", "PENDING_CONFIRMATION", "CONFIRMED", "PACKING", "SHIPPING"] } },
      },
      select: { id: true },
    });
    if (activeOrderItem) {
      throw new Error("Không thể xóa biến thể đang có đơn hàng chưa hoàn tất. Hãy ẩn biến thể thay vì xóa.");
    }
  }

  const stockChanges: { variantId: string; newStock: number }[] = [];

  await prisma.$transaction(async (tx) => {
    await tx.product.update({
      where: { id },
      data: {
        name: input.name,
        slug: input.slug,
        sku: input.sku,
        categoryId: input.categoryId,
        brandId: input.brandId || null,
        shortDescription: input.shortDescription || null,
        description: input.description || null,
        price: input.price,
        originalPrice: input.originalPrice ?? null,
        salePrice: cleanSale(input.price, input.salePrice),
        costPrice: input.costPrice === undefined ? existing.costPrice : input.costPrice,
        status,
        isFeatured: input.isFeatured ?? false,
        weightGram: input.weightGram ?? 0,
        lengthCm: input.lengthCm ?? null,
        widthCm: input.widthCm ?? null,
        heightCm: input.heightCm ?? null,
        seoTitle: input.seoTitle || input.name,
        seoDescription: input.seoDescription || input.shortDescription || null,
        tags: input.tags ?? [],
        searchText: buildSearchText(input.name, input.sku, input.tags),
        publishedAt: publishedAt ?? existing.publishedAt,
      },
    });

    // Xóa biến thể không còn trong danh sách
    for (const vid of toRemove) {
      await tx.productVariant.delete({ where: { id: vid } });
    }

    for (let i = 0; i < input.variants.length; i++) {
      const v = input.variants[i];
      if (v.id && existingVariantIds.has(v.id)) {
        const prev = existing.variants.find((x) => x.id === v.id)!;
        await tx.productVariant.update({
          where: { id: v.id },
          data: {
            sku: v.sku,
            name: v.name,
            color: v.color || null,
            size: v.size || null,
            pattern: v.pattern || null,
            price: v.price,
            originalPrice: v.originalPrice ?? input.originalPrice ?? null,
            salePrice: cleanSale(v.price, v.salePrice),
            image: v.image || null,
            isActive: v.isActive ?? true,
            sortOrder: v.sortOrder ?? i,
          },
        });
        if (v.stock != null && v.stock !== prev.inventory?.quantity) {
          stockChanges.push({ variantId: v.id, newStock: v.stock });
        }
      } else {
        const stock = Math.max(0, v.stock ?? 0);
        const created = await tx.productVariant.create({
          data: {
            productId: id,
            sku: v.sku,
            name: v.name,
            color: v.color || null,
            size: v.size || null,
            pattern: v.pattern || null,
            price: v.price,
            originalPrice: v.originalPrice ?? input.originalPrice ?? null,
            salePrice: cleanSale(v.price, v.salePrice),
            image: v.image || null,
            isActive: v.isActive ?? true,
            sortOrder: v.sortOrder ?? i,
            inventory: {
              create: {
                quantity: stock,
                lowStockThreshold: v.lowStockThreshold ?? general.lowStockThreshold,
              },
            },
          },
        });
        if (stock > 0) {
          await tx.inventoryTransaction.create({
            data: {
              variantId: created.id,
              type: "IMPORT",
              quantity: stock,
              beforeQty: 0,
              afterQty: stock,
              note: "Tồn kho ban đầu khi thêm biến thể",
              createdById: actorId ?? null,
            },
          });
        }
      }
    }

    // Đồng bộ hình ảnh: xóa ảnh không còn trong payload, cập nhật/thêm mới
    if (input.images) {
      const incomingImageIds = input.images.map((i) => i.id).filter(Boolean) as string[];
      await tx.productImage.deleteMany({
        where: { productId: id, id: { notIn: incomingImageIds.length ? incomingImageIds : ["__none__"] } },
      });
      let primarySet = false;
      for (let i = 0; i < input.images.length; i++) {
        const img = input.images[i];
        const isPrimary = img.isPrimary && !primarySet ? true : false;
        if (isPrimary) primarySet = true;
        const data = {
          variantId: img.variantId || null,
          url: img.url,
          thumbUrl: img.thumbUrl ?? null,
          smUrl: img.smUrl ?? null,
          mdUrl: img.mdUrl ?? null,
          lgUrl: img.lgUrl ?? null,
          alt: img.alt || input.name,
          width: img.width ?? null,
          height: img.height ?? null,
          sizeBytes: img.sizeBytes ?? null,
          lqip: img.lqip ?? null,
          sortOrder: img.sortOrder ?? i,
          isPrimary,
        };
        if (img.id) {
          const belongs = await tx.productImage.findFirst({ where: { id: img.id, productId: id }, select: { id: true } });
          if (belongs) {
            await tx.productImage.update({ where: { id: img.id }, data });
            continue;
          }
        }
        await tx.productImage.create({ data: { ...data, productId: id } });
      }
    }

    if (input.videos) {
      await tx.productVideo.deleteMany({ where: { productId: id } });
      for (let i = 0; i < input.videos.length; i++) {
        const video = input.videos[i];
        await tx.productVideo.create({
          data: {
            productId: id,
            url: video.url,
            thumbnailUrl: video.thumbnailUrl ?? null,
            title: video.title || null,
            sortOrder: video.sortOrder ?? i,
            sizeBytes: video.sizeBytes ?? null,
          },
        });
      }
    }

    if (input.relatedIds) {
      await tx.relatedProduct.deleteMany({ where: { productId: id } });
      const valid = input.relatedIds.filter((rid) => rid !== id);
      if (valid.length) {
        await tx.relatedProduct.createMany({
          data: valid.map((relatedId) => ({ productId: id, relatedId })),
          skipDuplicates: true,
        });
      }
    }
  });

  // Điều chỉnh tồn kho cho các biến thể có thay đổi số lượng (ghi lịch sử ADJUST)
  for (const change of stockChanges) {
    try {
      await adjustInventory({
        variantId: change.variantId,
        type: "STOCKTAKE",
        quantity: change.newStock,
        note: "Cập nhật tồn kho từ trang sản phẩm",
        createdById: actorId,
      });
    } catch (err) {
      console.error("[updateProduct] Không điều chỉnh được kho:", (err as Error).message);
    }
  }

  return prisma.product.findUnique({ where: { id } });
}

/* ─────────────────────────── Nhân bản sản phẩm ─────────────────────────── */

export async function duplicateProduct(id: string) {
  const src = await prisma.product.findUnique({
    where: { id },
    include: {
      variants: { include: { inventory: true } },
      images: true,
      videos: true,
      relatedTo: true,
    },
  });
  if (!src) throw new Error("Không tìm thấy sản phẩm");

  const suffix = `-copy-${Date.now().toString(36)}`;
  const newSlug = `${src.slug}${suffix}`;
  const newSku = `${src.sku}-CP${Date.now().toString(36).toUpperCase().slice(-4)}`;

  return prisma.$transaction(async (tx) => {
    const created = await tx.product.create({
      data: {
        name: `${src.name} (bản sao)`,
        slug: newSlug,
        sku: newSku,
        categoryId: src.categoryId,
        brandId: src.brandId,
        shortDescription: src.shortDescription,
        description: src.description,
        price: src.price,
        originalPrice: src.originalPrice,
        salePrice: src.salePrice,
        costPrice: src.costPrice,
        status: "DRAFT",
        isFeatured: false,
        weightGram: src.weightGram,
        lengthCm: src.lengthCm,
        widthCm: src.widthCm,
        heightCm: src.heightCm,
        seoTitle: src.seoTitle,
        seoDescription: src.seoDescription,
        tags: src.tags,
        searchText: normalizeVi(`${src.name} ban sao ${newSku}`),
      },
    });

    for (const v of src.variants) {
      await tx.productVariant.create({
        data: {
          productId: created.id,
          sku: `${v.sku}-CP${Math.floor(Math.random() * 900 + 100)}`,
          name: v.name,
          color: v.color,
          size: v.size,
          pattern: v.pattern,
          price: v.price,
          originalPrice: v.originalPrice,
          salePrice: v.salePrice,
          image: v.image,
          isActive: v.isActive,
          sortOrder: v.sortOrder,
          inventory: {
            create: {
              quantity: v.inventory?.quantity ?? 0,
              lowStockThreshold: v.inventory?.lowStockThreshold ?? 5,
            },
          },
        },
      });
    }

    for (const img of src.images) {
      await tx.productImage.create({
        data: {
          productId: created.id,
          url: img.url,
          thumbUrl: img.thumbUrl,
          smUrl: img.smUrl,
          mdUrl: img.mdUrl,
          lgUrl: img.lgUrl,
          alt: img.alt,
          width: img.width,
          height: img.height,
          sizeBytes: img.sizeBytes,
          lqip: img.lqip,
          sortOrder: img.sortOrder,
          isPrimary: img.isPrimary,
        },
      });
    }

    for (const video of src.videos) {
      await tx.productVideo.create({
        data: {
          productId: created.id,
          url: video.url,
          thumbnailUrl: video.thumbnailUrl,
          title: video.title,
          sortOrder: video.sortOrder,
          sizeBytes: video.sizeBytes,
        },
      });
    }

    for (const rel of src.relatedTo) {
      await tx.relatedProduct.create({ data: { productId: created.id, relatedId: rel.relatedId } });
    }

    return created;
  });
}

/* ─────────────────────────── Import CSV ─────────────────────────── */

/** Tách một dòng CSV có hỗ trợ dấu ngoặc kép */
export function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function parseCsv(text: string): Record<string, string>[] {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  return lines.slice(1).map((line) => {
    const cells = parseCsvLine(line);
    const row: Record<string, string> = {};
    headers.forEach((h, i) => (row[h] = cells[i] ?? ""));
    return row;
  });
}

export interface ImportResult {
  created: number;
  failed: number;
  errors: string[];
}

/** Import sản phẩm từ CSV: name,sku,category_slug,price,original_price,sale_price,cost_price,stock,short_description,description,status,weight_gram */
export async function importProductsFromCsv(csvText: string, actorId?: string): Promise<ImportResult> {
  const rows = parseCsv(csvText);
  const result: ImportResult = { created: 0, failed: 0, errors: [] };

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const line = i + 2;
    try {
      const name = r.name?.trim();
      const sku = r.sku?.trim().toUpperCase();
      const categorySlug = r.category_slug?.trim() || r.category?.trim();
      const price = Number(r.price);
      if (!name || !sku || !categorySlug || !isFinite(price) || price <= 0) {
        throw new Error("Thiếu trường bắt buộc (name, sku, category_slug, price) hoặc giá không hợp lệ");
      }
      const category = await prisma.category.findUnique({ where: { slug: categorySlug } });
      if (!category) throw new Error(`Không tìm thấy danh mục "${categorySlug}"`);

      const slugBase = slugify(name);
      let slug = slugBase;
      let n = 1;
      while (await prisma.product.findUnique({ where: { slug }, select: { id: true } })) {
        slug = `${slugBase}-${n++}`;
      }

      const status = (["DRAFT", "ACTIVE", "OUT_OF_STOCK", "DISCONTINUED"].includes(r.status?.toUpperCase())
        ? r.status.toUpperCase()
        : "ACTIVE") as ProductStatus;

      const stock = Math.max(0, parseInt(r.stock || "0", 10) || 0);
      const originalPrice = r.original_price ? Number(r.original_price) : null;
      const salePrice = r.sale_price ? Number(r.sale_price) : null;
      const costPrice = r.cost_price ? Number(r.cost_price) : null;

      await createProduct(
        {
          name,
          slug,
          sku,
          categoryId: category.id,
          brandId: null,
          shortDescription: r.short_description || "",
          description: r.description || "",
          price,
          originalPrice: originalPrice && originalPrice > 0 ? originalPrice : null,
          salePrice: salePrice && salePrice > 0 ? salePrice : null,
          costPrice: costPrice && costPrice > 0 ? costPrice : null,
          status,
          isFeatured: false,
          weightGram: parseInt(r.weight_gram || "200", 10) || 200,
          lengthCm: null,
          widthCm: null,
          heightCm: null,
          seoTitle: "",
          seoDescription: "",
          tags: [],
          variants: [
            {
              sku,
              name: r.variant_name?.trim() || "Mặc định",
              color: r.color?.trim() || "",
              size: r.size?.trim() || "",
              pattern: "",
              price,
              originalPrice: originalPrice && originalPrice > 0 ? originalPrice : null,
              salePrice: salePrice && salePrice > 0 ? salePrice : null,
              image: "",
              stock,
              isActive: true,
              sortOrder: 0,
            },
          ],
          images: [],
          videos: [],
          relatedIds: [],
        },
        actorId
      );
      result.created++;
    } catch (err) {
      result.failed++;
      result.errors.push(`Dòng ${line}: ${(err as Error).message}`);
    }
  }
  return result;
}

export function productsToCsv(
  products: {
    name: string;
    sku: string;
    slug: string;
    category?: { name: string; slug: string } | null;
    price: unknown;
    originalPrice: unknown;
    salePrice: unknown;
    costPrice?: unknown;
    status: string;
    soldCount: number;
    variants?: { inventory?: { quantity: number } | null }[];
  }[]
): string {
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const header = ["name", "sku", "slug", "category", "price", "original_price", "sale_price", "cost_price", "status", "stock", "sold_count"];
  const lines = products.map((p) => {
    const stock = (p.variants ?? []).reduce((s, v) => s + (v.inventory?.quantity ?? 0), 0);
    return [
      p.name,
      p.sku,
      p.slug,
      p.category?.name ?? "",
      p.price,
      p.originalPrice ?? "",
      p.salePrice ?? "",
      p.costPrice ?? "",
      p.status,
      stock,
      p.soldCount,
    ]
      .map(esc)
      .join(",");
  });
  return "\uFEFF" + header.join(",") + "\n" + lines.join("\n");
}

/* ─────────────────────────── Chuẩn hóa input từ admin form ─────────────────────────── */

/** Làm sạch dữ liệu ảnh trước khi lưu (bỏ các field rỗng) */
export function normalizeProductImagePayload(
  images: ProductInput["images"]
): Prisma.ProductImageCreateWithoutProductInput[] | undefined {
  return images?.map((img, idx) => ({
    variant: img.variantId ? { connect: { id: img.variantId } } : undefined,
    url: img.url,
    thumbUrl: img.thumbUrl ?? null,
    smUrl: img.smUrl ?? null,
    mdUrl: img.mdUrl ?? null,
    lgUrl: img.lgUrl ?? null,
    alt: img.alt ?? null,
    width: img.width ?? null,
    height: img.height ?? null,
    sizeBytes: img.sizeBytes ?? null,
    lqip: img.lqip ?? null,
    sortOrder: img.sortOrder ?? idx,
    isPrimary: img.isPrimary ?? false,
  }));
}
