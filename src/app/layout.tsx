import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Dialogs, Toaster } from "@/components/ui";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin", "latin-ext"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: { default: "ScoreStage — jurizare live", template: "%s · ScoreStage" },
  description: "Platformă universală de jurizare live și management al competițiilor.",
  applicationName: "ScoreStage",
  appleWebApp: { capable: true, title: "ScoreStage", statusBarStyle: "black-translucent" },
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }, { url: "/icons/icon.svg", type: "image/svg+xml" }],
    apple: "/icons/apple-touch-icon.png",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#f4f5fb",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const THEME = `try{if(localStorage.getItem("ss_theme")==="dark"){document.documentElement.dataset.theme="dark";var m=document.querySelector('meta[name="theme-color"]');m&&m.setAttribute("content","#06070d")}}catch(e){}`;

const SW = `window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__ssInstall=e;window.dispatchEvent(new Event('ss-install'))});window.addEventListener('appinstalled',function(){window.__ssInstall=null});if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){})})}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ro" data-theme="light" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <script dangerouslySetInnerHTML={{ __html: THEME }} />
        {children}
        <Toaster />
        <Dialogs />
        <script dangerouslySetInnerHTML={{ __html: SW }} />
      </body>
    </html>
  );
}
