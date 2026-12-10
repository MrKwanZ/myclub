import type { Metadata } from "next";
import Script from "next/script";
import { Toasts } from "@/components/Toasts";
import { SessionProvider } from "@/lib/session";
import "./globals.css";

const description = "Plan sessions and matches, track player attendance, and manage club finances with MyClub.";
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "MyClub | Club Management Assistant",
  description,
  robots: { index: true, follow: true },
  openGraph: {
    title: "MyClub | Club Management Assistant",
    description,
    type: "website",
    siteName: "MyClub",
  },
  twitter: {
    card: "summary_large_image",
    title: "MyClub | Club Management Assistant",
    description,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Script id="mc-theme-flag" strategy="beforeInteractive">
          {`try{if(localStorage.getItem("mc-theme")==="dark")document.documentElement.classList.add("dark")}catch(e){}`}
        </Script>
        <SessionProvider>
          {children}
          <Toasts />
        </SessionProvider>
      </body>
    </html>
  );
}
