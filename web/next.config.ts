import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 关闭开发模式的悬浮 DevTools 指示器（左下角"N"按钮，红点=开发警告）
  // 仅影响 next dev，生产构建无此物
  devIndicators: false,
};

export default nextConfig;
