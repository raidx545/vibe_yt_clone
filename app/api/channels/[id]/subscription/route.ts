import { z } from "zod";
import { db } from "@/lib/db";
import { api, HttpError, requireViewer } from "@/lib/http";

export const POST = api(async (request, { params }: { params: Promise<{ id: string }> }) => {
  const userId = await requireViewer();
  const { id: channelId } = await params;
  const { subscribed } = z.object({ subscribed: z.boolean() }).parse(await request.json());
  const channel = await db.channel.findUnique({ where: { id: channelId }, select: { userId: true } });
  if (!channel) throw new HttpError(404, "Channel unavailable.");
  if (channel.userId === userId) throw new HttpError(400, "This is your channel.");
  const count = await db.$transaction(async (tx) => {
    const key = { userId, channelId };
    if (subscribed) {
      const created = await tx.subscription.createMany({ data: key, skipDuplicates: true });
      if (created.count) await tx.notification.create({ data: { recipientId: channel.userId, actorId: userId, channelId, type: "SUBSCRIPTION" } });
    } else await tx.subscription.deleteMany({ where: key });
    return tx.subscription.count({ where: { channelId } });
  });
  return Response.json({ subscribed, count });
});
