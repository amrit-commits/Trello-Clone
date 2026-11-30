import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Relay · Project workspace",
  description: "A focused Kanban workspace for engineering teams.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
