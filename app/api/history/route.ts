import { z } from "zod";
import { db } from "@/lib/db";
import { api, requireViewer } from "@/lib/http";
import { id } from "@/lib/validation";

export const DELETE = api(async (request) => {
  const userId = await requireViewer();
  const { videoId } = z.object({ videoId: id.optional() }).parse(await request.json());
  await db.watchHistory.deleteMany({ where: { userId, videoId } });
  return Response.json({ deleted: true });
});
