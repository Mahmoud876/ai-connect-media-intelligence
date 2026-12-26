import type { Metadata } from "next";
import { ThemeProvider } from "next-themes";
import "@fontsource-variable/inter";
import "@tensorpass/aiconnect-react/styles.css";
import "./globals.css";

export const metadata: Metadata = {
  icons: { icon: "/mark.svg" },
  title: "SignalLens · Source library",
  description: "Read bilingual sample reporting and investigate it with TensorPass AI Connect.",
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
