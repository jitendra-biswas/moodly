export const MOODS = [
  { id: "happy", label: "Happy", emoji: "😊", color: "#FFE9AE", text: "#80621F", score: 5 },
  { id: "calm", label: "Calm", emoji: "😌", color: "#DDF2E5", text: "#47795A", score: 4 },
  { id: "excited", label: "Excited", emoji: "🤩", color: "#FCE0EC", text: "#A45176", score: 5 },
  { id: "sad", label: "Sad", emoji: "😔", color: "#E5E9FA", text: "#5D6A9E", score: 2 },
  { id: "anxious", label: "Anxious", emoji: "😟", color: "#FBE6D9", text: "#9E6848", score: 2 },
  { id: "angry", label: "Angry", emoji: "😠", color: "#F8DFD9", text: "#A65448", score: 1 },
];

export const EMOTIONS = [
  "Grateful", "Tired", "Productive", "Lonely",
  "Motivated", "Stressed", "Relaxed", "Overwhelmed",
];

export const REFLECTION_PROMPTS = [
  "What made you smile today?",
  "What’s one thing you’re proud of?",
  "What would feel kind to yourself right now?",
  "What moment do you want to remember?",
  "What helped you feel a little more like you?",
];

export const QUOTES = [
  "Almost everything will work again if you unplug it for a few minutes, including you.",
  "You do not have to be perfect to be worthy of care.",
  "Small steps still move you forward.",
  "Be gentle with yourself. You’re doing the best you can.",
  "There is no one right way to grow.",
];

export function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getMood(moodId) {
  return MOODS.find((mood) => mood.id === moodId);
}

export function formatDate(date, options = { month: "long", day: "numeric" }) {
  return new Date(`${date}T12:00:00`).toLocaleDateString(undefined, options);
}

export function greetingForHour(hour = new Date().getHours()) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}
