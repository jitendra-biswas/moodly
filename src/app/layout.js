import "./globals.css";

export const metadata = {
  title: {
    default: "Moodly — a little space for your feelings",
    template: "%s · Moodly",
  },
  description:
    "A gentle place to track your moods, capture your thoughts, and understand yourself a little better every day.",
  applicationName: "Moodly",
  manifest: "/manifest.webmanifest",
};

export const viewport = {
  themeColor: "#fffdf9",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
