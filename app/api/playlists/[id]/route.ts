import { db } from "@/lib/db";
import { api, requireViewer, HttpError } from "@/lib/http";
import { playlistInput } from "@/lib/validation";

type Route = { params: Promise<{ id: string }> };

export const PATCH = api(async (request, { params }: Route) => {
  const userId = await requireViewer();
  const { id } = await params;
  const data = playlistInput.parse(await request.json());
  const result = await db.playlist.updateMany({ where: { id, userId, systemKey: null }, data });
  if (!result.count) throw new HttpError(404, "Playlist unavailable.");
  return Response.json({ updated: true });
});

export const DELETE = api(async (_, { params }: Route) => {
  const userId = await requireViewer();
  const { id } = await params;
  const result = await db.playlist.deleteMany({ where: { id, userId, systemKey: null } });
  if (!result.count) throw new HttpError(404, "Playlist unavailable.");
  return Response.json({ deleted: true });
});
