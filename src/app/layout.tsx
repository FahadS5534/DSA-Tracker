import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DSA Practice Tracker — Striver A2Z & Related LeetCode",
  description:
    "214 ordered DSA problems with spaced repetition, prerequisite guard, blind attempt timer, and live Supabase sync.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-zinc-950 text-zinc-100 antialiased">
        {children}
      </body>
    </html>
  );
}
