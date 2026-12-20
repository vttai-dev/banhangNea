/**
 * Template cho khu vực quản trị: nội dung từng trang admin xuất hiện mượt khi
 * chuyển route, sidebar/topbar trong layout admin đứng yên (không bị nháy).
 */
export default function AdminTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
