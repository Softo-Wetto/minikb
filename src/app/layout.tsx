import "@/app/globals.css";
import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { unstable_rethrow } from "next/navigation";
import AppShell from "@/components/app-shell";
import { getCurrentProfile } from "@/lib/auth";

const geist = Geist({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-geist",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://docs.softowetto.com"),
  title: {
    default: "MiniKB | Internal Knowledge Base and Client Documentation",
    template: "%s | MiniKB",
  },
  description:
    "MiniKB is a clean internal knowledge base for organizing articles, client documentation, assets, folders, attachments, and operational notes.",
  applicationName: "MiniKB",
  keywords: [
    "knowledge base",
    "internal documentation",
    "client documentation",
    "IT documentation",
    "runbooks",
    "assets",
    "company knowledge base",
  ],
  authors: [{ name: "MiniKB" }],
  creator: "MiniKB",
  publisher: "MiniKB",
  category: "productivity",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    shortcut: "/favicon.ico",
    apple: "/icon.svg",
  },
  openGraph: {
    type: "website",
    url: "https://docs.softowetto.com",
    siteName: "MiniKB",
    title: "MiniKB | Internal Knowledge Base and Client Documentation",
    description:
      "Organize internal articles, client documentation, folders, attachments, and IT asset notes in one focused workspace.",
    images: [
      {
        url: "/icon.svg",
        width: 512,
        height: 512,
        alt: "MiniKB logo",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "MiniKB | Internal Knowledge Base and Client Documentation",
    description:
      "Organize internal articles, client documentation, folders, attachments, and IT asset notes in one focused workspace.",
    images: ["/icon.svg"],
  },
  robots: {
    index: false,
    follow: false,
  },
};

export const viewport: Viewport = {
  themeColor: "#0c0c0e",
  colorScheme: "dark",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const profile = await getCurrentProfile().catch((error) => {
    // Next signals "this page depends on the visitor" by throwing; let that through.
    unstable_rethrow(error);
    // The database is down. The page itself says so; keep the frame standing.
    return null;
  });

  return (
    <html lang="en" data-scroll-behavior="smooth" className={geist.variable}>
      <body className="minikb-root">
        <AppShell profile={profile}>{children}</AppShell>
      </body>
    </html>
  );
}
