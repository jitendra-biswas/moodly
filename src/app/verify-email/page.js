"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, MoonStar } from "lucide-react";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const [status, setStatus] = useState(token ? "verifying" : "error");
  const [message, setMessage] = useState(token ? "Confirming your email address…" : "This verification link is missing its token.");

  useEffect(() => {
    if (!token) return;
    let active = true;
    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Unable to verify email.");
        if (!active) return;
        setStatus("success");
        setMessage(result.message);
      })
      .catch((error) => {
        if (!active) return;
        setStatus("error");
        setMessage(error.message);
      });
    return () => { active = false; };
  }, [token]);

  return (
    <div className="auth-form">
      <div className="eyebrow"><span className="eyebrow-dot" /> Email verification</div>
      <h2>{status === "success" ? "You’re all verified" : status === "error" ? "Verification couldn’t finish" : "One moment…"}</h2>
      <div className={status === "success" ? "success-message" : status === "error" ? "error-message" : "notice"} role="status" style={{ marginTop: 18, marginBottom: 22 }}>{message}</div>
      <Link className="button" href={status === "success" ? "/dashboard" : "/sign-in"}>
        {status === "success" ? "Open Moodly" : "Go to sign in"}<ArrowRight size={15} />
      </Link>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <main className="auth-wrap">
      <aside className="auth-aside">
        <Link className="brand" href="/"><span className="brand-mark"><MoonStar size={19} /></span>moodly</Link>
        <div className="auth-aside-copy"><span aria-hidden="true">💌</span><h1>Confirming it’s really you.</h1><p>Email verification helps keep your private Moodly space safe.</p></div>
        <div style={{ color: "#8f869f", fontSize: 10 }}>A little space for your feelings. ♡</div>
      </aside>
      <section className="auth-main">
        <Suspense fallback={<div className="auth-form"><p>Loading…</p></div>}>
          <VerifyEmailContent />
        </Suspense>
      </section>
    </main>
  );
}
