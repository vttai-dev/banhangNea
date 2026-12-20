/**
 * Template cho nhóm route cửa hàng.
 * Khác với layout (không remount), `template.tsx` được React remount mỗi lần
 * điều hướng trong segment này → lớp CSS `.page-enter` chạy lại hiệu ứng
 * fade-in + dịch lên 8px (~220ms, easing mềm) cho cả next/link, back/forward.
 * Không có JS, không chặn điều hướng, không tạo màn hình loading.
 */
export default function ShopTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
