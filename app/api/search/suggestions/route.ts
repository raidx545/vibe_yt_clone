import { db } from "@/lib/db";
import { api } from "@/lib/http";

export const GET = api(async (request) => {
  const q = new URL(request.url).searchParams.get("q")?.trim().slice(0, 80);
  if (!q || q.length < 2) return Response.json([]);
  const [videos, channels] = await Promise.all([
    db.video.findMany({
      where: { visibility: "PUBLIC", title: { contains: q, mode: "insensitive" } },
      select: { title: true }, orderBy: { views: "desc" }, take: 6,
    }),
    db.channel.findMany({
      where: { name: { contains: q, mode: "insensitive" }, videos: { some: { visibility: "PUBLIC" } } },
      select: { name: true }, take: 4,
    }),
  ]);
  return Response.json([...new Set([...videos.map((v) => v.title), ...channels.map((c) => c.name)])].slice(0, 7));
});
