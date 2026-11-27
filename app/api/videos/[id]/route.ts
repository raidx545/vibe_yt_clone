import { db } from "@/lib/db";
import { api, HttpError, requireViewer } from "@/lib/http";
import { removeMedia } from "@/lib/storage";
import { videoInput } from "@/lib/validation";

type Route = { params: Promise<{ id: string }> };
const details = videoInput.omit({ isShort: true });

export const PATCH = api(async (request, { params }: Route) => {
  const userId = await requireViewer();
  const { id } = await params;
  const data = details.parse(await request.json());
  await db.$transaction(async (tx) => {
    const previous = await tx.video.findFirst({ where: { id, channel: { userId } }, select: { visibility: true, channelId: true } });
    if (!previous) throw new HttpError(404, "Video unavailable.");
    const result = await tx.video.updateMany({ where: { id, channel: { userId }, visibility: previous.visibility }, data });
    if (!result.count) throw new HttpError(409, "The video changed. Refresh and try again.");
    if (data.visibility === "PUBLIC" && previous.visibility !== "PUBLIC") {
      await tx.$executeRaw`
        INSERT INTO "Notification" ("id", "recipientId", "actorId", "videoId", "channelId", "type", "createdAt")
        SELECT gen_random_uuid(), s."userId", ${userId}, ${id}, ${previous.channelId}, 'UPLOAD', now()
        FROM "Subscription" s WHERE s."channelId" = ${previous.channelId}
        AND NOT EXISTS (SELECT 1 FROM "Notification" n WHERE n."recipientId" = s."userId" AND n."videoId" = ${id} AND n."type" = 'UPLOAD')`;
    }
  });
  return Response.json({ updated: true });
});

export const DELETE = api(async (_, { params }: Route) => {
  const userId = await requireViewer();
  const { id } = await params;
  const video = await db.$transaction(async (tx) => {
    const record = await tx.video.findFirst({ where: { id, channel: { userId } }, select: { mediaKey: true, thumbnailKey: true } });
    const result = await tx.video.deleteMany({ where: { id, channel: { userId } } });
    if (!record || !result.count) throw new HttpError(404, "Video unavailable.");
    return record;
  });
  await removeMedia([video.mediaKey, video.thumbnailKey]);
  return Response.json({ deleted: true });
});
