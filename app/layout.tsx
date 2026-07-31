import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pikachu Plush Archive",
  description: "세계 곳곳에서 출시된 피카츄 인형을 기록하는 아카이브",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
