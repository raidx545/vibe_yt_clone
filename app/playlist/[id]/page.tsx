import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Empty } from "@/components/feedback";
import { PlaylistEditor } from "@/components/library-actions";
import { LibraryItem } from "@/components/library-item";
import { Pagination } from "@/components/pagination";
import { db } from "@/lib/db";
import { accountPage } from "@/lib/protected";
import { pageNumber, type Query } from "@/lib/queries";
import { accessibleVideos, cardSelect, toCard } from "@/lib/videos";

export default async function PlaylistPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Query }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const base = `/playlist/${id}`;
  const userId = await accountPage(base);
  const page = pageNumber(query.page);
  const list = await db.playlist.findFirst({ where: { id, userId, systemKey: null }, select: { id: true, title: true, description: true } });
  if (!list) notFound();
  const rows = await db.playlistVideo.findMany({
    where: { playlistId: id, video: accessibleVideos(userId) }, take: 13, skip: (page - 1) * 12,
    orderBy: [{ addedAt: "desc" }, { videoId: "desc" }], select: { video: { select: cardSelect } },
  });
  return <div className="content-wrap page-pad">
    <Link className="text-button back-link" href="/library/playlists"><ChevronLeft size={16} /> Playlists</Link>
    <div className="section-heading page-intro"><div><h1>{list.title}</h1>{list.description && <p className="muted">{list.description}</p>}</div><PlaylistEditor key={list.title + list.description} item={list} /></div>
    {rows.length ? <div className="video-grid">{rows.slice(0, 12).map(({ video }) => <LibraryItem key={video.id} video={toCard(video)} playlistId={id} />)}</div>
      : <Empty title="No videos in this playlist" description="Use Save on a video to add it here." href="/" action="Browse videos" />}
    <Pagination base={base} page={page} more={rows.length > 12} />
  </div>;
}
