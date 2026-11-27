"use client";

import { useState, type FormEvent } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { send } from "@/lib/client";

export function AuthForm({ next, google, oauthError }: { next: string; google: boolean; oauthError: boolean }) {
  const router = useRouter();
  const [signup, setSignup] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(oauthError ? "Google sign-in could not be completed. If you already use this email with a password, sign in with your password." : "");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    try {
      if (signup) await send("/api/register", "POST", fields);
      const result = await signIn("credentials", { email: fields.email, password: fields.password, redirect: false, redirectTo: next });
      if (!result?.ok || result.error) throw new Error(signup ? "Your account was created. Sign in with your email and password." : "The email or password didn’t match. Try again.");
      router.replace(next);
      router.refresh();
    } catch (error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }
  return <section className="auth-panel panel">
    <div className="auth-symbol"><LogIn size={23} /></div>
    <h1>{signup ? "Create your account" : "Sign in to StreamTube"}</h1>
    <p className="muted">{signup ? "Follow creators and start a channel of your own." : "Pick up where you left off."}</p>
    <form className="form-stack" onSubmit={submit}>
      {signup && <label className="field">Display name<input name="name" autoComplete="name" minLength={2} maxLength={60} required /></label>}
      <label className="field">Email<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
      <label className="field">Password<span className="password-field"><input name="password" type={reveal ? "text" : "password"} autoComplete={signup ? "new-password" : "current-password"} minLength={8} maxLength={72} required />
        <button className="icon-button" type="button" aria-label={reveal ? "Hide password" : "Show password"} onClick={() => setReveal(!reveal)}>{reveal ? <EyeOff size={18} /> : <Eye size={18} />}</button></span>
        {signup && <small>Use at least 8 characters.</small>}
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button button-primary" disabled={busy}>{busy ? "Please wait…" : signup ? "Create account" : "Sign in"}</button>
    </form>
    {google && <button className="button google-button" disabled={busy} onClick={async () => {
      setBusy(true);
      try { await signIn("google", { redirectTo: next }); }
      catch { setError("Google sign-in is unavailable."); setBusy(false); }
    }}>Continue with Google</button>}
    <p className="auth-switch">{signup ? "Already have an account?" : "New to StreamTube?"} <button className="text-button" onClick={() => { setSignup(!signup); setError(""); }}>{signup ? "Sign in" : "Create an account"}</button></p>
  </section>;
}
