import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { Pagination } from "@/components/pagination";
import { Comments, ReactionButtons, SaveButton, ShareButton, SubscriptionButton } from "@/components/watch-actions";
import { VideoCard } from "@/components/video-card";
import { WatchPlayback } from "@/components/watch-playback";
import { db } from "@/lib/db";
import { ago, number } from "@/lib/format";
import { viewer } from "@/lib/http";
import { first, pageNumber, type Query } from "@/lib/queries";
import { accessibleVideos, decodeQualities, recommendations } from "@/lib/videos";
import { commentsFor, reactionFor, saveLists } from "@/lib/watch";

type Props = { params: Promise<{ id: string }>; searchParams: Query };

export default async function Watch({ params, searchParams }: Props) {
  const [{ id }, query, userId] = await Promise.all([params, searchParams, viewer()]);
  const video = await db.video.findFirst({
    where: { id, ...accessibleVideos(userId) },
    include: { channel: { include: { _count: { select: { subscribers: true } } } }, _count: { select: { comments: true } } },
  });
  if (!video) notFound();
  const commentPage = pageNumber(query.page);
  const [related, comments, reaction, lists, subscription, history] = await Promise.all([
    recommendations(video, userId), commentsFor(id, commentPage), reactionFor(id, userId), saveLists(id, userId),
    userId ? db.subscription.findUnique({ where: { userId_channelId: { userId, channelId: video.channelId } } }) : null,
    userId ? db.watchHistory.findUnique({ where: { userId_videoId: { userId, videoId: id } } }) : null,
  ]);
  const watch = `/watch/${id}`;
  const thumbnail = video.thumbnailKey ? `/api/media/${id}/thumbnail` : video.thumbnail;
  return <div className="watch-layout content-wrap page-pad">
    <article className="watch-main" key={id}>
      <WatchPlayback videoId={id} src={video.mediaKey ? `/api/media/${id}/video` : video.sampleSource ?? ""} poster={thumbnail}
        qualities={decodeQualities(video.qualities)} initialTime={history?.progress ?? 0} seconds={video.duration}
        autoStart={first(query.autoplay) === "1"} next={related[0]?.id} />
      <h1>{video.title}</h1>
      <div className="watch-actions">
        <div className="channel-line">
          <Link href={`/channel/${video.channel.handle}`} className="channel-identity"><Avatar size={43} name={video.channel.name} color={video.channel.color} image={video.channel.avatar} /><span>{video.channel.name}</span></Link>
          {userId === video.channel.userId ? <Link href="/studio" className="button">Studio</Link> : <SubscriptionButton channelId={video.channelId} subscribed={Boolean(subscription)} count={video.channel._count.subscribers} signedIn={Boolean(userId)} detachedCount />}
        </div>
        <div className="watch-social">
          <ReactionButtons videoId={id} signedIn={Boolean(userId)} initial={reaction} />
          <ShareButton path={watch} />
          <SaveButton videoId={id} signedIn={Boolean(userId)} initial={lists} />
        </div>
      </div>
      <div className="description"><strong>{number(video.views)} views <span aria-hidden="true">·</span> {ago(video.createdAt)}</strong>{video.description && <p>{video.description}</p>}</div>
      <Comments key={commentPage} videoId={id} signedIn={Boolean(userId)} initial={comments.items} count={video._count.comments} />
      <Pagination base={watch} page={commentPage} more={comments.more} />
    </article>
    <aside className="related" aria-labelledby="related-heading">
      <h2 id="related-heading">Up next</h2>
      {related.map((item) => <VideoCard key={item.id} video={item} horizontal signedIn={Boolean(userId)} />)}
      {!related.length && <p className="muted">More videos will appear here.</p>}
    </aside>
  </div>;
}
