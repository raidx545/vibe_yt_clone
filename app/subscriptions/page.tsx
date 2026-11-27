import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { Empty } from "@/components/feedback";
import { Pagination } from "@/components/pagination";
import { VideoGrid } from "@/components/video-card";
import { SubscriptionButton } from "@/components/watch-actions";
import { db } from "@/lib/db";
import { accountPage } from "@/lib/protected";
import { pageNumber, type Query } from "@/lib/queries";
import { feed } from "@/lib/videos";

export const metadata = { title: "Subscriptions" };

export default async function Subscriptions({ searchParams }: { searchParams: Query }) {
  const userId = await accountPage("/subscriptions");
  const query = await searchParams;
  const page = pageNumber(query.page);
  const [result, channels] = await Promise.all([
    feed({ page, subscriber: userId }),
    db.subscription.findMany({
      where: { userId }, take: 51, skip: (page - 1) * 50, orderBy: [{ createdAt: "desc" }, { channelId: "desc" }],
      select: { channel: { select: { id: true, name: true, handle: true, color: true, avatar: true, _count: { select: { subscribers: true } } } } },
    }),
  ]);
  return <div className="content-wrap page-pad">
    <h1>Subscriptions</h1>
    <div className="subscribed-channels">{channels.slice(0, 50).map(({ channel }) => <div className="subscribed-channel" key={channel.id}>
      <Link href={`/channel/${channel.handle}`}><Avatar name={channel.name} color={channel.color} image={channel.avatar} size={42} /><span>{channel.name}<small>@{channel.handle}</small></span></Link>
      <SubscriptionButton channelId={channel.id} subscribed count={channel._count.subscribers} signedIn refresh />
    </div>)}</div>
    <div className="section-heading"><h2>Latest videos</h2></div>
    {result.videos.length ? <VideoGrid videos={result.videos} signedIn /> : <Empty title="Your subscription feed is empty" description="Follow a channel to find its latest uploads here." href="/" action="Find videos" />}
    <Pagination base="/subscriptions" page={page} more={result.more || channels.length > 50} />
  </div>;
}
