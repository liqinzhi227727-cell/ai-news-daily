import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 允许抓取外部网站
  async headers() {
    return [
      {
        source: '/api/news/:path*',
        headers: [
          {
            key: 'Access-Control-Allow-Origin',
            value: '*',
          },
        ],
      },
    ];
  },
  // 跳过构建错误（开发时外部依赖可能不存在）
  skipTrailingSlashRedirect: true,
};

export default nextConfig;
