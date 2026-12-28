import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk } from "next/font/google";
import { Sidebar, TabBar } from "@/components/nav";
import { SearchBox } from "@/components/search-box";
import { ToastProvider } from "@/components/toast";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/config";
import "./globals.css";

const font = Hanken_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--font-hanken" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  // This is one person's library, so it stays out of search engines.
  robots: { index: false },
};

export const viewport: Viewport = { themeColor: "#0f1215", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={font.variable}>
      <body>
        <ToastProvider>
          <a href="#main" className="button fixed top-2 left-2 z-50 -translate-y-20 focus:translate-y-0">
            Skip to content
          </a>
          <div className="md:grid md:grid-cols-[13.5rem_minmax(0,1fr)]">
            <Sidebar />
            <div className="flex min-h-dvh flex-col pb-20 md:pb-0">
              <header className="sticky top-0 z-30 bg-bg/90 px-4 py-3 backdrop-blur-md md:px-10">
                <div className="max-w-xl">
                  <SearchBox />
                </div>
              </header>
              <main id="main" className="flex-1">
                {children}
              </main>
              <footer className="px-4 py-6 text-sm text-muted md:px-10">
                This product uses the{" "}
                <a className="link" href="https://www.themoviedb.org">
                  TMDB
                </a>{" "}
                API but is not endorsed or certified by TMDB.
              </footer>
            </div>
          </div>
          <TabBar />
        </ToastProvider>
      </body>
    </html>
  );
}
