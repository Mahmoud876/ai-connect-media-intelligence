import type { Metadata } from "next";
import Link from "next/link";
import { Recovery } from "@/components/recovery";

export const metadata: Metadata = { title: "Page not found · SignalLens" };

export default function NotFound() {
  return (
    <Recovery title="Page not found">
      <p>There is nothing at this address. Every source, comparison and report opens from the library.</p>
      <div><Link className="primary" href="/">Open the library</Link></div>
    </Recovery>
  );
}
