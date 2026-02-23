import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Writer Studio",
  description:
    "A focused studio for turning ideas into publish-ready tweets, threads, and long-form posts with AI collaboration.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
