"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Check, Clock3, EllipsisVertical, Film, Link2, X } from "lucide-react";
import { ago, duration, number } from "@/lib/format";
import { copyLink, send } from "@/lib/client";
import type { VideoCardData } from "@/lib/videos";
import { Avatar } from "./avatar";

export function VideoCard({ video, signedIn = false, priority = false, horizontal = false }: { video: VideoCardData; signedIn?: boolean; priority?: boolean; horizontal?: boolean }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [copy, setCopy] = useState("");
  const [busy, setBusy] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const watch = `/watch/${video.id}`;
  async function save() {
    if (!signedIn) { router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search || pathname)}`); return; }
    setBusy(true);
    try { await send("/api/playlists/watch-later/videos", "POST", { videoId: video.id, saved: true }); setMessage("Saved to Watch later"); }
    catch (error) { setMessage((error as Error).message); }
    finally { setBusy(false); setOpen(false); }
  }
  async function share() {
    setOpen(false);
    try { await copyLink(watch); setMessage("Link copied"); }
    catch (error) { setCopy((error as Error).message); }
  }
  return <article className={`video-card ${horizontal ? "video-horizontal" : ""}`}>
    <Link href={watch} className="video-thumb" tabIndex={-1} aria-hidden="true">
      {video.thumbnail ? <img src={video.thumbnail} alt="" loading={priority ? "eager" : "lazy"} width={640} height={360} /> : <Film size={35} />}
      <span className="duration">{duration(video.duration)}</span>
    </Link>
    <div className="video-meta">
      {!horizontal && <Link className="avatar-link" href={`/channel/${video.channel.handle}`} aria-label={video.channel.name}><Avatar name={video.channel.name} color={video.channel.color} image={video.channel.avatar} /></Link>}
      <div className="video-text"><Link href={watch} className="video-title">{video.title}</Link>
        <Link href={`/channel/${video.channel.handle}`} className="video-channel">{video.channel.name}</Link>
        <div className="video-stats">{number(video.views)} views <span aria-hidden="true">·</span> {ago(video.createdAt)}</div>
      </div>
      {!horizontal && <div className="card-more popup-anchor">
        <button className="icon-button" aria-label={`Options for ${video.title}`} aria-expanded={open} onClick={() => { setMessage(""); setOpen(!open); }}><EllipsisVertical size={19} /></button>
        {open && <div className="popup account-menu card-options" onBlur={(event) => { if (event.relatedTarget && !event.currentTarget.parentElement?.contains(event.relatedTarget)) setOpen(false); }}>
          <button disabled={busy} onClick={save}><Clock3 size={17} /> Save to Watch later</button>
          <button onClick={share}><Link2 size={17} /> Copy link</button>
        </div>}
      </div>}
    </div>
    {message && <div className="card-feedback" role="status"><Check size={15} />{message}<button className="icon-button" aria-label="Dismiss" onClick={() => setMessage("")}><X size={14} /></button></div>}
    {copy && <div className="card-feedback"><input aria-label="Video link" readOnly value={copy} onFocus={(event) => event.currentTarget.select()} /><button className="icon-button" aria-label="Dismiss" onClick={() => setCopy("")}><X size={14} /></button></div>}
  </article>;
}

export function VideoGrid({ videos, signedIn }: { videos: VideoCardData[]; signedIn?: boolean }) {
  return <div className="video-grid">{videos.map((video, index) => <VideoCard key={video.id} video={video} signedIn={signedIn} priority={index < 3} />)}</div>;
}
