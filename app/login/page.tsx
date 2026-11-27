import { redirect } from "next/navigation";
import { googleEnabled } from "@/auth";
import { AuthForm } from "@/components/auth-form";
import { internalPath } from "@/lib/format";
import { viewer } from "@/lib/http";
import { first, type Query } from "@/lib/queries";

export const metadata = { title: "Sign in" };

export default async function Login({ searchParams }: { searchParams: Query }) {
  const query = await searchParams;
  const next = internalPath(first(query.next));
  if (await viewer()) redirect(next.startsWith("/login") ? "/" : next);
  return <div className="content-wrap auth-page page-pad"><AuthForm next={next} google={googleEnabled} oauthError={Boolean(first(query.error))} /></div>;
}
