export default function manifest() {
  return {
    name: "Moodly — a little space for your feelings",
    short_name: "Moodly",
    description: "A gentle place to check in with yourself.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#fffdf9",
    theme_color: "#fffdf9",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any maskable" }],
  };
}
