"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Maximize, Minimize, Pause, Play, Settings2, Volume2, VolumeX } from "lucide-react";
import { duration } from "@/lib/format";

type Quality = { label: string; src: string };
type Props = {
  videoId: string; src: string; poster?: string | null; qualities: Quality[];
  initialTime: number; seconds: number; autoStart: boolean; onEnded: () => void;
};

export function trackProgress(videoId: string, seconds: number, count: boolean) {
  return fetch(`/api/videos/${videoId}/activity`, {
    method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true,
    body: JSON.stringify({ type: "progress", progress: Math.floor(seconds), count }),
  }).then((response) => response.ok).catch(() => false);
}

export function Player({ videoId, src, poster, qualities, initialTime, seconds, autoStart, onEnded }: Props) {
  const media = useRef<HTMLVideoElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const resume = useRef({ time: initialTime < seconds - 2 ? initialTime : 0, playing: autoStart });
  const reported = useRef(false);
  const pendingView = useRef(false);
  const lastSaved = useRef(initialTime);
  const watching = useRef({ previous: initialTime, total: 0 });
  const [source, setSource] = useState(src);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [current, setCurrent] = useState(resume.current.time);
  const [length, setLength] = useState(seconds);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [quality, setQuality] = useState("Original");
  const [full, setFull] = useState(false);
  const [settings, setSettings] = useState(false);
  const [error, setError] = useState("");
  const latest = useRef({ time: 0, started: false });
  useEffect(() => {
    function persist() {
      const { time, started } = latest.current;
      if (started && Math.floor(time) !== Math.floor(lastSaved.current)) {
        lastSaved.current = time;
        void trackProgress(videoId, time, false);
      }
    }
    window.addEventListener("pagehide", persist);
    return () => { window.removeEventListener("pagehide", persist); persist(); };
  }, [videoId]);

  useEffect(() => {
    function sync() { setFull(document.fullscreenElement === container.current); }
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);


  async function toggle() {
    const video = media.current;
    if (!video) return;
    if (!video.paused) { video.pause(); return; }
    try { await video.play(); }
    catch { setError("Playback couldn’t start. Check your connection and try again."); }
  }

  function loaded() {
    const video = media.current!;
    if (Number.isFinite(video.duration)) setLength(video.duration);
    video.playbackRate = speed;
    if (resume.current.time) video.currentTime = Math.min(resume.current.time, video.duration || resume.current.time);
    watching.current.previous = video.currentTime;
    if (resume.current.playing) void video.play().catch(() => {});
    resume.current = { time: 0, playing: false };
  }

  function update() {
    const video = media.current!;
    const time = video.currentTime;
    latest.current.time = time;
    setCurrent(time);
    const delta = time - watching.current.previous;
    if (!video.paused && delta > 0 && delta < 3) watching.current.total += delta;
    watching.current.previous = time;
    if (!reported.current && !pendingView.current && watching.current.total >= Math.min(5, length * 0.6)) {
      pendingView.current = true;
      void trackProgress(videoId, time, true).then((ok) => {
        reported.current = ok;
        pendingView.current = false;
        if (ok) lastSaved.current = time;
      });
    } else if (Math.abs(time - lastSaved.current) >= 10 && !pendingView.current) {
      lastSaved.current = time;
      void trackProgress(videoId, time, false);
    }
  }

  function save() {
    if (started && media.current && !pendingView.current) {
      lastSaved.current = media.current.currentTime;
      void trackProgress(videoId, lastSaved.current, false);
    }
  }

  function selectQuality(label: string) {
    const video = media.current!;
    setQuality(label);
    const next = qualities.find((option) => option.label === label)?.src ?? src;
    if (source === next) return;
    resume.current = { time: video.currentTime, playing: !video.paused };
    setSource(next);
    setError("");
  }

  async function fullscreen() {
    if (document.fullscreenElement) { await document.exitFullscreen(); return; }
    if (container.current?.requestFullscreen) {
      await container.current.requestFullscreen().catch(() => setError("Fullscreen is unavailable."));
    } else {
      const video = media.current as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
      if (video?.webkitEnterFullscreen) video.webkitEnterFullscreen();
      else setError("Fullscreen is unavailable.");
    }
  }

  function key(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    const video = media.current!;
    if (event.key === " " || event.key.toLowerCase() === "k") { event.preventDefault(); void toggle(); }
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      video.currentTime = Math.min(length, Math.max(0, video.currentTime + (event.key === "ArrowLeft" ? -5 : 5)));
    }
    if (event.key.toLowerCase() === "f") void fullscreen();
    if (event.key.toLowerCase() === "m") video.muted = !video.muted;
  }

  return <div className="player" ref={container} tabIndex={0} aria-label="Video player" onKeyDown={key}
    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) { setSettings(false); save(); } }}>
    <video ref={media} className={started ? undefined : "player-preview"} src={source} poster={poster || undefined} preload="metadata" playsInline
      onClick={toggle} onDoubleClick={fullscreen}
      onLoadedMetadata={loaded} onTimeUpdate={update}
      onPlay={() => { latest.current = { started: true, time: media.current!.currentTime }; setPlaying(true); setStarted(true); setError(""); }}
      onPause={() => { setPlaying(false); save(); }}
      onEnded={() => { save(); onEnded(); }}
      onVolumeChange={(event) => { setVolume(event.currentTarget.volume); setMuted(event.currentTarget.muted); }}
      onError={() => setError("This video couldn’t be loaded. Check your connection or try another quality.")}
      aria-label="Video" />
    {!started && !error && <button className="player-big-play" aria-label="Play video" onClick={toggle}><Play fill="currentColor" size={27} /></button>}
    {error && <div className="player-error" role="alert">{error}<button onClick={() => { setError(""); media.current?.load(); }}>Retry</button></div>}
    <div className="player-controls">
      <input className="seek" type="range" min={0} max={length || 1} step={0.05} value={Math.min(current, length)} aria-label="Seek"
        aria-valuetext={duration(Math.floor(current))} style={{ "--seek": `${current / (length || 1) * 100}%` } as React.CSSProperties}
        onChange={(event) => { const time = Number(event.target.value); media.current!.currentTime = time; setCurrent(time); }} />
      <div className="player-controls-row">
        <button aria-label={playing ? "Pause" : "Play"} onClick={toggle}>{playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}</button>
        <button aria-label={muted || volume === 0 ? "Unmute" : "Mute"} onClick={() => { const video = media.current!; if (video.volume === 0) video.volume = 0.6; video.muted = !video.muted && !muted && volume > 0; }}>{muted || volume === 0 ? <VolumeX size={20} /> : <Volume2 size={20} />}</button>
        <input className="volume" type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume} aria-label="Volume" onChange={(event) => { media.current!.volume = Number(event.target.value); media.current!.muted = false; }} />
        <span className="video-time">{duration(Math.floor(current))} / {duration(Math.floor(length))}</span>
        <span className="control-spacer" />
        <div className="player-settings-anchor">
          <button aria-label="Playback settings" aria-expanded={settings} onClick={() => setSettings(!settings)}><Settings2 size={21} /></button>
          {settings && <div className="player-settings">
            <label>Speed<select aria-label="Speed" value={speed} onChange={(event) => { const rate = Number(event.target.value); media.current!.playbackRate = rate; setSpeed(rate); }}>
              {[0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((rate) => <option value={rate} key={rate}>{rate === 1 ? "Normal" : rate + "×"}</option>)}
            </select></label>
            {qualities.length > 0 && <label>Quality<select aria-label="Quality" value={quality} onChange={(event) => selectQuality(event.target.value)}>
              <option>Original</option>{qualities.map(({ label }) => <option key={label}>{label}</option>)}
            </select></label>}
          </div>}
        </div>
        <button aria-label={full ? "Exit fullscreen" : "Fullscreen"} onClick={fullscreen}>{full ? <Minimize size={21} /> : <Maximize size={21} />}</button>
      </div>
    </div>
  </div>;
}
