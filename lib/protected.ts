import { redirect } from "next/navigation";
import { viewer } from "./http";

export async function accountPage(path: string) {
  const userId = await viewer();
  if (!userId) redirect(`/login?next=${encodeURIComponent(path)}`);
  return userId;
}
