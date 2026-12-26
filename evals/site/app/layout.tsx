import type { Metadata } from "next";
import "@tensorpass/aiconnect-react/styles.css";
import "./page.css";

export const metadata: Metadata = { title: "SignalLens evaluation", robots: { index: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
