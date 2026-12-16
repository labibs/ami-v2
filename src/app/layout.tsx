import type { Metadata, Viewport } from "next";
import "./globals.css";
import ServiceWorkerCleanup from "@/components/ServiceWorkerCleanup";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://ami.unugha.ac.id";
const siteTitle = "AMI UNUGHA | Sistem Informasi Audit Mutu Internal";
const siteDescription =
  "Sistem Informasi Audit Mutu Internal (AMI) Lembaga Penjaminan Mutu (LPM) Universitas Nahdlatul Ulama Al Ghazali (UNUGHA) Cilacap.";

export const viewport: Viewport = {
  themeColor: "#059669",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: siteTitle,
    template: "%s | AMI UNUGHA",
  },
  description: siteDescription,
  applicationName: "AMI UNUGHA",
  keywords: [
    "AMI",
    "Audit Mutu Internal",
    "SPMI",
    "LPM UNUGHA",
    "UNUGHA Cilacap",
    "Penjaminan Mutu",
  ],
  authors: [{ name: "LPM UNUGHA Cilacap" }],
  creator: "LPM UNUGHA Cilacap",
  icons: {
    icon: [
      { url: "/assets/img/togaa.png", type: "image/png" },
    ],
    shortcut: ["/assets/img/togaa.png"],
    apple: [
      { url: "/assets/img/togaa.png", type: "image/png" },
    ],
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: siteUrl,
    siteName: "AMI - UNUGHA Cilacap",
    title: siteTitle,
    description: siteDescription,
    images: [
      {
        url: "/assets/img/togaa.png",
        width: 512,
        height: 512,
        alt: "Logo AMI UNUGHA Cilacap",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: siteTitle,
    description: siteDescription,
    images: ["/assets/img/togaa.png"],
  },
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
