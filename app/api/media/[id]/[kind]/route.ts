import { db } from "@/lib/db";
import { api, HttpError, viewer } from "@/lib/http";
import { accessibleVideos } from "@/lib/videos";
import { serveMedia } from "@/lib/storage";

export const GET = api(async (request, { params }: { params: Promise<{ id: string; kind: string }> }) => {
  const { id, kind } = await params;
  if (kind !== "video" && kind !== "thumbnail") throw new HttpError(404, "Media unavailable.");
  const video = await db.video.findFirst({
    where: { id, ...accessibleVideos(await viewer()) },
    select: { visibility: true, mediaKey: true, thumbnailKey: true, mimeType: true },
  });
  const key = kind === "video" ? video?.mediaKey : video?.thumbnailKey;
  if (!video || !key) throw new HttpError(404, "Media unavailable.");
  try {
    return await serveMedia(request, key, kind === "video" ? video.mimeType : "image/webp", video.visibility);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || (error as Error).name === "NotFound") throw new HttpError(404, "Media unavailable.");
    throw error;
  }
});

export const HEAD = GET;
