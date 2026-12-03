import type { Metadata } from "next";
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
  const mode = dataMode();
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        {mode !== "live" && (
          <div className="bg-amber-100 text-amber-900 text-center text-sm py-1.5 px-4 print:hidden">
            {mode === "mock"
              ? "Demo mode: all numbers are sample data until API accounts are connected."
              : "Partly demo: some data sources are not connected yet, so some numbers are sample data."}
          </div>
        )}
        {children}
      </body>
    </html>
  );
}
