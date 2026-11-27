import { db } from "@/lib/db";
import { api, requireViewer } from "@/lib/http";
import { playlistInput } from "@/lib/validation";

export const POST = api(async (request) => {
  const userId = await requireViewer();
  const data = playlistInput.parse(await request.json());
  const list = await db.playlist.create({ data: { ...data, userId } });
  return Response.json(list, { status: 201 });
});
