import type { Metadata, Viewport } from "next";
import { SessionProvider } from "@/components/session";
import "./globals.css";

export const metadata: Metadata = {
  appleWebApp: { capable: true, title: "Ledgerline", statusBarStyle: "default" },
  title: "Ledgerline · the back office for small businesses",
  description:
    "A concept SaaS dashboard for small businesses: invoices, customers, expenses, team roles and subscription plans, with each company's data kept separate.",
};

export const viewport: Viewport = { themeColor: "#4f46e5" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
