import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NestFlow — Real Estate CRM",
  description:
    "A lead-to-close CRM for small real estate teams. Synthetic demo data only.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-teal-700 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:outline-2 focus:outline-offset-2 focus:outline-teal-900"
        >
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
