import Link from "next/link";
import { BarChart3, Check, Eye, Heart, MessageCircle, Plus, Users } from "lucide-react";
import { Empty } from "@/components/feedback";
import { Pagination } from "@/components/pagination";
import { StudioActions } from "@/components/studio-actions";
import { db } from "@/lib/db";
import { ago, number } from "@/lib/format";
import { accountPage } from "@/lib/protected";
import { first, pageNumber, type Query } from "@/lib/queries";

export const metadata = { title: "Creator Studio" };

export default async function Studio({ searchParams }: { searchParams: Query }) {
  const userId = await accountPage("/studio");
  const query = await searchParams;
  const page = pageNumber(query.page);
  const channel = await db.channel.findUnique({
    where: { userId },
    select: { id: true, name: true, handle: true, _count: { select: { subscribers: true } } },
  });
  if (!channel) return <div className="content-wrap page-pad"><h1>Creator Studio</h1><Empty title="Create your channel" description="Set up your channel to upload videos and see your analytics." href="/settings#channel" action="Create a channel" /></div>;
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - 6);
  const [videos, counts, likes, comments, activity] = await Promise.all([
    db.video.findMany({ where: { channelId: channel.id }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * 20, take: 21,
      select: { id: true, title: true, description: true, thumbnail: true, thumbnailKey: true, views: true, visibility: true, category: true, createdAt: true, isShort: true } }),
    db.video.aggregate({ where: { channelId: channel.id }, _sum: { views: true }, _count: true }),
    db.like.count({ where: { video: { channelId: channel.id }, value: "LIKE" } }),
    db.comment.count({ where: { video: { channelId: channel.id } } }),
    db.$queryRaw<{ day: Date; total: number }[]>`
      SELECT date_trunc('day', e."createdAt") AS day, count(*)::int AS total
      FROM "ViewEvent" e JOIN "Video" v ON v."id" = e."videoId"
      WHERE v."channelId" = ${channel.id} AND e."createdAt" >= ${start}
      GROUP BY 1 ORDER BY 1`,
  ]);
  const stats = [
    { label: "Total views", total: counts._sum.views ?? 0, icon: Eye },
    { label: "Subscribers", total: channel._count.subscribers, icon: Users },
    { label: "Likes", total: likes, icon: Heart },
    { label: "Comments", total: comments, icon: MessageCircle },
  ];
  const graph = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(start.getTime() + i * 86_400_000);
    return { label: day.toLocaleDateString("en", { weekday: "short", timeZone: "UTC" }), total: activity.find((item) => item.day.toISOString().slice(0, 10) === day.toISOString().slice(0, 10))?.total ?? 0 };
  });
  const maximum = Math.max(1, ...graph.map(({ total }) => total));

  return <div className="content-wrap page-pad studio-page">
    <div className="section-heading page-intro"><div><h1>Creator Studio</h1><p className="muted">{channel.name}</p></div><div className="dialog-actions">
      <Link href="/settings#channel" className="button">Customize channel</Link><Link href="/upload" className="button button-primary"><Plus size={18} /> Upload video</Link>
    </div></div>
    {first(query.uploaded) === "1" && <p className="form-success" role="status"><Check size={17} /> Video uploaded.</p>}
    <div className="studio-stats">{stats.map(({ label, total, icon: Icon }) => <div className="panel stat-panel" key={label}><span><Icon size={17} />{label}</span><strong>{number(total)}</strong></div>)}</div>
    <section className="panel chart-panel" aria-label="Views in the last 7 days">
      <div className="section-heading"><h2><BarChart3 size={21} /> Views over time</h2><span className="muted">Last 7 days · UTC</span></div>
      <div className="chart">{graph.map(({ label, total }) => <div className="chart-day" key={label}><div className="chart-track"><div className="chart-bar" style={{ height: `${Math.max(2, total / maximum * 100)}%` }} aria-label={`${label}, ${total} views`} role="img" title={`${total} views`}><span>{total}</span></div></div><span>{label}</span></div>)}</div>
    </section>
    <section className="studio-uploads"><div className="section-heading"><h2>Your videos</h2><span className="muted">{counts._count} uploads</span></div>
      {videos.length ? <div className="studio-table"><table><thead><tr><th>Video</th><th>Visibility</th><th>Published</th><th>Views</th><th>Actions</th></tr></thead><tbody>
        {videos.slice(0, 20).map((video) => <tr key={video.id}>
          <td><Link className="studio-video-link" href={`/watch/${video.id}`}>
            {(video.thumbnail || video.thumbnailKey) && <img alt="" src={video.thumbnailKey ? `/api/media/${video.id}/thumbnail` : video.thumbnail!} />}
            <span>{video.title}<small>{video.isShort ? "Short" : video.category}</small></span>
          </Link></td>
          <td><span className="visibility">{video.visibility.toLowerCase()}</span></td><td>{ago(video.createdAt)}</td><td>{number(video.views)}</td>
          <td><StudioActions id={video.id} video={{ title: video.title, description: video.description, category: video.category, visibility: video.visibility }} /></td>
        </tr>)}
      </tbody></table></div> : <Empty title="You haven’t uploaded a video yet" href="/upload" action="Upload a video" />}
      <Pagination base="/studio" page={page} more={videos.length > 20} />
    </section>
  </div>;
}
