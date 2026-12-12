import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { LazyToaster } from "@/components/layout/lazy-toaster";
import { ThemeProvider } from "@/components/layout/theme-provider";
import "./globals.css";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CSE Placement Portal | Sri Eshwar College of Engineering",
  description:
    "Department of Computer Science and Engineering Placement Portal — Sri Eshwar College of Engineering, Coimbatore.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <ThemeProvider>
          {children}
          <LazyToaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
