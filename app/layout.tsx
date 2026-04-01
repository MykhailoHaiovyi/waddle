import type { Metadata, Viewport } from "next";
import { DM_Mono, Syne } from "next/font/google";

import "./globals.css";
import { TooltipProvider } from "@/components/ui/tooltip";

const dmMono = DM_Mono({
  variable: "--font-dm-mono",
  subsets: ["latin"],
  weight: ["300", "400", "500"],
});

const syne = Syne({
  variable: "--font-syne",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  themeColor: '#6ecec8',
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: "PairWaddle",
  description: "Find your accountability partner",
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'PairWaddle',
  },
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }, { url: '/icon.png' }],
    apple: '/icons/icon-180.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${dmMono.variable} ${syne.variable} antialiased bg-background text-foreground`}>
<TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  );
}
