"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { send } from "@/lib/client";

type List = { id: string; title: string; description: string };

export function PlaylistEditor({ item }: { item?: List }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError("");
    const form = event.currentTarget;
    try {
      const result = await send<{ id?: string }>(item ? `/api/playlists/${item.id}` : "/api/playlists", item ? "PATCH" : "POST", Object.fromEntries(new FormData(form)));
      dialog.current?.close();
      if (result.id) { form.reset(); router.push(`/playlist/${result.id}`); }
      router.refresh();
    } catch (error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }
  async function remove() {
    setBusy(true); setError("");
    try {
      await send(`/api/playlists/${item!.id}`, "DELETE");
      dialog.current?.close(); router.replace("/library/playlists"); router.refresh();
    } catch (error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }
  function open() {
    setError(""); setConfirm(false); dialog.current?.showModal();
  }
  return <>
    <button className={`button ${item ? "" : "button-primary"}`} onClick={open}>{item ? <Pencil size={16} /> : <Plus size={17} />}{item ? "Edit playlist" : "New playlist"}</button>
    <dialog className="dialog" aria-label={item ? "Edit playlist" : "New playlist"} ref={dialog}>
      <div className="dialog-heading"><h2>{confirm ? "Delete playlist?" : item ? "Edit playlist" : "New playlist"}</h2><button className="icon-button" aria-label="Close playlist form" onClick={() => dialog.current?.close()}><X size={20} /></button></div>
      {confirm ? <><p>Delete “{item?.title}” from your library?</p><div className="dialog-actions"><button className="button" onClick={() => setConfirm(false)}>Cancel</button><button className="button button-danger" disabled={busy} onClick={remove}>Delete playlist</button></div></>
        : <form className="form-stack" onSubmit={submit}>
          <label className="field">Name<input name="title" required maxLength={80} defaultValue={item?.title} /></label>
          <label className="field">Description<textarea name="description" maxLength={400} rows={3} defaultValue={item?.description} /></label>
          <div className="dialog-actions"><button className="button button-primary" disabled={busy}>{item ? "Save changes" : "Create playlist"}</button>
            {item && <button className="button button-danger" type="button" onClick={() => setConfirm(true)}><Trash2 size={17} /> Delete</button>}</div>
        </form>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </dialog>
  </>;
}

export function LibraryRemove({ videoId, playlistId }: { videoId?: string; playlistId?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  async function remove() {
    if (!playlistId && !videoId && !confirm) { setConfirm(true); return; }
    setBusy(true); setError("");
    try {
      if (playlistId) await send(`/api/playlists/${playlistId}/videos`, "POST", { videoId, saved: false });
      else await send("/api/history", "DELETE", { videoId });
      setConfirm(false);
      router.refresh();
    } catch (error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }
  const text = playlistId ? "Remove from playlist" : videoId ? "Remove from history" : confirm ? "Confirm clear history" : "Clear history";
  return <div className="library-remove">
    <button className="text-button" disabled={busy} onClick={remove}><Trash2 size={15} /> {text}</button>
    {confirm && <button className="text-button" onClick={() => setConfirm(false)}>Cancel</button>}
    {error && <small className="form-error" role="alert">{error}</small>}
  </div>;
}
