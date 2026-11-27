import { z } from "zod";
import { db } from "@/lib/db";
import { api, requireViewer } from "@/lib/http";
import { channelInput } from "@/lib/validation";

export const PATCH = api(async (request) => {
  const userId = await requireViewer();
  const { name } = z.object({ name: z.string().trim().min(2).max(60) }).parse(await request.json());
  await db.user.update({ where: { id: userId }, data: { name } });
  return Response.json({ name });
});

export const POST = api(async (request) => {
  const userId = await requireViewer();
  const data = channelInput.parse(await request.json());
  const channel = await db.channel.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  return Response.json({ handle: channel.handle });
});
