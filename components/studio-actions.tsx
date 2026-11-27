"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2, X } from "lucide-react";
import { EditVideoForm, type Details } from "./video-form";
import { send } from "@/lib/client";

export function StudioActions({ id, video }: { id: string; video: Details }) {
  const edit = useRef<HTMLDialogElement>(null);
  const remove = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function confirm() {
    setBusy(true); setError("");
    try { await send(`/api/videos/${id}`, "DELETE"); remove.current?.close(); router.refresh(); }
    catch (error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }
  return <div className="studio-actions">
    <button className="icon-button" aria-label={`Edit ${video.title}`} onClick={() => edit.current?.showModal()}><Pencil size={17} /></button>
    <button className="icon-button" aria-label={`Delete ${video.title}`} onClick={() => { setError(""); remove.current?.showModal(); }}><Trash2 size={17} /></button>
    <dialog className="dialog" aria-label="Edit video" ref={edit}>
      <div className="dialog-heading"><h2>Edit video</h2><button className="icon-button" aria-label="Close edit form" onClick={() => edit.current?.close()}><X size={20} /></button></div>
      <EditVideoForm key={JSON.stringify(video)} id={id} video={video} close={() => edit.current?.close()} />
    </dialog>
    <dialog className="dialog" aria-label="Delete video" ref={remove}>
      <div className="dialog-heading"><h2>Delete video?</h2><button className="icon-button" aria-label="Close confirmation" onClick={() => remove.current?.close()}><X size={20} /></button></div>
      <p>“{video.title}” and its comments will be permanently deleted.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button className="button" onClick={() => remove.current?.close()}>Cancel</button><button className="button button-danger" disabled={busy} onClick={confirm}>Delete video</button></div>
    </dialog>
  </div>;
}
