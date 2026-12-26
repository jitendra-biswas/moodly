"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Eye, EyeOff, MoonStar } from "lucide-react";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [kind, setKind] = useState("error");
  const [done, setDone] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password") || "");
    if (!token) {
      setKind("error");
      setMessage("Missing reset token. Please request a new reset link.");
      return;
    }

    setSubmitting(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to reset password.");
      setKind("success");
      setMessage(result.message);
      setDone(true);
    } catch (error) {
      setKind("error");
      setMessage(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-form">
      <div className="eyebrow"><span className="eyebrow-dot" /> Choose a new password</div>
      <h2>Set your new password</h2>
      <p>Pick a fresh password with at least 8 characters.</p>
      {message && <div className={kind === "success" ? "success-message" : "error-message"} role="status" style={{ marginBottom: 16 }}>{message}</div>}
      {done ? (
        <Link className="button" href="/sign-in">Sign in with new password<ArrowRight size={15} /></Link>
      ) : (
        <form className="form-stack" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="reset-password">New password</label>
            <div className="password-field">
              <input
                id="reset-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={8}
                placeholder="At least 8 characters"
                required
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                <span>{showPassword ? "Hide" : "Show"}</span>
              </button>
            </div>
          </div>
          <button className="button" disabled={submitting || !token}>{submitting ? "Updating…" : "Update password"}<ArrowRight size={15} /></button>
        </form>
      )}
      <div className="auth-switch"><Link href="/forgot-password">Request a new reset link</Link></div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="auth-wrap">
      <aside className="auth-aside">
        <Link className="brand" href="/"><span className="brand-mark"><MoonStar size={19} /></span>moodly</Link>
        <div className="auth-aside-copy"><span aria-hidden="true">🌙</span><h1>A fresh start for your account.</h1><p>Choose a password you’ll feel comfortable remembering.</p></div>
        <div style={{ color: "#8f869f", fontSize: 10 }}>A little space for your feelings. ♡</div>
      </aside>
      <section className="auth-main">
        <Suspense fallback={<div className="auth-form"><p>Loading…</p></div>}>
          <ResetPasswordForm />
        </Suspense>
      </section>
    </main>
  );
}
