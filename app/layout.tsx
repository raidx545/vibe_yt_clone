import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { Shell } from "@/components/shell";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "StreamTube", template: "%s | StreamTube" },
  description: "Discover new videos, follow creators, and share something of your own.",
};

const appearance = `try { document.documentElement.dataset.theme = localStorage.getItem("streamtube-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); } catch {}`;

export default async function Layout({ children }: { children: ReactNode }) {
  const session = await auth();
  const userId = session?.user?.id;
  const [user, unread] = userId ? await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true, image: true } }),
    db.notification.count({ where: { recipientId: userId, readAt: null } }),
  ]) : [null, 0] as const;
  return <html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: appearance }} /></head><body>
    <Suspense fallback={<main className="boot" aria-label="Loading StreamTube" />}><Shell user={user} unread={unread}>{children}</Shell></Suspense>
  </body></html>;
}
