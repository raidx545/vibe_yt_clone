import { redirect } from "next/navigation";
import { UploadForm } from "@/components/video-form";
import { db } from "@/lib/db";
import { accountPage } from "@/lib/protected";

export const metadata = { title: "Upload" };

export default async function UploadPage() {
  const userId = await accountPage("/upload");
  const channel = await db.channel.findUnique({ where: { userId }, select: { name: true } });
  if (!channel) redirect("/settings?next=upload#channel");
  return <div className="content-wrap page-pad">
    <div className="page-intro"><h1>Upload a video</h1><p className="muted">Publishing to {channel.name}</p></div>
    <UploadForm />
  </div>;
}
