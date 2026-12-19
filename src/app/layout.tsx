import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "우리 반 마니또 | 학급 비밀 친구 프로그램",
  description:
    "교사가 손쉽게 운영하고 학생이 안전하게 참여하는 학급 마니또 웹 애플리케이션",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
