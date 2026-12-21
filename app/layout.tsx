import type { Metadata } from "next";
import { Geist, Fraunces } from "next/font/google";
import { publicOrigin } from "@/lib/public-origin";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const sans = Geist({ variable: "--font-sans", subsets: ["latin"] });
const serif = Fraunces({
  variable: "--font-serif",
  subsets: ["latin"],
  style: ["normal", "italic"],
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? publicOrigin;

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "Easy Reviews — Write a Google review",
    template: "%s · Easy Reviews",
  },
  description:
    "Rate your visit, choose what stood out, and edit a Google review in your own words.",
  openGraph: {
    title: "Easy Reviews",
    description:
      "Turn a few quick answers about your visit into a Google review you can edit and post.",
    url: "/",
    siteName: "Easy Reviews",
    type: "website",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable} antialiased`}>
      <body className="flex min-h-svh flex-col">
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}
