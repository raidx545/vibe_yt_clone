import { z } from "zod";
import { db } from "@/lib/db";
import { api, requireViewer } from "@/lib/http";
import { id as notificationId } from "@/lib/validation";

export const GET = api(async () => {
  const recipientId = await requireViewer();
  const entries = await db.notification.findMany({
    where: { recipientId }, orderBy: { createdAt: "desc" }, take: 30,
    select: { id: true, videoId: true, type: true, readAt: true, createdAt: true, actor: { select: { name: true } }, channel: { select: { handle: true, name: true } }, video: { select: { title: true, visibility: true, channel: { select: { userId: true } } } } },
  });
  return Response.json(entries.flatMap(({ video, ...entry }) => video?.visibility === "PRIVATE" && video.channel.userId !== recipientId ? [] : [{ ...entry, video: video ? { title: video.title } : null }]));
});

export const PATCH = api(async (request) => {
  const recipientId = await requireViewer();
  const { id } = z.object({ id: notificationId.optional() }).parse(await request.json());
  await db.notification.updateMany({ where: { id, recipientId, readAt: null }, data: { readAt: new Date() } });
  return Response.json({ updated: true });
});
