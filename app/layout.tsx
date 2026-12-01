/**
 * The root layout is the top-level component wrapping all pages
 * in the application. It replaces `_app.tsx` and `_document.tsx`
 * from the Pages Router.
 *
 * @author Ajay Gandecha <agandecha@unc.edu>
 * @license MIT
 * @see https://comp426-25f.github.io/
 */

import type { Metadata } from "next";
import { Inter, Orbitron, Oswald } from "next/font/google";
import { ThemeProvider } from "@/components/theme/theme-provider";
import Header from "@/components/header";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TRPCReactProvider } from "@/utils/trpc/provider";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: "Tarillion",
  description: "The daily UNC trivia game where the rare answers win.",
};

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const oswald = Oswald({ subsets: ["latin"], variable: "--font-oswald" });
const orbitron = Orbitron({
  subsets: ["latin"],
  weight: ["500", "700", "900"],
  variable: "--font-orbitron",
});

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // `suppressHydrationWarning` is required by `next-themes`, which updates
    // the `class` attribute on <html> before React hydrates.
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${oswald.variable} ${orbitron.variable}`}
    >
      <body className="font-sans antialiased">
        <ThemeProvider
          attribute="class"
          forcedTheme="dark"
          disableTransitionOnChange
        >
          <TRPCReactProvider>
            {/* The header is then shown above all pages. */}
            <div className="flex h-screen flex-col">
              <Header />
              <ScrollArea className="flex flex-1 flex-col px-4">
                {children}
              </ScrollArea>
            </div>
          </TRPCReactProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
