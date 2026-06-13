import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI 每日资讯 — 自动爬取最新AI新闻",
  description: "每天早上7点自动爬取全网最新AI资讯，支持按来源筛选和点击跳转详情页",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-gray-50 text-gray-900">
        {children}
      </body>
    </html>
  );
}
