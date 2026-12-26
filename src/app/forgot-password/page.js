"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, MoonStar } from "lucide-react";

export default function ForgotPasswordPage() {
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [kind, setKind] = useState("success");
  const [devLink, setDevLink] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") || "").trim();
    if (!email) return;

    setSubmitting(true);
    setMessage("");
    setDevLink("");
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to send reset link.");
      setKind("success");
      setMessage(result.message);
      if (result.dev_reset_url) setDevLink(result.dev_reset_url);
    } catch (error) {
      setKind("error");
      setMessage(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-wrap">
      <aside className="auth-aside">
        <Link className="brand" href="/"><span className="brand-mark"><MoonStar size={19} /></span>moodly</Link>
        <div className="auth-aside-copy"><span aria-hidden="true">🔑</span><h1>No worries, we’ll get you back in.</h1><p>Enter your email address and we’ll send you a gentle reset link.</p></div>
        <div style={{ color: "#8f869f", fontSize: 10 }}>A little space for your feelings. ♡</div>
      </aside>
      <section className="auth-main">
        <div className="auth-form">
          <div className="eyebrow"><span className="eyebrow-dot" /> Reset password</div>
          <h2>Forgot your password?</h2>
          <p>We’ll send a one-time link to your email so you can choose a new password.</p>
          {message && <div className={kind === "success" ? "success-message" : "error-message"} role="status" style={{ marginBottom: 16 }}>{message}</div>}
          {devLink && <div className="notice" style={{ marginBottom: 16, wordBreak: "break-all" }}>Dev reset link: <a href={devLink} style={{ color: "var(--purple)", fontWeight: 700 }}>{devLink}</a></div>}
          <form className="form-stack" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="forgot-email">Email address</label>
              <input id="forgot-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
            </div>
            <button className="button" disabled={submitting}>{submitting ? "Sending…" : "Send reset link"}<ArrowRight size={15} /></button>
          </form>
          <div className="auth-switch">Remembered it? <Link href="/sign-in">Back to sign in</Link></div>
        </div>
      </section>
    </main>
  );
}
