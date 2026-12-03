import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import { dataMode } from "@/lib/providers";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Searchlight: Search & AI visibility for agencies",
  description: "Track how your clients rank on Google and how often ChatGPT, Gemini and Perplexity recommend them.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const mock = dataMode() === "mock";
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        {mock && (
          <div className="bg-amber-100 text-amber-900 text-center text-sm py-1.5 px-4">
            Demo mode: all numbers are sample data until API accounts are connected.
          </div>
        )}
        <header className="border-b border-slate-200 bg-white">
          <nav className="mx-auto max-w-6xl flex items-center gap-6 px-6 h-14">
            <Link href="/" className="font-semibold text-lg tracking-tight">
              <span className="text-indigo-600">●</span> Searchlight
            </Link>
            <Link href="/" className="text-sm text-slate-600 hover:text-slate-900">Free AI audit</Link>
            <Link href="/dashboard" className="text-sm text-slate-600 hover:text-slate-900">Dashboard</Link>
          </nav>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500">
          Searchlight (working name)
        </footer>
      </body>
    </html>
  );
}
