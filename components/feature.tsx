"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import type { VideoCardData } from "@/lib/videos";

export type Featured = VideoCardData & { description: string };

export function Feature({ videos }: { videos: Featured[] }) {
  const [index, setIndex] = useState(0);
  const reduceMotion = useReducedMotion();
  const slide = videos[index % videos.length];
  if (!slide) return null;
  return <section className="feature" aria-label="Featured videos" aria-roledescription="carousel">
    <motion.div key={slide.id} className="feature-slide" initial={reduceMotion ? false : { opacity: 0.72 }} animate={{ opacity: 1 }} transition={{ duration: 0.32, ease: "easeOut" }}>
      {slide.thumbnail && <img className="feature-photo" src={slide.thumbnail} alt="" fetchPriority="high" />}
      <div className="feature-scrim" />
      <div className="feature-content">
        <span className="feature-category">{slide.category} <span aria-hidden="true">·</span> Spotlight</span>
        <h1>{slide.title}</h1>
        <p>{slide.description}</p>
        <Link href={`/watch/${slide.id}`} className="feature-play"><Play size={16} fill="currentColor" /> Watch now</Link>
      </div>
    </motion.div>
    {videos.length > 1 && <>
      <div className="feature-dots" aria-label="Choose featured video">{videos.map((video, i) => <button key={video.id} className={i === index ? "active" : ""} aria-label={video.title} aria-pressed={i === index} onClick={() => setIndex(i)} />)}</div>
      <div className="feature-controls">
        <button aria-label="Previous featured video" onClick={() => setIndex((index + videos.length - 1) % videos.length)}><ChevronLeft size={18} /></button>
        <button aria-label="Next featured video" onClick={() => setIndex((index + 1) % videos.length)}><ChevronRight size={18} /></button>
      </div>
    </>}
  </section>;
}
