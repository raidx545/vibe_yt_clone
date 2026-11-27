import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { Empty } from "@/components/feedback";
import { Pagination } from "@/components/pagination";
import { VideoGrid } from "@/components/video-card";
import { SubscriptionButton } from "@/components/watch-actions";
import { db } from "@/lib/db";
import { number } from "@/lib/format";
import { viewer } from "@/lib/http";
import { pageNumber, type Query } from "@/lib/queries";
import { cardSelect, toCard } from "@/lib/videos";

export default async function Channel({ params, searchParams }: { params: Promise<{ handle: string }>; searchParams: Query }) {
  const [{ handle }, query, userId] = await Promise.all([params, searchParams, viewer()]);
  const page = pageNumber(query.page);
  const channel = await db.channel.findUnique({ where: { handle }, include: { _count: { select: { subscribers: true } } } });
  if (!channel) notFound();
  const owns = userId === channel.userId;
  const [rows, subscription] = await Promise.all([
    db.video.findMany({ where: { channelId: channel.id, visibility: "PUBLIC" }, select: cardSelect, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * 12, take: 13 }),
    userId && !owns ? db.subscription.findUnique({ where: { userId_channelId: { userId, channelId: channel.id } } }) : null,
  ]);
  return <div className="content-wrap page-pad channel-page">
    <div className="channel-banner" style={{ "--channel-color": channel.color } as React.CSSProperties} />
    <div className="channel-header">
      <Avatar name={channel.name} image={channel.avatar} color={channel.color} size={82} />
      <div><h1>{channel.name}</h1><p className="muted">@{channel.handle} <span aria-hidden="true">·</span> {number(channel._count.subscribers)} subscribers</p>{channel.description && <p>{channel.description}</p>}</div>
      {owns ? <Link className="button" href="/studio">Creator Studio</Link> : <SubscriptionButton channelId={channel.id} subscribed={Boolean(subscription)} count={channel._count.subscribers} signedIn={Boolean(userId)} refresh />}
    </div>
    <div className="section-heading"><h2>Videos</h2></div>
    {rows.length ? <VideoGrid videos={rows.slice(0, 12).map(toCard)} signedIn={Boolean(userId)} /> : <Empty title="No public videos yet" />}
    <Pagination base={`/channel/${handle}`} page={page} more={rows.length > 12} />
  </div>;
}
