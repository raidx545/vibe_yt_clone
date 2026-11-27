"use client";

import { useRef, useState, type DragEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, FileVideo, ImagePlus, Upload, X } from "lucide-react";
import { CATEGORIES, IMAGE_TYPES, MAX_THUMB_BYTES, MAX_VIDEO_BYTES, VIDEO_TYPES, VISIBILITIES } from "@/lib/constants";
import { send } from "@/lib/client";
import { videoInput } from "@/lib/validation";

export type Details = { title: string; description: string; category: string; visibility: string };

function Fields({ video }: { video?: Details }) {
  return <>
    <label className="field">Title<input name="title" defaultValue={video?.title} placeholder="Give your video a title" required minLength={2} maxLength={120} /></label>
    <label className="field">Description<textarea name="description" defaultValue={video?.description} placeholder="Tell viewers about your video" rows={5} maxLength={5000} /></label>
    <div className="form-row">
      <label className="field">Category<select name="category" defaultValue={video?.category ?? ""} required>
        <option value="" disabled>Choose a category</option>{CATEGORIES.map((category) => <option key={category}>{category}</option>)}
      </select></label>
      <label className="field">Visibility<select name="visibility" defaultValue={video?.visibility ?? "PUBLIC"}>
        {VISIBILITIES.map((visibility) => <option key={visibility} value={visibility}>{visibility[0] + visibility.slice(1).toLowerCase()}</option>)}
      </select></label>
    </div>
  </>;
}

function transfer(data: FormData, progress: (percent: number) => void) {
  return new Promise<{ id: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/videos");
    xhr.responseType = "json";
    xhr.timeout = 180_000;
    xhr.upload.onprogress = (event) => { if (event.lengthComputable) progress(Math.round(event.loaded / event.total * 100)); };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve(xhr.response);
      else reject(new Error(xhr.response?.error ?? "The upload failed. Try again."));
    };
    xhr.onerror = xhr.ontimeout = () => reject(new Error("The upload was interrupted. Try again."));
    xhr.send(data);
  });
}

export function UploadForm() {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [thumbnail, setThumbnail] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  function selectVideo(file?: File) {
    if (!file) return;
    setError("");
    if (!file.size || file.size > MAX_VIDEO_BYTES || !VIDEO_TYPES.some((type) => type === file.type)) {
      setError("Choose an MP4 or WebM video up to 100 MB."); return;
    }
    setFile(file);
  }
  function drop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault(); setDragging(false);
    if (!busy) selectVideo(event.dataTransfer.files[0]);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    if (!file) { setError("Choose a video to upload."); return; }
    const data = new FormData(event.currentTarget);
    const isShort = data.has("isShort");
    const parsed = videoInput.safeParse({ ...Object.fromEntries(data), isShort });
    if (!parsed.success) { setError("Check the title, category, and visibility."); return; }
    data.set("isShort", String(isShort));
    data.set("video", file, file.name);
    if (thumbnail) data.set("thumbnail", thumbnail, thumbnail.name);
    setBusy(true); setProgress(0);
    try { await transfer(data, setProgress); router.push("/studio?uploaded=1"); router.refresh(); }
    catch (error) { setError((error as Error).message); setBusy(false); }
  }
  return <form className="form-stack upload-grid" onSubmit={submit}>
    <section className="panel upload-files">
      <h2>Video file</h2>
      <div className={`dropzone ${dragging ? "dragging" : ""}`} onDragOver={(event) => { event.preventDefault(); if (!busy) setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={drop}>
        <span className="empty-icon">{file ? <FileVideo size={25} /> : <Upload size={25} />}</span>
        <strong>{file?.name ?? "Drag a video here"}</strong>
        <small>{file ? `${(file.size / (1024 * 1024)).toFixed(1)} MB` : "MP4 or WebM, up to 100 MB"}</small>
        <input type="file" accept={VIDEO_TYPES.join(",")} aria-label="Video file" className="sr-only" tabIndex={-1} ref={fileInput}
          onChange={(event) => { selectVideo(event.target.files?.[0]); event.currentTarget.value = ""; }} />
        <button type="button" className="button" disabled={busy} onClick={() => fileInput.current?.click()}>{file ? "Choose another video" : "Select file"}</button>
        {file && <button type="button" className="text-button" disabled={busy} onClick={() => setFile(null)}><X size={14} /> Remove file</button>}
      </div>
      <label className="field thumbnail-field"><span><ImagePlus size={17} /> Custom thumbnail</span>
        <input type="file" accept={IMAGE_TYPES.join(",")} disabled={busy} onChange={(event) => {
          const selected = event.currentTarget.files?.[0];
          if (selected && (!selected.size || selected.size > MAX_THUMB_BYTES || !IMAGE_TYPES.some((type) => type === selected.type))) {
            setError("Choose a JPEG, PNG, or WebP thumbnail up to 5 MB."); setThumbnail(null); event.currentTarget.value = ""; return;
          }
          setError(""); setThumbnail(selected ?? null);
        }} /><small>Optional. StreamTube can take a frame from the video.</small>
      </label>
    </section>
    <section className="panel upload-details"><h2>Details</h2>
      <fieldset disabled={busy} className="form-stack"><Fields />
        <label className="check-field"><input name="isShort" type="checkbox" /><span>Publish as a Short<small>Use a vertical video up to 3 minutes long.</small></span></label>
      </fieldset>
      {busy && <div className="upload-progress" role="status"><progress value={progress} max={100} aria-label="Upload progress" /><span>{progress === 100 ? "Processing video…" : `Uploading… ${progress}%`}</span></div>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button button-primary" disabled={busy}><Upload size={17} /> Upload video</button>
    </section>
  </form>;
}

export function EditVideoForm({ id, video, close }: { id: string; video: Details; close: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try {
      await send(`/api/videos/${id}`, "PATCH", data);
      close();
      router.refresh();
    } catch (error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }
  return <form className="form-stack" onSubmit={submit}><Fields video={video} />
    {error && <p className="form-error" role="alert">{error}</p>}
    <button className="button button-primary" disabled={busy}><Check size={17} /> Save changes</button>
  </form>;
}
