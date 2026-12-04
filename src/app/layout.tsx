import type { Metadata } from "next";
import "./globals.css";
import ServiceWorkerCleanup from "@/components/ServiceWorkerCleanup";

export const metadata: Metadata = {
  title: "AMI - UNUGHA | Audit Mutu Internal",
  description: "Sistem Informasi Audit Mutu Internal Universitas Nahdlatul Ulama Al Ghazali Cilacap",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body className="bg-slate-50 text-slate-900 antialiased font-sans">
        <ServiceWorkerCleanup />
        {children}
      </body>
    </html>
  );
}
