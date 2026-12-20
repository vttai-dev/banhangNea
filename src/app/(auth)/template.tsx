/**
 * Template cho nhóm route xác thực (đăng nhập / đăng ký / quên mật khẩu).
 * Remount theo từng route → nội dung fade-in + dịch lên nhẹ, thống nhất với toàn site.
 */
export default function AuthTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
