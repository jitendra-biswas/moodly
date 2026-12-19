import { Suspense } from "react";
import MoodlyWorkspace from "@/components/moodly-workspace";

export default function WorkspacePage({ view }) {
  return (
    <Suspense fallback={<main className="loading-screen"><span>☁️</span></main>}>
      <MoodlyWorkspace view={view} />
    </Suspense>
  );
}
