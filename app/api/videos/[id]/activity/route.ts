import { createHmac, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { api, HttpError, viewer } from "@/lib/http";
import { commentInput } from "@/lib/validation";
import { accessibleVideos } from "@/lib/videos";

const activity = z.discriminatedUnion("type", [
  z.object({ type: z.literal("reaction"), value: z.enum(["LIKE", "DISLIKE"]).nullable() }),
  commentInput.extend({ type: z.literal("comment") }),
  z.object({ type: z.literal("progress"), progress: z.number().int().min(0).max(86_400), count: z.boolean() }),
]);

type Route = { params: Promise<{ id: string }> };
const author = { select: { id: true, name: true, image: true } } as const;

export const POST = api(async (request, { params }: Route) => {
  const { id } = await params;
  const data = activity.parse(await request.json());
  const userId = await viewer();
  if (!userId && data.type !== "progress") throw new HttpError(401, "Sign in to continue.");
  const video = await db.video.findFirst({
    where: { id, ...accessibleVideos(userId) },
    select: { id: true, duration: true, visibility: true, channel: { select: { userId: true } } },
  });
  if (!video) throw new HttpError(404, "Video unavailable.");

  if (data.type === "reaction" && userId) {
    const key = { userId, videoId: id };
    const counts = await db.$transaction(async (tx) => {
      if (data.value) {
        await tx.like.upsert({ where: { userId_videoId: key }, create: { ...key, value: data.value }, update: { value: data.value } });
      } else await tx.like.deleteMany({ where: key });
      return tx.like.groupBy({ by: ["value"], where: { videoId: id }, _count: { _all: true } });
    });
    return Response.json({ value: data.value, likes: counts.find(({ value }) => value === "LIKE")?._count._all ?? 0, dislikes: counts.find(({ value }) => value === "DISLIKE")?._count._all ?? 0 });
  }

  if (data.type === "comment" && userId) {
    const result = await db.$transaction(async (tx) => {
      const parent = data.parentId
        ? await tx.comment.findFirst({ where: { id: data.parentId, videoId: id, parentId: null } })
        : null;
      if (data.parentId && !parent) throw new HttpError(400, "That comment is unavailable.");
      const comment = await tx.comment.create({
        data: { body: data.body, userId, videoId: id, parentId: parent?.id }, include: { user: author },
      });
      const recipientId = parent?.userId ?? video.channel.userId;
      if (recipientId !== userId) {
        await tx.notification.create({ data: { recipientId, actorId: userId, videoId: id, type: parent ? "REPLY" : "COMMENT" } });
      }
      return comment;
    });
    return Response.json(result, { status: 201 });
  }

  if (data.type !== "progress") throw new HttpError(401, "Sign in to continue.");
  const jar = await cookies();
  const anonymous = jar.get("streamtube-viewer")?.value;
  const visitor = anonymous && /^[a-f0-9-]{36}$/.test(anonymous) ? anonymous : randomUUID();
  if (!userId && visitor !== anonymous && data.count) {
    jar.set("streamtube-viewer", visitor, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 31_536_000, secure: new URL(request.url).protocol === "https:" });
  }
  const key = createHmac("sha256", process.env.AUTH_SECRET ?? "").update(userId ?? visitor).digest("hex");
  await db.$transaction(async (tx) => {
    if (userId) {
      const progress = Math.min(video.duration, data.progress);
      await tx.watchHistory.upsert({
        where: { userId_videoId: { userId, videoId: id } },
        create: { userId, videoId: id, progress },
        update: { progress, watchedAt: new Date() },
      });
    }
    if (data.count) {
      const hour = new Date(Math.floor(Date.now() / 3_600_000) * 3_600_000);
      const added = await tx.viewEvent.createMany({ data: { videoId: id, viewer: key, hour }, skipDuplicates: true });
      if (added.count) await tx.video.update({ where: { id }, data: { views: { increment: 1 } } });
    }
  });
  return Response.json({ tracked: true });
});
