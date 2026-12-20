export type RoleName =
  | "SUPER_ADMIN"
  | "SALES_STAFF"
  | "WAREHOUSE_STAFF"
  | "ORDER_STAFF"
  | "CUSTOMER";

export const PERMISSIONS = {
  DASHBOARD_VIEW: "dashboard.view",
  PRODUCTS_VIEW: "products.view",
  PRODUCTS_MANAGE: "products.manage",
  CATEGORIES_MANAGE: "categories.manage",
  INVENTORY_VIEW: "inventory.view",
  INVENTORY_MANAGE: "inventory.manage",
  ORDERS_VIEW: "orders.view",
  ORDERS_MANAGE: "orders.manage",
  CUSTOMERS_VIEW: "customers.view",
  CUSTOMERS_MANAGE: "customers.manage",
  PROMOTIONS_MANAGE: "promotions.manage",
  CONTENT_MANAGE: "content.manage",
  MEDIA_MANAGE: "media.manage",
  SETTINGS_MANAGE: "settings.manage",
  STAFF_MANAGE: "staff.manage",
  AUDIT_VIEW: "audit.view",
  COST_VIEW: "cost.view",
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS: { code: PermissionCode; description: string }[] = [
  { code: PERMISSIONS.DASHBOARD_VIEW, description: "Xem dashboard tổng quan" },
  { code: PERMISSIONS.PRODUCTS_VIEW, description: "Xem sản phẩm trong admin" },
  { code: PERMISSIONS.PRODUCTS_MANAGE, description: "Thêm/sửa/xóa sản phẩm, biến thể" },
  { code: PERMISSIONS.CATEGORIES_MANAGE, description: "Quản lý danh mục, thương hiệu" },
  { code: PERMISSIONS.INVENTORY_VIEW, description: "Xem tồn kho" },
  { code: PERMISSIONS.INVENTORY_MANAGE, description: "Nhập/xuất/kho, kiểm kê" },
  { code: PERMISSIONS.ORDERS_VIEW, description: "Xem đơn hàng" },
  { code: PERMISSIONS.ORDERS_MANAGE, description: "Cập nhật trạng thái, xác nhận thanh toán" },
  { code: PERMISSIONS.CUSTOMERS_VIEW, description: "Xem khách hàng" },
  { code: PERMISSIONS.CUSTOMERS_MANAGE, description: "Sửa ghi chú khách hàng" },
  { code: PERMISSIONS.PROMOTIONS_MANAGE, description: "Quản lý mã giảm giá, khuyến mãi, tier" },
  { code: PERMISSIONS.CONTENT_MANAGE, description: "Quản lý banner, giao diện, nội dung chính sách" },
  { code: PERMISSIONS.MEDIA_MANAGE, description: "Upload/quản lý media" },
  { code: PERMISSIONS.SETTINGS_MANAGE, description: "Cài đặt hệ thống, nhân viên" },
  { code: PERMISSIONS.STAFF_MANAGE, description: "Quản lý nhân viên và phân quyền" },
  { code: PERMISSIONS.AUDIT_VIEW, description: "Xem nhật ký hoạt động" },
  { code: PERMISSIONS.COST_VIEW, description: "Xem giá nhập hàng và lợi nhuận" },
];

export const ROLE_PERMISSIONS: Record<RoleName, PermissionCode[]> = {
  SUPER_ADMIN: ALL_PERMISSIONS.map((p) => p.code),
  SALES_STAFF: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PRODUCTS_VIEW,
    PERMISSIONS.PRODUCTS_MANAGE,
    PERMISSIONS.CATEGORIES_MANAGE,
    PERMISSIONS.ORDERS_VIEW,
    PERMISSIONS.CUSTOMERS_VIEW,
    PERMISSIONS.CUSTOMERS_MANAGE,
    PERMISSIONS.PROMOTIONS_MANAGE,
    PERMISSIONS.MEDIA_MANAGE,
    PERMISSIONS.CONTENT_MANAGE,
  ],
  WAREHOUSE_STAFF: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PRODUCTS_VIEW,
    PERMISSIONS.INVENTORY_VIEW,
    PERMISSIONS.INVENTORY_MANAGE,
    PERMISSIONS.ORDERS_VIEW,
    PERMISSIONS.MEDIA_MANAGE,
    PERMISSIONS.COST_VIEW,
  ],
  ORDER_STAFF: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PRODUCTS_VIEW,
    PERMISSIONS.ORDERS_VIEW,
    PERMISSIONS.ORDERS_MANAGE,
    PERMISSIONS.CUSTOMERS_VIEW,
    PERMISSIONS.INVENTORY_VIEW,
  ],
  CUSTOMER: [],
};

export const ROLE_LABELS: Record<RoleName, string> = {
  SUPER_ADMIN: "Quản trị viên tối cao",
  SALES_STAFF: "Nhân viên bán hàng",
  WAREHOUSE_STAFF: "Nhân viên quản lý kho",
  ORDER_STAFF: "Nhân viên xử lý đơn hàng",
  CUSTOMER: "Khách hàng",
};

export const STAFF_ROLES: RoleName[] = [
  "SUPER_ADMIN",
  "SALES_STAFF",
  "WAREHOUSE_STAFF",
  "ORDER_STAFF",
];

export function isStaffRole(role?: string | null): boolean {
  return !!role && STAFF_ROLES.includes(role as RoleName);
}

export function hasPermission(
  permissions: string[] | undefined | null,
  permission: string
): boolean {
  if (!permissions) return false;
  return permissions.includes(permission) || permissions.includes("*");
}
