"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, MessageCircle, Pause, Play, Volume2, VolumeX, X } from "lucide-react";
import { Avatar } from "./avatar";
import { trackProgress } from "./player";
import { Comments, ReactionButtons, ShareButton, SubscriptionButton, type CommentData, type ReactionState } from "./watch-actions";

export type ShortData = {
  id: string; title: string; src: string; poster: string | null; duration: number;
  channel: { id: string; name: string; handle: string; color: string; avatar: string | null; _count: { subscribers: number } };
  owns: boolean; subscribed: boolean; reaction: ReactionState; comments: CommentData[]; commentCount: number;
};

function Clip({ video, active, signedIn }: { video: ShortData; active: boolean; signedIn: boolean }) {
  const player = useRef<HTMLVideoElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const reported = useRef(false);
  const inFlight = useRef(false);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [commentOpen, setCommentOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const media = player.current;
    if (!media) return;
    function sync() {
      if (active && !document.hidden) void media!.play().catch(() => {});
      else media!.pause();
    }
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [active]);
  function toggle() {
    const media = player.current!;
    if (!media.paused) media.pause();
    else void media.play().catch(() => setFailed(true));
  }
  function showComments() {
    player.current?.pause();
    setCommentOpen(true);
    dialog.current?.showModal();
  }
  return <div className="short-slide">
    <div className="short-frame">
      <video ref={player} muted={muted} playsInline loop src={video.src} poster={video.poster ?? undefined} preload={active ? "auto" : "none"}
        onClick={toggle} onPlay={() => { setPlaying(true); setFailed(false); }} onPause={() => setPlaying(false)} onError={() => setFailed(true)}
        onTimeUpdate={(event) => {
          if (reported.current || inFlight.current || event.currentTarget.currentTime < Math.min(4, video.duration * 0.6)) return;
          inFlight.current = true;
          void trackProgress(video.id, event.currentTarget.currentTime, true).then((ok) => { reported.current = ok; inFlight.current = false; });
        }} aria-label={video.title} />
      <div className="short-top">
        <button className="short-icon" aria-label={playing ? "Pause short" : "Play short"} onClick={toggle}>{playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}</button>
        <button className="short-icon" aria-label={muted ? "Unmute short" : "Mute short"} onClick={() => setMuted(!muted)}>{muted ? <VolumeX size={20} /> : <Volume2 size={20} />}</button>
      </div>
      {failed && <div className="player-error" role="alert">This short couldn’t be played.<button onClick={() => { setFailed(false); player.current?.load(); toggle(); }}>Retry</button></div>}
      <div className="short-caption">
        <Link href={`/channel/${video.channel.handle}`} className="channel-identity"><Avatar name={video.channel.name} color={video.channel.color} image={video.channel.avatar} /> <span>@{video.channel.handle}</span></Link>
        <h2>{video.title}</h2>
      </div>
    </div>
    <div className="short-actions">
      <ReactionButtons videoId={video.id} signedIn={signedIn} initial={video.reaction} short />
      <button className="button short-action" onClick={showComments}><MessageCircle size={19} /> Comments</button>
      <ShareButton path={`/shorts?v=${video.id}`} short />
      {!video.owns && <SubscriptionButton channelId={video.channel.id} subscribed={video.subscribed} count={video.channel._count.subscribers} signedIn={signedIn} />}
    </div>
    <dialog ref={dialog} className="dialog short-dialog" aria-label="Short comments" onClose={() => { setCommentOpen(false); }}>
      <div className="dialog-heading"><strong>{video.title}</strong><button className="icon-button" aria-label="Close comments" onClick={() => dialog.current?.close()}><X size={20} /></button></div>
      {commentOpen && <Comments videoId={video.id} signedIn={signedIn} initial={video.comments} count={video.commentCount} />}
      <Link href={`/watch/${video.id}#comments`} className="text-button">Open video and comments</Link>
    </dialog>
  </div>;
}

export function ShortsFeed({ videos, signedIn }: { videos: ShortData[]; signedIn: boolean }) {
  const list = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const root = list.current;
    if (!root) return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting && entry.intersectionRatio >= 0.65) setActive(Number((entry.target as HTMLElement).dataset.index));
    }, { root, threshold: [0.65] });
    for (const slide of root.querySelectorAll("[data-index]")) observer.observe(slide);
    return () => observer.disconnect();
  }, [videos]);
  function go(index: number) {
    if (index < 0 || index >= videos.length) return;
    const root = list.current;
    const item = root?.querySelector<HTMLElement>(`[data-index="${index}"]`);
    if (root && item) root.scrollTo({ top: root.scrollTop + item.getBoundingClientRect().top - root.getBoundingClientRect().top, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }
  return <div className="shorts-wrap">
    <div className="shorts-feed" ref={list} tabIndex={0} aria-label="Shorts feed" onKeyDown={(event) => {
      if (event.target === event.currentTarget && ["ArrowUp", "ArrowDown"].includes(event.key)) { event.preventDefault(); go(active + (event.key === "ArrowUp" ? -1 : 1)); }
    }}>{videos.map((video, index) => <div className="short-slot" key={video.id} data-index={index}><Clip video={video} active={active === index} signedIn={signedIn} /></div>)}</div>
    {videos.length > 1 && <div className="short-nav"><button className="icon-button" disabled={active === 0} aria-label="Previous short" onClick={() => go(active - 1)}><ChevronUp size={22} /></button>
      <button className="icon-button" disabled={active === videos.length - 1} aria-label="Next short" onClick={() => go(active + 1)}><ChevronDown size={22} /></button></div>}
  </div>;
}
