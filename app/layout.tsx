import "./globals.css";
import { ReactNode } from "react";

export const metadata = {
  title: "Social Buzz Scout",
  description: "IG postlarını eğlenceli/serious ve SEO-dostu metinle özetler",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
