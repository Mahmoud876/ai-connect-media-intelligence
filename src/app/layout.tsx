import type { Metadata } from "next";
import { ThemeProvider } from "next-themes";
import "@fontsource-variable/inter";
import "@tensorpass/aiconnect-react/styles.css";
import "./globals.css";

export const metadata: Metadata = {
  icons: { icon: "/mark.svg" },
  title: "Source library · SignalLens",
  description: "Compare English and Arabic reporting, check every citation against the original passage and write a report with TensorPass AI Connect.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="data-aic-theme" defaultTheme="system" storageKey="signallens.theme">
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
