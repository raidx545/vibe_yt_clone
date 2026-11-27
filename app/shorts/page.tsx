import { Empty } from "@/components/feedback";
import { Pagination } from "@/components/pagination";
import { ShortsFeed } from "@/components/shorts-feed";
import { db } from "@/lib/db";
import { viewer } from "@/lib/http";
import { first, pageNumber, type Query } from "@/lib/queries";
import { commentsFor, reactionFor } from "@/lib/watch";

export const metadata = { title: "Shorts" };
const include = {
  channel: { select: { id: true, userId: true, name: true, handle: true, color: true, avatar: true, _count: { select: { subscribers: true } } } },
  _count: { select: { comments: true } },
} as const;

export default async function Shorts({ searchParams }: { searchParams: Query }) {
  const [query, userId] = await Promise.all([searchParams, viewer()]);
  const preferred = first(query.v)?.slice(0, 100);
  const page = pageNumber(query.page);
  const where = { visibility: "PUBLIC" as const, isShort: true };
  const [rows, selected, subscriptions] = await Promise.all([
    db.video.findMany({ where: { ...where, id: preferred ? { not: preferred } : undefined }, include, take: 11, skip: (page - 1) * 10, orderBy: [{ createdAt: "desc" }, { id: "desc" }] }),
    preferred && page === 1 ? db.video.findFirst({ where: { ...where, id: preferred }, include }) : null,
    userId ? db.subscription.findMany({ where: { userId }, select: { channelId: true } }) : [],
  ]);
  const subscribed = new Set(subscriptions.map(({ channelId }) => channelId));
  const videos = await Promise.all([...(selected ? [selected] : []), ...rows.slice(0, 10)].map(async (video) => {
    const [reaction, comments] = await Promise.all([reactionFor(video.id, userId), commentsFor(video.id)]);
    const { userId: owner, ...channel } = video.channel;
    return {
      id: video.id, title: video.title, duration: video.duration, channel,
      src: video.mediaKey ? `/api/media/${video.id}/video` : video.sampleSource ?? "",
      poster: video.thumbnailKey ? `/api/media/${video.id}/thumbnail` : video.thumbnail,
      owns: userId === owner, subscribed: subscribed.has(video.channelId),
      reaction, comments: comments.items, commentCount: video._count.comments,
    };
  }));
  return <div className="content-wrap shorts-page">
    <h1 className="sr-only">Shorts</h1>
    {videos.length ? <ShortsFeed key={`${page}-${preferred ?? ""}`} videos={videos} signedIn={Boolean(userId)} /> : <Empty title="No shorts yet" href="/" action="Browse videos" />}
    <Pagination base="/shorts" params={preferred ? { v: preferred } : undefined} page={page} more={rows.length > 10} />
  </div>;
}
