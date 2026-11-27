"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { send } from "@/lib/client";

function useForm() {
  const [state, setState] = useState({ text: "", error: false, busy: false });
  function submit(method: string, transform: (fields: Record<string, FormDataEntryValue>) => Record<string, FormDataEntryValue>, done: () => void) {
    return async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setState({ text: "", error: false, busy: true });
      try {
        await send("/api/profile", method, transform(Object.fromEntries(new FormData(event.currentTarget))));
        setState({ text: "Changes saved.", error: false, busy: false });
        done();
      } catch (error) { setState({ text: (error as Error).message, error: true, busy: false }); }
    };
  }
  const feedback = state.text && <p role={state.error ? "alert" : "status"} className={state.error ? "form-error" : "form-success"}>{state.text}</p>;
  return { submit, state, feedback };
}

export function ProfileForm({ name, email }: { name: string; email: string }) {
  const router = useRouter();
  const { submit, state, feedback } = useForm();
  return <form className="form-stack" onSubmit={submit("PATCH", (data) => data, () => router.refresh())}>
    <label className="field">Email<input type="email" value={email} readOnly /></label>
    <label className="field">Display name<input name="name" defaultValue={name} minLength={2} maxLength={60} required /></label>
    <button className="button button-primary" disabled={state.busy}>Save profile</button>
    {feedback}
  </form>;
}

type Channel = { name: string; handle: string; description: string; color: string };
export function ChannelForm({ channel, defaultName = "", next }: { channel: Channel | null; defaultName?: string; next?: string }) {
  const router = useRouter();
  const { submit, state, feedback } = useForm();
  return <form className="form-stack" onSubmit={submit("POST", (data) => ({ ...data, handle: String(data.handle).replace(/^@/, "") }), () => {
    if (next) router.push(next);
    router.refresh();
  })}>
    <label className="field">Channel name<input name="name" defaultValue={channel?.name ?? defaultName} minLength={2} maxLength={60} required /></label>
    <label className="field">Handle<input name="handle" defaultValue={channel?.handle} minLength={3} maxLength={31} pattern="@?[A-Za-z0-9][A-Za-z0-9_\-]{2,29}" placeholder="your-channel" required /><small>Letters, numbers, underscores, and hyphens.</small></label>
    <label className="field">Description<textarea name="description" defaultValue={channel?.description} rows={4} maxLength={1000} /></label>
    <label className="field color-field">Channel color<input type="color" name="color" defaultValue={channel?.color ?? "#306d63"} /></label>
    <button className="button button-primary" disabled={state.busy}>{channel ? "Save channel" : "Create channel"}</button>
    {feedback}
  </form>;
}
