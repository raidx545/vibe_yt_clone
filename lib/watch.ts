import { db } from "./db";
import { WATCH_LATER } from "./constants";
import type { CommentData, ReactionState } from "@/components/watch-actions";

const user = { select: { id: true, name: true, image: true } } as const;

export async function commentsFor(videoId: string, page = 1) {
  const rows = await db.comment.findMany({
    where: { videoId, parentId: null }, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 26, skip: (page - 1) * 25,
    include: { user, replies: { include: { user }, orderBy: { createdAt: "asc" }, take: 100 } },
  });
  const items: CommentData[] = rows.slice(0, 25).map((row) => ({
    ...row, createdAt: row.createdAt.toISOString(),
    replies: row.replies.map((reply) => ({ ...reply, createdAt: reply.createdAt.toISOString() })),
  }));
  return { items, more: rows.length > 25 };
}

export async function reactionFor(videoId: string, userId?: string): Promise<ReactionState> {
  const [counts, reaction] = await Promise.all([
    db.like.groupBy({ by: ["value"], where: { videoId }, _count: true }),
    userId ? db.like.findUnique({ where: { userId_videoId: { userId, videoId } }, select: { value: true } }) : null,
  ]);
  return { value: reaction?.value ?? null, likes: counts.find((item) => item.value === "LIKE")?._count ?? 0, dislikes: counts.find((item) => item.value === "DISLIKE")?._count ?? 0 };
}

export async function saveLists(videoId: string, userId?: string) {
  if (!userId) return [];
  const rows = await db.playlist.findMany({
    where: { userId }, orderBy: { updatedAt: "desc" }, take: 100,
    select: { id: true, title: true, systemKey: true, videos: { where: { videoId }, select: { videoId: true } } },
  });
  return [
    { id: WATCH_LATER, title: "Watch later", saved: Boolean(rows.find((item) => item.systemKey === WATCH_LATER)?.videos.length) },
    ...rows.filter((item) => !item.systemKey).map((item) => ({ id: item.id, title: item.title, saved: Boolean(item.videos.length) })),
  ];
}
