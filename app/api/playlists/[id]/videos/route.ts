import { z } from "zod";
import { db } from "@/lib/db";
import { api, requireViewer, HttpError } from "@/lib/http";
import { id as videoIdSchema } from "@/lib/validation";
import { accessibleVideos } from "@/lib/videos";
import { WATCH_LATER } from "@/lib/constants";

export const POST = api(async (request, { params }: { params: Promise<{ id: string }> }) => {
  const userId = await requireViewer();
  const { id } = await params;
  const { videoId, saved } = z.object({ videoId: videoIdSchema, saved: z.boolean() }).parse(await request.json());
  await db.$transaction(async (tx) => {
    const list = id === WATCH_LATER
      ? await tx.playlist.upsert({
          where: { userId_systemKey: { userId, systemKey: WATCH_LATER } },
          update: {},
          create: { title: "Watch Later", systemKey: WATCH_LATER, userId },
        })
      : await tx.playlist.findFirst({ where: { id, userId } });
    if (!list) throw new HttpError(404, "Playlist unavailable.");
    const key = { playlistId: list.id, videoId };
    if (saved) {
      const video = await tx.video.findFirst({ where: { id: videoId, ...accessibleVideos(userId) }, select: { id: true } });
      if (!video) throw new HttpError(404, "Video unavailable.");
      await tx.playlistVideo.createMany({ data: key, skipDuplicates: true });
    } else await tx.playlistVideo.deleteMany({ where: key });
    await tx.playlist.update({ where: { id: list.id }, data: { updatedAt: new Date() } });
  });
  return Response.json({ saved });
});
