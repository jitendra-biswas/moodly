import "server-only";

export function getAppOrigin(request) {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  }
  const url = new URL(request.url);
  return url.origin;
}

export async function sendEmail({ to, subject, text, html }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || "Moodly <noreply@moodly.app>";

  if (!apiKey) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[Moodly dev email] To: ${to} | Subject: ${subject}\n${text}`);
    }
    return { delivered: false, mode: "dev-log" };
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ from, to: [to], subject, text, html }),
  });

  if (!response.ok) {
    throw new Error(`Email provider rejected request (${response.status}).`);
  }

  return { delivered: true, mode: "resend" };
}
