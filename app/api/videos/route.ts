import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { api, HttpError, requireViewer } from "@/lib/http";
import { videoInput } from "@/lib/validation";
import { prepareMedia, readUpload } from "@/lib/uploads";
import { removeMedia, storeMedia } from "@/lib/storage";
import { allowAttempt } from "@/lib/throttle";

export const POST = api(async (request) => {
  const userId = await requireViewer();
  const channel = await db.channel.findUnique({ where: { userId }, select: { id: true } });
  if (!channel) throw new HttpError(409, "Create a channel before uploading.");
  if (!await allowAttempt("upload", userId, 15)) throw new HttpError(429, "Upload limit reached. Try again later.");
  const form = await readUpload(request);
  const fields = videoInput.parse({
    title: form.get("title"), description: form.get("description"), category: form.get("category"),
    visibility: form.get("visibility"), isShort: form.get("isShort") === "true",
  });
  const media = await prepareMedia(form.get("video"), form.get("thumbnail"), fields.isShort);
  const base = randomUUID();
  const mediaKey = `${base}.${media.extension}`;
  const thumbnailKey = `${base}.webp`;
  try {
    const writes = await Promise.allSettled([
      storeMedia(mediaKey, media.videoBytes, media.mimeType),
      storeMedia(thumbnailKey, media.thumbnailBytes, "image/webp"),
    ]);
    const failed = writes.find((write) => write.status === "rejected");
    if (failed) throw failed.reason;

    const video = await db.$transaction(async (tx) => {
      const video = await tx.video.create({
        data: { ...fields, channelId: channel.id, mediaKey, thumbnailKey, duration: media.duration, mimeType: media.mimeType },
        select: { id: true },
      });
      if (fields.visibility === "PUBLIC") {
        await tx.$executeRaw`
          INSERT INTO "Notification" ("id", "recipientId", "actorId", "videoId", "channelId", "type", "createdAt")
          SELECT gen_random_uuid(), "userId", ${userId}, ${video.id}, ${channel.id}, 'UPLOAD', now()
          FROM "Subscription" WHERE "channelId" = ${channel.id}`;
      }
      return video;
    });
    return Response.json(video, { status: 201 });
  } catch (error) {
    await removeMedia([mediaKey, thumbnailKey]);
    throw error;
  }
});
