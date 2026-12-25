import type { Metadata } from "next";
import { Geist, Martian_Mono } from "next/font/google";
import Nav from "@/components/Nav";
import { restoreTheme } from "@/lib/theme";
import "./globals.css";

const body = Geist({ variable: "--font-body", subsets: ["latin"] });
const code = Martian_Mono({ variable: "--font-code", subsets: ["latin"], axes: ["wdth"] });

export const metadata: Metadata = {
  title: { default: "API Playground", template: "%s | API Playground" },
  description: "One books API, built in several languages. Try them side by side and compare their speed.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${body.variable} ${code.variable} antialiased`} suppressHydrationWarning>
      <head>
        {/* Runs before the first paint, so a saved theme does not flash. */}
        <script dangerouslySetInnerHTML={{ __html: restoreTheme }} />
      </head>
      <body className="min-h-screen overflow-x-clip font-sans">
        <Nav />
        <main className="mx-auto max-w-[100rem] px-4 pb-20 sm:px-8">{children}</main>
      </body>
    </html>
  );
}
