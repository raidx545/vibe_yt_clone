import { Prisma } from "@prisma/client";
import { db } from "./db";
import { CATEGORIES } from "./constants";
import type { Sort } from "./validation";

export const cardSelect = {
  id: true, title: true, category: true, duration: true, views: true,
  thumbnail: true, thumbnailKey: true, createdAt: true,
  channel: { select: { id: true, name: true, handle: true, avatar: true, color: true } },
} satisfies Prisma.VideoSelect;

type CardRow = Prisma.VideoGetPayload<{ select: typeof cardSelect }>;
export type VideoCardData = Omit<CardRow, "thumbnailKey" | "createdAt"> & { createdAt: string };

export function toCard({ thumbnailKey, ...video }: CardRow): VideoCardData {
  return {
    ...video,
    thumbnail: thumbnailKey ? `/api/media/${video.id}/thumbnail` : video.thumbnail,
    createdAt: video.createdAt.toISOString(),
  };
}

export function accessibleVideos(userId?: string): Prisma.VideoWhereInput {
  return {
    OR: [
      { visibility: { in: ["PUBLIC", "UNLISTED"] } },
      ...(userId ? [{ channel: { userId } }] : []),
    ],
  };
}

export function validCategory(value?: string) {
  return CATEGORIES.find((category) => category.toLowerCase() === value?.toLowerCase());
}

const PAGE_SIZE = 9;

export async function feed({
  page = 1, category, q, sort = "latest", trending = false, subscriber, preferred = [],
}: { page?: number; category?: string; q?: string; sort?: Sort; trending?: boolean; subscriber?: string; preferred?: string[] }) {
  const normalized = validCategory(category);
  const where: Prisma.VideoWhereInput = { visibility: "PUBLIC", isShort: subscriber ? undefined : false, category: normalized };
  if (subscriber) where.channel = { subscribers: { some: { userId: subscriber } } };
  const offset = (page - 1) * PAGE_SIZE;
  let rows: CardRow[];
  if (q || preferred.length || trending) {
    const categoryClause = normalized ? Prisma.sql`AND v."category" = ${normalized}` : Prisma.empty;
    const shortsClause = q ? Prisma.empty : Prisma.sql`AND NOT v."isShort"`;
    const needle = q?.toLowerCase() ?? "";
    const titleMatch = Prisma.sql`strpos(lower(v."title"), ${needle}) > 0`;
    const channelMatch = Prisma.sql`(strpos(lower(c."name"), ${needle}) > 0 OR strpos(lower(c."handle"), ${needle}) > 0)`;
    const match = q ? Prisma.sql`AND (${titleMatch} OR ${channelMatch} OR strpos(lower(v."description"), ${needle}) > 0)` : Prisma.empty;
    const recent = trending ? Prisma.sql`
      LEFT JOIN (
        SELECT "videoId", count(*) AS total FROM "ViewEvent"
        WHERE "createdAt" >= now() - interval '7 days' GROUP BY "videoId"
      ) AS recent ON recent."videoId" = v."id"` : Prisma.empty;
    let order = Prisma.sql``;
    if (trending) order = Prisma.sql`COALESCE(recent.total, 0) DESC, v."views" DESC,`;
    else if (q && sort === "relevance") order = Prisma.sql`(CASE WHEN ${titleMatch} THEN 4 ELSE 0 END + CASE WHEN ${channelMatch} THEN 2 ELSE 0 END) DESC,`;
    else if (sort === "views") order = Prisma.sql`v."views" DESC,`;
    else if (preferred.length) order = Prisma.sql`CASE WHEN v."category" IN (${Prisma.join(preferred)}) THEN 1 ELSE 0 END DESC,`;
    const hits = await db.$queryRaw<{ id: string }[]>`
      SELECT v."id" FROM "Video" v JOIN "Channel" c ON c."id" = v."channelId" ${recent}
      WHERE v."visibility" = 'PUBLIC' ${shortsClause} ${categoryClause} ${match}
      ORDER BY ${order} v."createdAt" DESC, v."id" DESC
      LIMIT ${PAGE_SIZE + 1} OFFSET ${offset}`;
    const matches = await db.video.findMany({ where: { id: { in: hits.map(({ id }) => id) }, visibility: "PUBLIC" }, select: cardSelect });
    const byId = new Map(matches.map((video) => [video.id, video]));
    rows = hits.flatMap(({ id }) => byId.get(id) ?? []);
    return { videos: rows.slice(0, PAGE_SIZE).map(toCard), more: hits.length > PAGE_SIZE };
  }
  rows = await db.video.findMany({
    where, select: cardSelect, skip: offset, take: PAGE_SIZE + 1,
    orderBy: sort === "views" ? [{ views: "desc" }, { id: "desc" }] : [{ createdAt: "desc" }, { id: "desc" }],
  });
  return { videos: rows.slice(0, PAGE_SIZE).map(toCard), more: rows.length > PAGE_SIZE };
}

export async function preferredCategories(userId?: string) {
  if (!userId) return [];
  const history = await db.watchHistory.findMany({
    where: { userId },
    orderBy: { watchedAt: "desc" }, take: 20,
    select: { video: { select: { category: true } } },
  });
  return [...new Set(history.map(({ video }) => video.category))].slice(0, 4);
}

export async function recommendations(video: { id: string; category: string; isShort: boolean }, userId?: string) {
  const where = { id: { not: video.id }, visibility: "PUBLIC" as const, isShort: video.isShort };
  const preferred = await preferredCategories(userId);
  const categories = [...new Set([video.category, ...preferred])];
  const related = await db.video.findMany({
    where: { ...where, category: { in: categories } }, select: cardSelect,
    orderBy: [{ views: "desc" }, { id: "desc" }], take: 8,
  });
  if (related.length === 8) return related.map(toCard);
  const more = await db.video.findMany({
    where: { ...where, category: { notIn: categories } }, select: cardSelect,
    orderBy: [{ views: "desc" }, { id: "desc" }], take: 8 - related.length,
  });
  return [...related, ...more].map(toCard);
}

export function decodeQualities(value: Prisma.JsonValue) {
  if (!value || Array.isArray(value) || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([label, path]) =>
    /^\d{3,4}p$/.test(label) && typeof path === "string" && path.startsWith("/media/")
      ? [{ label, src: path }] : [],
  );
}
