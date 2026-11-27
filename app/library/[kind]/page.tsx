import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock3, ListVideo } from "lucide-react";
import { Empty } from "@/components/feedback";
import { LibraryRemove, PlaylistEditor } from "@/components/library-actions";
import { LibraryItem } from "@/components/library-item";
import { Pagination } from "@/components/pagination";
import { VideoGrid } from "@/components/video-card";
import { WATCH_LATER } from "@/lib/constants";
import { db } from "@/lib/db";
import { accountPage } from "@/lib/protected";
import { pageNumber, type Query } from "@/lib/queries";
import { accessibleVideos, cardSelect, toCard } from "@/lib/videos";

const names = { history: "Watch history", playlists: "Playlists", liked: "Liked videos", "watch-later": "Watch later" } as const;
type Kind = keyof typeof names;
const size = 12;

export default async function Library({ params, searchParams }: { params: Promise<{ kind: string }>; searchParams: Query }) {
  const [{ kind: raw }, query] = await Promise.all([params, searchParams]);
  if (!Object.hasOwn(names, raw)) notFound();
  const kind = raw as Kind;
  const base = `/library/${kind}`;
  const userId = await accountPage(base);
  const page = pageNumber(query.page);
  const range = { take: size + 1, skip: (page - 1) * size };
  const visible = accessibleVideos(userId);

  if (kind === "playlists") {
    const rows = await db.playlist.findMany({
      where: { userId, systemKey: null }, ...range, orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      include: { _count: { select: { videos: { where: { video: visible } } } } },
    });
    return <div className="content-wrap page-pad">
      <div className="section-heading page-intro"><h1>Playlists</h1><PlaylistEditor /></div>
      <Link className="playlist-tile watch-later-tile" href="/library/watch-later"><Clock3 size={24} /><div><strong>Watch later</strong><small>Videos you’ve saved for later</small></div></Link>
      {rows.length ? <div className="playlist-grid">{rows.slice(0, size).map((list) =>
        <Link className="playlist-tile" key={list.id} href={`/playlist/${list.id}`}><ListVideo size={24} /><div><strong>{list.title}</strong><small>{list._count.videos} videos</small></div></Link>)}</div>
        : <Empty title="No custom playlists yet" description="Create a playlist or save a video to Watch later." />}
      <Pagination base={base} page={page} more={rows.length > size} />
    </div>;
  }

  if (kind === "history") {
    const rows = await db.watchHistory.findMany({ where: { userId, video: visible }, ...range,
      orderBy: [{ watchedAt: "desc" }, { videoId: "desc" }], select: { progress: true, video: { select: cardSelect } } });
    return <div className="content-wrap page-pad"><div className="section-heading page-intro"><h1>Watch history</h1>{rows.length > 0 && <LibraryRemove />}</div>
      {rows.length ? <div className="video-grid">{rows.slice(0, size).map(({ video, progress }) => <LibraryItem key={video.id} video={toCard(video)} progress={progress} />)}</div>
        : <Empty title="Your watch history is empty" description="Videos you watch while signed in appear here." href="/" action="Find a video" />}
      <Pagination base={base} page={page} more={rows.length > size} /></div>;
  }

  if (kind === "watch-later") {
    const rows = await db.playlistVideo.findMany({ where: { playlist: { userId, systemKey: WATCH_LATER }, video: visible }, ...range,
      orderBy: [{ addedAt: "desc" }, { videoId: "desc" }], select: { video: { select: cardSelect } } });
    return <div className="content-wrap page-pad"><div className="page-intro"><h1>Watch later</h1></div>
      {rows.length ? <div className="video-grid">{rows.slice(0, size).map(({ video }) => <LibraryItem key={video.id} video={toCard(video)} playlistId={WATCH_LATER} />)}</div>
        : <Empty title="Watch later is empty" description="Save a video to watch it when you have time." href="/" action="Browse videos" />}
      <Pagination base={base} page={page} more={rows.length > size} /></div>;
  }

  const rows = await db.like.findMany({ where: { userId, value: "LIKE", video: visible }, ...range,
    orderBy: [{ updatedAt: "desc" }, { videoId: "desc" }], select: { video: { select: cardSelect } } });
  return <div className="content-wrap page-pad"><div className="page-intro"><h1>Liked videos</h1></div>
    {rows.length ? <VideoGrid signedIn videos={rows.slice(0, size).map(({ video }) => toCard(video))} />
      : <Empty title="No liked videos yet" description="Give a video a like to keep it here." href="/" action="Explore videos" />}
    <Pagination base={base} page={page} more={rows.length > size} /></div>;
}
