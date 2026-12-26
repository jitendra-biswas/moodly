"use client";

import { startTransition, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft, ArrowRight, BarChart3, Bell, BookHeart, CalendarDays, Check,
  ChevronLeft, ChevronRight, CircleHelp, Download, Eye, EyeOff, Flame, Gamepad2, Heart, Home, LogOut, MoonStar,
  Pencil, Pin, Plus, Search, Settings, Sparkles, Trash2, TrendingUp, X,
} from "lucide-react";
import GamesView from "@/components/calm-games";
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import {
  CHECK_IN_LABELS, EMOTIONS, calculateStreaks, getMood, localDateKey, MOODS, QUOTES, REFLECTION_PROMPTS,
  formatDate, greetingForHour,
} from "@/lib/moodly";
import { getSession, signIn as authSignIn, signOut as authSignOut } from "next-auth/react";

const STORAGE_KEYS = {
  theme: "moodly-theme",
};
const NAV_ITEMS = [
  { href: "/dashboard", label: "My day", icon: Home, key: "dashboard" },
  { href: "/check-in", label: "Mood check-in", icon: Heart, key: "check-in" },
  { href: "/journal", label: "My journal", icon: BookHeart, key: "journal" },
  { href: "/calendar", label: "Mood calendar", icon: CalendarDays, key: "calendar" },
  { href: "/insights", label: "My insights", icon: BarChart3, key: "insights" },
  { href: "/games", label: "Calm games", icon: Gamepad2, key: "games" },
];
const VIEW_LABELS = {
  dashboard: "My day", "check-in": "Mood check-in", journal: "My journal",
  calendar: "Mood calendar", insights: "My insights", games: "Calm games", admin: "Admin", settings: "Settings",
};
const INTENSITY_TEXT = ["Very gentle", "A little", "Somewhat", "Quite a bit", "A lot"];
const CHART_COLORS = ["#f0c967", "#8dc39a", "#d994b2", "#a9b5e3", "#dfa37d", "#d98579"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

async function requestMoodlyApi(path, { method = "GET", body } = {}) {
  const headers = {};
  if (body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    credentials: "same-origin",
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "The request could not be completed.");
  return result;
}

function getWeekEntries(entries) {
  const today = new Date();
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (6 - index));
    const key = localDateKey(date);
    const entry = entries.find((item) => item.entry_date === key);
    const mood = entry && getMood(entry.mood);
    return {
      date: key,
      day: date.toLocaleDateString(undefined, { weekday: "short" }),
      label: date.toLocaleDateString(undefined, { weekday: "short" }),
      score: mood ? mood.score : null,
      emoji: mood?.emoji || "",
      count: entry ? 1 : 0,
    };
  });
}

function EmptyState({ emoji = "🌱", title, detail, action, href, onAction }) {
  return (
    <div className="empty-state">
      <div className="empty-state-emoji" aria-hidden="true">{emoji}</div>
      <h3>{title}</h3>
      <p>{detail}</p>
      {action && (onAction
        ? <button type="button" className="button button-small" onClick={onAction}>{action}<ArrowRight size={13} /></button>
        : <Link className="button button-small" href={href}>{action}<ArrowRight size={13} /></Link>)}
    </div>
  );
}

function ProfileAvatar({ name, avatarUrl, size = 34 }) {
  const [failedUrl, setFailedUrl] = useState("");
  const initial = (name || "M").trim().slice(0, 1).toUpperCase();
  return (
    <span className="avatar-circle" style={{ width: size, height: size, position: "relative", overflow: "hidden" }} aria-label={name || "Moodly profile"}>
      {avatarUrl && failedUrl !== avatarUrl
        ? <Image src={avatarUrl} alt="" fill sizes={`${size}px`} unoptimized onError={() => setFailedUrl(avatarUrl)} style={{ objectFit: "cover" }} />
        : initial}
    </span>
  );
}

function MoodBadge({ moodId }) {
  const mood = getMood(moodId);
  if (!mood) return null;
  return <span className="mood-badge" style={{ background: mood.color, color: mood.text }}><span>{mood.emoji}</span>{mood.label}</span>;
}

function AppNavigation({ view, fullName, email, avatarUrl, onSignOut, darkMode }) {
  const active = (key) => view === key || (key === "settings" && view === "settings");
  return (
    <>
      <aside className="sidebar">
        <Link className="brand" href="/dashboard"><span className="brand-mark"><MoonStar size={19} /></span>moodly</Link>
        <div className="side-label">Your little space</div>
        <nav className="side-nav" aria-label="Your space">
          {NAV_ITEMS.map(({ href, label, icon: Icon, key }) => (
            <Link className={`side-link${active(key) ? " active" : ""}`} href={href} key={key}>
              <Icon strokeWidth={1.8} />{label}
            </Link>
          ))}
        </nav>
        <div className="side-label" style={{ marginTop: 26 }}>Your account</div>
        <nav className="side-nav">
          <Link className={`side-link${active("settings") ? " active" : ""}`} href="/settings"><Settings strokeWidth={1.8} />Settings</Link>
          <button className="side-link" onClick={onSignOut}><LogOut strokeWidth={1.8} />{email ? "Sign out" : "Back to welcome"}</button>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note"><span>{darkMode ? "🌙" : "🌷"}</span><strong>A gentle reminder</strong><p>You don’t need to have it all figured out today.</p></div>
          <div className="side-profile">
            <ProfileAvatar name={fullName} avatarUrl={avatarUrl} />
            <div><strong>{fullName || "Your little space"}</strong><small>{email || "Private Moodly account"}</small></div>
          </div>
        </div>
      </aside>
      <header className="mobile-topbar">
        <Link className="brand" href="/dashboard"><span className="brand-mark"><MoonStar size={17} /></span>moodly</Link>
        <Link className="button-icon" href="/settings" aria-label="Settings"><Settings size={17} /></Link>
      </header>
      <header className="app-topbar">
        <div className="crumb"><span>Your space</span><ChevronRight size={13} /><strong>{VIEW_LABELS[view] || "Welcome"}</strong></div>
        <div className="profile-chip"><ProfileAvatar name={fullName} avatarUrl={avatarUrl} size={31} />{fullName || "A little space for you"}</div>
      </header>
      <nav className="mobile-bottom-nav" aria-label="Main navigation">
        {NAV_ITEMS.filter((item) => ["dashboard", "check-in", "journal", "calendar", "insights", "games"].includes(item.key)).map(({ href, label, icon: Icon, key }) => (
          <Link href={href} className={active(key) ? "active" : ""} key={key} aria-label={label}>
            <Icon strokeWidth={1.8} /><span>{key === "dashboard" ? "Today" : key === "check-in" ? "Check in" : key === "journal" ? "Journal" : key === "calendar" ? "Calendar" : key === "insights" ? "Insights" : "Games"}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}

function WeeklyMoodChart({ moods }) {
  const data = getWeekEntries(moods);
  if (!moods.length) {
    return <EmptyState emoji="🌤️" title="Your week is a fresh page" detail="Check in with yourself to start seeing your own rhythm here." action="Check in today" href="/check-in" />;
  }
  return (
    <>
      <div className="weekly-chart">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 10, right: 8, left: -22, bottom: 0 }}>
            <CartesianGrid stroke="#f0edf3" strokeDasharray="3 5" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "#9993a2", fontSize: 9 }} axisLine={false} tickLine={false} />
            <YAxis domain={[0, 6]} ticks={[1, 2, 3, 4, 5]} tick={false} axisLine={false} tickLine={false} />
            <Tooltip
              contentStyle={{ borderRadius: 12, border: "1px solid #eeeaf2", fontSize: 10 }}
              formatter={(value, _, item) => [item.payload.emoji ? `${item.payload.emoji} ${getMood(moods.find((mood) => mood.entry_date === item.payload.date)?.mood)?.label}` : "No check-in", "Mood"]}
            />
            <Line type="monotone" dataKey="score" stroke="#a78bfa" strokeWidth={3} connectNulls={false} dot={{ r: 5, fill: "#a78bfa", stroke: "white", strokeWidth: 2 }} activeDot={{ r: 7 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="week-labels">
        {data.map((item) => <span key={item.date}><b>{item.emoji || "·"}</b>{item.day}</span>)}
      </div>
    </>
  );
}

export default function MoodlyWorkspace({ view }) {
  const router = useRouter();
  const pathname = usePathname();
  const remoteConfigured = process.env.NEXT_PUBLIC_AUTH_ENABLED === "true";
  const [user, setUser] = useState(null);
  const useRemote = remoteConfigured && Boolean(user);
  const [profile, setProfile] = useState(null);
  const [moods, setMoods] = useState([]);
  const [journals, setJournals] = useState([]);
  const [loading, setLoading] = useState(remoteConfigured);
  const [message, setMessage] = useState("");
  const [messageKind, setMessageKind] = useState("error");
  const [darkMode, setDarkMode] = useState(false);
  // Keep view component types stable so refreshed data does not reset in-progress forms.
  const [views] = useState(() => ({
    DashboardView,
    CheckInView,
    JournalView,
    CalendarView,
    InsightsView,
    SettingsView,
    AuthPage,
  }));
  const [todayKey, setTodayKey] = useState("");

  const fullName = profile?.full_name || user?.name || "";
  const todaysMood = moods.find((entry) => entry.entry_date === todayKey);
  const sortedJournals = useMemo(
    () => [...journals].sort((a, b) => {
      if (Boolean(a.is_pinned) !== Boolean(b.is_pinned)) return a.is_pinned ? -1 : 1;
      return new Date(b.created_at) - new Date(a.created_at);
    }),
    [journals],
  );

  const showMessage = useCallback((text, kind = "error") => {
    setMessage(text);
    setMessageKind(kind);
  }, []);

  useEffect(() => {
    let active = true;
    startTransition(() => setTodayKey(localDateKey()));
    async function loadRemoteData(activeUser) {
      try {
        const result = await requestMoodlyApi("/api/moodly");
        if (!active) return;
        setProfile(result.profile || {
          full_name: activeUser.name || "",
          email: activeUser.email || "",
        });
        setMoods(result.moods);
        setJournals(result.journals);
      } catch (error) {
        if (active) showMessage(`We couldn’t load your saved space: ${error.message}`);
      } finally {
        if (active) setLoading(false);
      }
    }

    if (!remoteConfigured) {
      return () => { active = false; };
    }

    getSession().then(async (session) => {
      if (!active) return;
      const activeUser = session?.user || null;
      setUser(activeUser);
      if (activeUser) await loadRemoteData(activeUser);
      else setLoading(false);
    }).catch((error) => {
      if (!active) return;
      showMessage(`We couldn’t check your sign-in: ${error.message}`);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [remoteConfigured, showMessage]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark-mode", darkMode);
    return () => document.documentElement.classList.remove("dark-mode");
  }, [darkMode]);

  useEffect(() => {
    if (!useRemote || !profile?.reminder_enabled || !profile?.reminder_time) return;
    if (profile.reminder_channel === "email") return;
    if (typeof window === "undefined" || !("Notification" in window)) return;

    const timer = window.setInterval(() => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const today = localDateKey(now);
      const sentKey = `moodly-reminder-sent-${today}`;
      if (hhmm !== profile.reminder_time) return;
      if (window.localStorage.getItem(sentKey)) return;
      if (moods.some((entry) => entry.entry_date === today)) return;
      if (Notification.permission === "granted") {
        new Notification("Gentle Moodly check-in", {
          body: "Whenever you have a moment, notice how you’re feeling today. 🌙",
        });
        window.localStorage.setItem(sentKey, "1");
      }
    }, 30 * 1000);
    return () => window.clearInterval(timer);
  }, [useRemote, profile?.reminder_enabled, profile?.reminder_time, profile?.reminder_channel, moods]);

  useEffect(() => {
    if (!loading && (!remoteConfigured || !user) && !["sign-in", "sign-up"].includes(view)) {
      router.replace(`/sign-in?next=${encodeURIComponent(pathname || "/dashboard")}`);
    }
  }, [loading, remoteConfigured, user, view, pathname, router]);

  const isAuthView = view === "sign-in" || view === "sign-up";
  if (loading || ((!remoteConfigured || !user) && !isAuthView)) {
    return <main className="loading-screen" aria-label="Loading Moodly"><span>☁️</span></main>;
  }

  async function saveMoodEntry(values) {
    const entryDate = localDateKey();
    if (!useRemote) {
      showMessage("Sign in to save your check-in.");
      return false;
    }

    let savedMood;
    try {
      const result = await requestMoodlyApi("/api/moodly/moods", {
        method: "POST",
        body: {
          mood: values.mood,
          intensity: values.intensity,
          emotions: values.emotions,
          reflection: values.reflection.trim(),
          label: (values.label || "").trim(),
          entry_date: entryDate,
        },
      });
      savedMood = result.mood;
      setMoods((items) => [savedMood, ...items.filter((entry) => entry.id !== savedMood.id)]);
    } catch (error) {
      showMessage(`Your mood wasn’t saved: ${error.message}`);
      return false;
    }

    if (values.journalContent.trim()) {
      const journalPayload = {
        mood_entry_id: savedMood.id,
        title: values.journalTitle.trim() || `A note for ${formatDate(entryDate)}`,
        content: values.journalContent.trim(),
        tags: [],
        is_pinned: false,
      };
      try {
        const result = await requestMoodlyApi("/api/moodly/journals", {
          method: "POST",
          body: journalPayload,
        });
        setJournals((items) => [result.journal, ...items.filter((entry) => entry.id !== result.journal.id)]);
      } catch (error) {
        showMessage(`Your mood was saved, but the journal note wasn’t: ${error.message}`);
        return true;
      }
    }

    showMessage("Your check-in has been saved. 💜", "success");
    return true;
  }

  async function saveJournalEntry(values, entryId) {
    if (!useRemote) {
      showMessage("Sign in to save your journal entry.");
      return false;
    }
    const existing = journals.find((entry) => entry.id === entryId);
    const parsedTags = Array.isArray(values.tags)
      ? values.tags
      : String(values.tags || "")
        .split(",")
        .map((tag) => tag.trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 10);
    const payload = {
      mood_entry_id: values.mood_entry_id || null,
      title: values.title.trim(),
      content: values.content.trim(),
      tags: [...new Set(parsedTags)],
      is_pinned: Boolean(values.is_pinned),
    };
    try {
      const result = await requestMoodlyApi(
        existing ? `/api/moodly/journals/${encodeURIComponent(existing.id)}` : "/api/moodly/journals",
        { method: existing ? "PATCH" : "POST", body: payload },
      );
      setJournals((items) => [result.journal, ...items.filter((entry) => entry.id !== result.journal.id)]);
    } catch (error) {
      showMessage(`Your journal entry wasn’t saved: ${error.message}`);
      return false;
    }

    showMessage(existing ? "Your journal entry was updated." : "Your thoughts are safely tucked away.", "success");
    return true;
  }

  async function togglePinJournal(entry) {
    if (!useRemote) return;
    try {
      const result = await requestMoodlyApi(`/api/moodly/journals/${encodeURIComponent(entry.id)}`, {
        method: "PATCH",
        body: {
          mood_entry_id: entry.mood_entry_id || null,
          title: entry.title,
          content: entry.content,
          tags: entry.tags || [],
          is_pinned: !entry.is_pinned,
        },
      });
      setJournals((items) => [result.journal, ...items.filter((item) => item.id !== result.journal.id)]);
    } catch (error) {
      showMessage(`Could not update pin: ${error.message}`);
    }
  }

  async function deleteJournalEntry(entry) {
    if (!window.confirm("Delete this journal entry? This can’t be undone.")) return false;
    if (!useRemote) {
      showMessage("Sign in to delete this journal entry.");
      return false;
    }
    try {
      await requestMoodlyApi(`/api/moodly/journals/${encodeURIComponent(entry.id)}`, { method: "DELETE" });
    } catch (error) {
      showMessage(`This entry wasn’t deleted: ${error.message}`);
      return false;
    }

    setJournals((items) => items.filter((item) => item.id !== entry.id));
    showMessage("Journal entry deleted.", "success");
    return true;
  }

  async function saveProfile(values) {
    if (!useRemote) {
      showMessage("Sign in to save your profile.");
      return false;
    }
    const avatarUrl = String(values.avatar_url ?? profile?.avatar_url ?? "").trim();
    if (avatarUrl) {
      try {
        const parsedUrl = new URL(avatarUrl);
        if (!["http:", "https:"].includes(parsedUrl.protocol)) throw new Error("Use an http or https image address.");
      } catch {
        showMessage("Enter a valid http or https address for your profile picture.");
        return false;
      }
    }
    try {
      const body = { full_name: values.full_name.trim(), avatar_url: avatarUrl || null };
      if (values.reminder_enabled !== undefined) body.reminder_enabled = Boolean(values.reminder_enabled);
      if (values.reminder_time !== undefined) body.reminder_time = values.reminder_time;
      if (values.reminder_channel !== undefined) body.reminder_channel = values.reminder_channel;
      const result = await requestMoodlyApi("/api/moodly/profile", {
        method: "PUT",
        body,
      });
      setProfile(result.profile);
    } catch (error) {
      showMessage(`Your profile wasn’t updated: ${error.message}`);
      return false;
    }

    showMessage("Your profile has been saved.", "success");
    return true;
  }

  async function deleteAccount() {
    if (!useRemote) return false;
    try {
      await requestMoodlyApi("/api/moodly/account", { method: "DELETE" });
      await authSignOut({ redirect: false });
      setUser(null);
      setProfile(null);
      setMoods([]);
      setJournals([]);
      router.replace("/sign-in");
      return true;
    } catch (error) {
      showMessage(`Your account couldn’t be deleted: ${error.message}`);
      return false;
    }
  }

  async function signOut() {
    if (remoteConfigured) {
      try {
        await authSignOut({ redirect: false });
      } catch (error) {
        showMessage(`You couldn’t be signed out: ${error.message}`);
        return;
      }
      setUser(null);
      setProfile(null);
      setMoods([]);
      setJournals([]);
    }
    router.push("/");
  }

  async function handleSignIn(values) {
    if (!remoteConfigured) {
      showMessage("Account sign-in isn’t configured yet. Follow the setup instructions to connect Auth.js and PostgreSQL.");
      return false;
    }
    try {
      const result = await authSignIn("credentials", {
        email: values.email,
        password: values.password,
        redirect: false,
      });
      if (!result || result.error) {
        showMessage("We couldn’t sign you in. Check your email and password, then try again.");
        return false;
      }
    } catch {
      showMessage("We couldn’t reach the sign-in service. Please try again.");
      return false;
    }
    router.push("/dashboard");
    return true;
  }

  async function handleSignUp(values) {
    if (!remoteConfigured) {
      showMessage("Account creation isn’t configured yet. Follow the setup instructions to connect Auth.js and PostgreSQL.");
      return false;
    }
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: values.email,
          password: values.password,
          full_name: values.full_name.trim(),
        }),
        credentials: "same-origin",
      });
      const result = await response.json();
      if (!response.ok) {
        showMessage(result.error || "Your account couldn’t be created. Please try again.");
        return false;
      }

      const signInResult = await authSignIn("credentials", {
        email: values.email,
        password: values.password,
        redirect: false,
      });
      if (!signInResult || signInResult.error) {
        showMessage("Your account is ready. Please sign in to continue.", "success");
        router.push("/sign-in");
        return true;
      }
    } catch {
      showMessage("We couldn’t create your account right now. Please try again.");
      return false;
    }
    router.push("/dashboard");
    return true;
  }

  function toggleTheme() {
    const next = !darkMode;
    setDarkMode(next);
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, next ? "dark" : "light");
    } catch {
      showMessage("Your theme preference couldn’t be saved in this browser.");
    }
  }

  if (isAuthView) {
    return <views.AuthPage view={view} remoteConfigured={remoteConfigured} message={message} messageKind={messageKind} onSignIn={handleSignIn} onSignUp={handleSignUp} />;
  }

  function DashboardView({ fullName, moods, journals, onSaveMood, onMessage }) {
    const router = useRouter();
    const [dayIndex, setDayIndex] = useState(0);
    useEffect(() => {
      startTransition(() => setDayIndex(Math.floor(Date.now() / 86400000)));
    }, []);
    const week = getWeekEntries(moods);
    const weeklyEntries = moods.filter((entry) => {
      const date = new Date(`${entry.entry_date}T12:00:00`);
      const start = new Date();
      start.setDate(start.getDate() - 6);
      start.setHours(0, 0, 0, 0);
      const end = new Date();
      end.setHours(23, 59, 59, 999);
      return date >= start && date <= end;
    });
    const mostCommon = getMostFrequentMood(weeklyEntries);
    const quote = QUOTES[dayIndex % QUOTES.length];
    const prompt = REFLECTION_PROMPTS[dayIndex % REFLECTION_PROMPTS.length];
    const todayKeyValue = localDateKey();
    const todayEntries = moods.filter((entry) => entry.entry_date === todayKeyValue);
    const todayEntry = todayEntries[0];
    const todayMood = todayEntry && getMood(todayEntry.mood);
    const streaks = calculateStreaks(moods);

    function chooseMood(moodId) {
      try {
        window.sessionStorage.setItem("moodly-checkin-draft", JSON.stringify({ mood: moodId }));
      } catch {
        onMessage("We couldn’t prepare a check-in in this browser. You can still start a fresh check-in.");
      }
      router.push("/check-in");
    }

    return (
      <>
        <div className="greeting-line">
          <div><h1>{greetingForHour()}, {fullName?.split(" ")[0] || "friend"} <span aria-hidden="true">☀️</span></h1><p>How are you feeling today?</p></div>
          <div className="today-date">{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</div>
        </div>
        <div className="dashboard-grid">
          <div className="dashboard-column">
            <section className="card mood-hero-card">
              <div className="mood-hero-copy">
                <div className="eyebrow"><span className="eyebrow-dot" /> Today’s little check-in</div>
                <h2>{todayMood ? `You’re feeling ${todayMood.label.toLowerCase()}` : "How are you feeling today?"}</h2>
                <p>{todayMood ? "Thanks for making a little space for yourself." : "There’s no right answer. Just notice what’s here."}</p>
                <Link className="button button-small" href="/check-in">{todayMood ? "Add another check-in" : "Check in now"}<ArrowRight size={13} /></Link>
                {todayEntries.length > 0 && (
                  <small style={{ display: "block", marginTop: 10, color: "var(--muted)", fontSize: 10 }}>
                    {todayEntries.length} {todayEntries.length === 1 ? "check-in" : "check-ins"} logged today
                  </small>
                )}
              </div>
              <span className="mood-hero-emoji" aria-hidden="true">{todayMood?.emoji || "🌤️"}</span>
            </section>

            <section className="card">
              <div className="card-title"><div><h2>Find the feeling that fits</h2><p>You can always change your mind.</p></div><Heart size={17} color="#aa91e5" /></div>
              <div className="mood-picks">
                {MOODS.map((mood) => (
                  <button className={`mood-pick${todayEntry?.mood === mood.id ? " selected" : ""}`} key={mood.id} onClick={() => chooseMood(mood.id)} aria-label={`Start a ${mood.label.toLowerCase()} mood check-in`}>
                    <span>{mood.emoji}</span><small>{mood.label}</small>
                  </button>
                ))}
              </div>
            </section>

            <section className="card">
              <div className="card-title"><div><h2>Your week, at a glance</h2><p>Just your check-ins, one day at a time.</p></div><Link className="button button-quiet" href="/insights">See patterns <ArrowRight size={13} /></Link></div>
              <WeeklyMoodChart moods={moods} />
            </section>

            <section className="card">
              <div className="card-title"><div><h2>Recent journal notes</h2><p>Little moments worth keeping.</p></div><Link className="button button-quiet" href="/journal">View all <ArrowRight size={13} /></Link></div>
              {journals.length ? (
                <div className="journal-list">
                  {journals.slice(0, 3).map((entry) => {
                    const attachedMood = moods.find((mood) => mood.id === entry.mood_entry_id);
                    return <article className="journal-row" key={entry.id}>
                      <span className="journal-mood" style={{ background: getMood(attachedMood?.mood)?.color || "#f1edfc" }}>{getMood(attachedMood?.mood)?.emoji || "📝"}</span>
                      <div className="journal-row-body"><strong>{entry.title}</strong><p>{entry.content}</p></div>
                      <time>{formatDate((entry.created_at || "").slice(0, 10), { month: "short", day: "numeric" })}</time>
                    </article>;
                  })}
                </div>
              ) : <EmptyState emoji="📖" title="Every story starts with a thought" detail="Save a note about your day and it’ll find a home here." action="Write a little" href="/journal" />}
            </section>
          </div>

          <aside className="dashboard-column">
            <section className="card prompt-card">
              <span className="prompt-decoration" aria-hidden="true">☁️</span>
              <div className="eyebrow">A little reflection</div>
              <div className="prompt-question">{prompt}</div>
              <div className="prompt-note">No need to write it down. Just take a moment for you.</div>
              <Link href="/journal" className="button button-quiet" style={{ marginTop: 16 }}>Write about it <ArrowRight size={13} /></Link>
            </section>

            <section className="card quote-card">
              <div className="eyebrow"><Sparkles size={13} /> A gentle thought</div>
              <p className="quote-copy">“{quote}”</p>
              <div className="quote-author">A little reminder from Moodly</div>
            </section>

            <section className="card insight-card">
              <div className="row-between"><div className="insight-icon"><TrendingUp size={17} /></div><Link className="button button-quiet" href="/insights">Details <ArrowRight size={13} /></Link></div>
              {mostCommon ? <>
                <div className="insight-copy">You recorded {mostCommon.mood.label} {mostCommon.count} {mostCommon.count === 1 ? "time" : "times"} in the last 7 days.</div>
                <div className="insight-foot">A simple reflection from your own check-ins. There’s no right or wrong pattern.</div>
              </> : <>
                <div className="insight-copy">Your insights will grow from your own check-ins.</div>
                <div className="insight-foot">There’s nothing to measure until you’re ready to begin.</div>
              </>}
            </section>

            <section className="card">
              <div className="card-title"><div><h2>This week</h2><p>Seven little opportunities to notice.</p></div><CalendarDays size={17} color="#aa91e5" /></div>
              <div className="streak-banner">
                <Flame size={15} />
                <strong>{streaks.current} {streaks.current === 1 ? "day" : "days"} streak</strong>
                <span>Best: {streaks.longest}</span>
              </div>
              <div className="week-labels" style={{ marginTop: 14 }}>
                {week.map((day) => <span key={day.date}><b>{day.emoji || "·"}</b>{day.day}</span>)}
              </div>
              <div style={{ marginTop: 17, color: "#8f8999", fontSize: 10 }}>
                {weeklyEntries.length ? `${weeklyEntries.length} ${weeklyEntries.length === 1 ? "check-in" : "check-ins"} this week` : "A new week is a fresh start."}
              </div>
            </section>
          </aside>
        </div>
      </>
    );
  }

  function getMostFrequentMood(entries) {
    if (!entries.length) return null;
    const counts = entries.reduce((result, entry) => {
      result[entry.mood] = (result[entry.mood] || 0) + 1;
      return result;
    }, {});
    const moodId = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    return { mood: getMood(moodId), count: counts[moodId] };
  }

  function CheckInView({ existing, onSaveMood, onMessage }) {
    const [step, setStep] = useState(0);
    const [selectedMood, setSelectedMood] = useState("");
    const [label, setLabel] = useState(() => {
      const hour = new Date().getHours();
      if (hour < 12) return "Morning";
      if (hour < 17) return "Afternoon";
      if (hour < 21) return "Evening";
      return "Night";
    });
    const [intensity, setIntensity] = useState(3);
    const [emotions, setEmotions] = useState([]);
    const [reflection, setReflection] = useState("");
    const [journalTitle, setJournalTitle] = useState("");
    const [journalContent, setJournalContent] = useState("");
    const [saving, setSaving] = useState(false);
    const [complete, setComplete] = useState(false);

    useEffect(() => {
      try {
        const draft = JSON.parse(window.sessionStorage.getItem("moodly-checkin-draft") || "null");
        if (draft?.mood) setSelectedMood(draft.mood);
        window.sessionStorage.removeItem("moodly-checkin-draft");
      } catch {
        onMessage("We couldn’t restore a draft selection. You can choose your mood below.");
      }
    }, [onMessage]);

    function toggleEmotion(emotion) {
      setEmotions((current) => current.includes(emotion) ? current.filter((value) => value !== emotion) : [...current, emotion]);
    }

    async function handleSave() {
      if (!selectedMood) {
        setStep(0);
        onMessage("Choose the mood that feels closest before saving.");
        return;
      }
      setSaving(true);
      const saved = await onSaveMood({ mood: selectedMood, intensity, emotions, reflection, label, journalTitle, journalContent });
      setSaving(false);
      if (saved) setComplete(true);
    }

    const stepTitles = ["Choose a mood", "Find the intensity", "Add any extra feelings", "What’s behind it?", "A note, if you like"];
    return (
      <div className="checkin-layout">
        <div className="page-heading"><h1>A moment for you</h1><p>A check-in can be simple. Take it one step at a time.</p></div>
        <section className="card">
          {complete ? <div className="success-panel">
            <div className="success-emoji" aria-hidden="true">{getMood(selectedMood)?.emoji || "💜"}</div>
            <h2>Your feelings have a place here. 💜</h2>
            <p>Thank you for taking a moment to notice what’s here.</p>
            <div className="button-row" style={{ justifyContent: "center" }}>
              <Link className="button" href="/dashboard">Back to my day <ArrowRight size={14} /></Link>
              <Link className="button button-secondary" href="/journal">Visit my journal</Link>
            </div>
          </div> : <>
            <div className="checkin-progress" aria-label={`Step ${step + 1} of 5`}>{stepTitles.map((title, index) => <span className={index <= step ? "active" : ""} key={title} />)}</div>
            <div className="checkin-step">
              <div className="eyebrow">Step {step + 1} of 5 · {stepTitles[step]}</div>
              {step === 0 && <>
                <h2>How are you feeling right now?</h2><p>Pick the feeling that feels closest. You can check in as many times a day as you like.</p>
                <div className="tag-list" style={{ marginBottom: 16 }}>
                  {CHECK_IN_LABELS.map((option) => (
                    <button type="button" className={`tag${label === option ? " selected" : ""}`} key={option} onClick={() => setLabel(option)} aria-pressed={label === option}>
                      {option}
                    </button>
                  ))}
                </div>
                <div className="mood-grid">{MOODS.map((mood) => <button key={mood.id} className={`mood-tile${selectedMood === mood.id ? " selected" : ""}`} onClick={() => setSelectedMood(mood.id)} aria-pressed={selectedMood === mood.id}><span>{mood.emoji}</span><div><strong>{mood.label}</strong><small>{selectedMood === mood.id ? "That feels right" : "Choose this feeling"}</small></div></button>)}</div>
              </>}
              {step === 1 && <>
                <h2>How strong does it feel?</h2><p>There’s no scale you have to get right. Choose what feels about right.</p>
                <div className="intensity-row" role="group" aria-label="Mood intensity">
                  {[1, 2, 3, 4, 5].map((value) => <button key={value} className={`intensity-button${intensity === value ? " selected" : ""}`} onClick={() => setIntensity(value)} aria-pressed={intensity === value}>{value}</button>)}
                </div>
                <div className="intensity-hint">{INTENSITY_TEXT[intensity - 1]}</div>
                <div style={{ textAlign: "center", fontSize: 45, marginTop: 27 }} aria-hidden="true">{getMood(selectedMood)?.emoji || "🌱"}</div>
              </>}
              {step === 2 && <>
                <h2>Anything else mixed in?</h2><p>Feel free to choose a few, or skip this step entirely.</p>
                <div className="tag-list">{EMOTIONS.map((emotion) => <button type="button" className={`tag${emotions.includes(emotion) ? " selected" : ""}`} key={emotion} onClick={() => toggleEmotion(emotion)} aria-pressed={emotions.includes(emotion)}>{emotions.includes(emotion) && <Check size={12} />} {emotion}</button>)}</div>
                <div style={{ marginTop: 34, color: "#9891a1", fontSize: 10 }}>Pick as many or as few as you like.</div>
              </>}
              {step === 3 && <>
                <h2>What made you feel this way?</h2><p>A word, a sentence, or nothing at all. This is just for you.</p>
                <div className="field"><label htmlFor="mood-reflection">A little reflection <span style={{ color: "#a19aaa", fontWeight: 400 }}>· optional</span></label><textarea id="mood-reflection" value={reflection} onChange={(event) => setReflection(event.target.value)} placeholder="Take a breath and write whatever comes to mind…" maxLength={1500} /></div>
                <div style={{ marginTop: 8, color: "#9891a1", textAlign: "right", fontSize: 9 }}>{reflection.length}/1500</div>
              </>}
              {step === 4 && <>
                <h2>Would you like to keep a note?</h2><p>Your journal is a place for the details you want to remember. This part is optional.</p>
                <div className="form-stack">
                  <div className="field"><label htmlFor="checkin-title">A title</label><input id="checkin-title" value={journalTitle} onChange={(event) => setJournalTitle(event.target.value)} placeholder="A small moment…" maxLength={90} /></div>
                  <div className="field"><label htmlFor="checkin-journal">A few words</label><textarea id="checkin-journal" value={journalContent} onChange={(event) => setJournalContent(event.target.value)} placeholder="What would you like to remember?" maxLength={5000} /></div>
                </div>
              </>}
            </div>
            <div className={`step-footer${step === 0 ? " step-footer-end" : ""}`}>
              {step > 0 && <button className="button button-secondary button-small" onClick={() => setStep((value) => value - 1)}><ArrowLeft size={13} />Back</button>}
              {step < 4 ? <button className="button button-small" onClick={() => step === 0 && !selectedMood ? onMessage("Choose the mood that feels closest to continue.") : setStep((value) => value + 1)}>Continue <ArrowRight size={13} /></button>
                : <button className="button button-small" disabled={saving} onClick={handleSave}>{saving ? "Saving…" : existing ? "Add check-in" : "Save my check-in"}<Heart size={13} /></button>}
            </div>
          </>}
        </section>
      </div>
    );
  }

  function JournalView({ journals, moods, onSave, onDelete, onTogglePin, onMessage }) {
    const [query, setQuery] = useState("");
    const [filterMood, setFilterMood] = useState("all");
    const [filterTag, setFilterTag] = useState("all");
    const [onlyPinned, setOnlyPinned] = useState(false);
    const [editing, setEditing] = useState(null);
    const [saving, setSaving] = useState(false);
    const allTags = [...new Set(journals.flatMap((entry) => entry.tags || []))].sort();
    const filtered = journals.filter((entry) => {
      const attachedMood = moods.find((mood) => mood.id === entry.mood_entry_id);
      const matchesText = `${entry.title} ${entry.content} ${(entry.tags || []).join(" ")}`.toLowerCase().includes(query.trim().toLowerCase());
      const matchesMood = filterMood === "all" || attachedMood?.mood === filterMood;
      const matchesTag = filterTag === "all" || (entry.tags || []).includes(filterTag);
      const matchesPin = !onlyPinned || Boolean(entry.is_pinned);
      return matchesText && matchesMood && matchesTag && matchesPin;
    });

    function openNewEntry(promptText = "") {
      setEditing({ title: promptText, content: "", mood_entry_id: "", tagsText: "", is_pinned: false });
    }

    function openEditEntry(entry) {
      setEditing({ ...entry, tagsText: (entry.tags || []).join(", ") });
    }

    async function submitEntry(event) {
      event.preventDefault();
      const formData = new FormData(event.currentTarget);
      const title = String(formData.get("title") || "").trim();
      const content = String(formData.get("content") || "").trim();
      if (!title || !content) {
        onMessage("Add a title and a few words before saving your journal entry.");
        return;
      }
      setSaving(true);
      const saved = await onSave({
        title,
        content,
        mood_entry_id: String(formData.get("mood_entry_id") || "") || null,
        tags: String(formData.get("tags") || ""),
        is_pinned: formData.get("is_pinned") === "on",
      }, editing?.id);
      setSaving(false);
      if (saved) setEditing(null);
    }

    return (
      <>
        <div className="page-heading row-between">
          <div><h1>Your journal</h1><p>A place for the moments, thoughts, and feelings you want to keep.</p></div>
          <button className="button button-small" onClick={() => openNewEntry()}><Plus size={14} />New entry</button>
        </div>
        <div className="journal-toolbar">
          <div className="search-wrap"><Search size={16} /><input className="search-input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search your journal…" aria-label="Search journal entries" /></div>
          <select className="journal-filter" value={filterMood} onChange={(event) => setFilterMood(event.target.value)} aria-label="Filter by mood">
            <option value="all">All moods</option>
            {MOODS.map((mood) => <option value={mood.id} key={mood.id}>{mood.emoji} {mood.label}</option>)}
          </select>
          {allTags.length > 0 && (
            <select className="journal-filter" value={filterTag} onChange={(event) => setFilterTag(event.target.value)} aria-label="Filter by tag">
              <option value="all">All tags</option>
              {allTags.map((tag) => <option value={tag} key={tag}>#{tag}</option>)}
            </select>
          )}
          <button type="button" className={`button button-small${onlyPinned ? "" : " button-secondary"}`} onClick={() => setOnlyPinned((value) => !value)} aria-pressed={onlyPinned}>
            <Pin size={13} />Pinned
          </button>
        </div>
        {filtered.length ? <div className="journal-cards">
          {filtered.map((entry) => {
            const attachedMood = moods.find((mood) => mood.id === entry.mood_entry_id);
            const mood = getMood(attachedMood?.mood);
            return <article className={`journal-card${entry.is_pinned ? " pinned" : ""}`} key={entry.id}>
              <div className="journal-card-head">
                <div>
                  <h3>{entry.is_pinned && <Pin size={13} className="pin-indicator" aria-label="Pinned" />} {entry.title}</h3>
                  <time>{new Date(entry.created_at).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</time>
                </div>
                <div className="journal-actions">
                  <button className={`icon-button${entry.is_pinned ? " active-pin" : ""}`} aria-label={entry.is_pinned ? `Unpin ${entry.title}` : `Pin ${entry.title}`} aria-pressed={Boolean(entry.is_pinned)} onClick={() => onTogglePin(entry)}><Pin size={15} /></button>
                  <button className="icon-button" aria-label={`Edit ${entry.title}`} onClick={() => openEditEntry(entry)}><Pencil size={15} /></button>
                  <button className="icon-button" aria-label={`Delete ${entry.title}`} onClick={() => onDelete(entry)}><Trash2 size={15} /></button>
                </div>
              </div>
              <p>{entry.content}</p>
              {!!entry.tags?.length && (
                <div className="tag-list" style={{ marginBottom: 12 }}>
                  {entry.tags.map((tag) => (
                    <button type="button" className="tag journal-tag-chip" key={tag} onClick={() => setFilterTag(tag)}>#{tag}</button>
                  ))}
                </div>
              )}
              <div className="journal-card-foot">{mood ? <MoodBadge moodId={mood.id} /> : <span className="quote-author">A note for yourself</span>}<span className="quote-author">{entry.content.length} characters</span></div>
            </article>;
          })}
        </div> : journals.length ? <section className="card"><EmptyState emoji="🔎" title="No notes found" detail="Try a different search, tag, or mood filter. Your entries are still right here." /></section>
          : <section className="card"><EmptyState emoji="📖" title="Every story starts with a thought" detail="Your journal is a private place to gather the little things you want to remember." action="Write your first entry" onAction={() => openNewEntry()} /></section>}

        {editing && <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setEditing(null)}>
          <section className="modal-panel" role="dialog" aria-modal="true" aria-labelledby="journal-modal-title">
            <div className="row-between"><h2 id="journal-modal-title">{editing.id ? "Edit your entry" : "A new journal entry"}</h2><button className="icon-button" onClick={() => setEditing(null)} aria-label="Close dialog"><X size={18} /></button></div>
            <p>These words are yours. Take as much or as little space as you need.</p>
            {!editing.id && (
              <div className="prompt-picker">
                <span className="prompt-picker-label"><Sparkles size={12} /> Need a prompt?</span>
                <div className="tag-list">
                  {REFLECTION_PROMPTS.map((prompt) => (
                    <button type="button" className={`tag${editing.title === prompt ? " selected" : ""}`} key={prompt} onClick={() => setEditing((current) => ({ ...current, title: prompt }))}>
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <form className="form-stack" key={`${editing.id || "new"}-${editing.title}`} onSubmit={submitEntry}>
              <div className="field"><label htmlFor="journal-title">Title</label><input id="journal-title" name="title" defaultValue={editing.title} placeholder="A small moment…" maxLength={90} required /></div>
              <div className="field"><label htmlFor="journal-content">Your thoughts</label><textarea id="journal-content" name="content" defaultValue={editing.content} placeholder="Start anywhere…" maxLength={5000} required /></div>
              <div className="field"><label htmlFor="journal-tags">Tags <span style={{ color: "#a19aaa", fontWeight: 400 }}>· comma-separated, optional</span></label><input id="journal-tags" name="tags" defaultValue={editing.tagsText || ""} placeholder="gratitude, work, rest" maxLength={200} /></div>
              <div className="field"><label htmlFor="journal-mood">Mood, if you’d like to remember it</label><select id="journal-mood" name="mood_entry_id" defaultValue={editing.mood_entry_id || ""}><option value="">No mood attached</option>{moods.map((entry) => <option value={entry.id} key={entry.id}>{getMood(entry.mood)?.emoji} {formatDate(entry.entry_date, { month: "short", day: "numeric", year: "numeric" })}{entry.label ? ` (${entry.label})` : ""} · {getMood(entry.mood)?.label}</option>)}</select></div>
              <label className="pin-checkbox"><input type="checkbox" name="is_pinned" defaultChecked={Boolean(editing.is_pinned)} /> <Pin size={13} /> Pin this entry as a favorite</label>
              <div className="step-footer"><button type="button" className="button button-secondary button-small" onClick={() => setEditing(null)}>Cancel</button><button type="submit" className="button button-small" disabled={saving}>{saving ? "Saving…" : "Save entry"}<Check size={14} /></button></div>
            </form>
          </section>
        </div>}
      </>
    );
  }

  function CalendarView({ moods, journals }) {
    const today = new Date();
    const [month, setMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
    const [selectedDate, setSelectedDate] = useState(localDateKey());
    const year = month.getFullYear();
    const monthIndex = month.getMonth();
    const firstWeekday = new Date(year, monthIndex, 1).getDay();
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const gridDays = Array.from({ length: Math.ceil((firstWeekday + daysInMonth) / 7) * 7 }, (_, index) => {
      const day = index - firstWeekday + 1;
      const date = new Date(year, monthIndex, day);
      return { day: date.getDate(), date, inMonth: day > 0 && day <= daysInMonth, key: localDateKey(date) };
    });
    const selectedMoods = moods.filter((entry) => entry.entry_date === selectedDate);
    const selectedMood = selectedMoods[0];
    const selectedMoodIds = new Set(selectedMoods.map((entry) => entry.id));
    const selectedJournal = journals.filter((entry) => selectedMoodIds.has(entry.mood_entry_id));
    const monthEntries = moods.filter((entry) => entry.entry_date.startsWith(`${year}-${String(monthIndex + 1).padStart(2, "0")}-`));
    const mostCommon = getMostFrequentMood(monthEntries);
    const averageIntensity = monthEntries.length ? (monthEntries.reduce((sum, entry) => sum + Number(entry.intensity || 0), 0) / monthEntries.length).toFixed(1) : "—";

    function changeMonth(amount) {
      setMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
    }

    return (
      <>
        <div className="page-heading"><h1>Your mood calendar</h1><p>A gentle look back at the days you checked in with yourself.</p></div>
        <section className="card calendar-card">
          <div className="calendar-head">
            <h2>{month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h2>
            <div className="month-control">
              <button className="button-icon" aria-label="Previous month" onClick={() => changeMonth(-1)}><ChevronLeft size={17} /></button>
              <button className="button button-secondary button-small" onClick={() => setMonth(new Date(today.getFullYear(), today.getMonth(), 1))}>Today</button>
              <button className="button-icon" aria-label="Next month" onClick={() => changeMonth(1)}><ChevronRight size={17} /></button>
            </div>
          </div>
          <div className="calendar-grid" aria-label={month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}>
            {WEEKDAYS.map((day) => <div className="calendar-weekday" key={day}>{day}</div>)}
            {gridDays.map((item, index) => {
              const entry = moods.find((mood) => mood.entry_date === item.key);
              const mood = entry && getMood(entry.mood);
              const future = item.key > localDateKey();
              const todayClass = item.key === localDateKey() ? " today" : "";
              const selectedClass = item.key === selectedDate ? " selected" : "";
              return <button aria-label={`${item.key}${mood ? `, ${mood.label}` : ""}${future ? ", future" : ""}`} aria-pressed={selectedDate === item.key} className={`calendar-day${!item.inMonth ? " outside" : ""}${future ? " future" : ""}${todayClass}${selectedClass}`} key={`${item.key}-${index}`} onClick={() => item.inMonth && setSelectedDate(item.key)}>
                <b>{item.day}</b><span>{mood?.emoji || ""}</span>{mood && <small>{mood.label}</small>}
              </button>;
            })}
          </div>
          <div className="calendar-summary">
            <div className="stat-mini"><span>Check-ins this month</span><strong>{monthEntries.length}</strong></div>
            <div className="stat-mini"><span>Most common</span><strong>{mostCommon ? `${mostCommon.mood.emoji} ${mostCommon.mood.label}` : "—"}</strong></div>
            <div className="stat-mini"><span>Average intensity</span><strong>{averageIntensity}</strong></div>
          </div>
        </section>
        <section className="card" style={{ marginTop: 16 }}>
          <div className="card-title"><div><h2>{formatDate(selectedDate, { weekday: "long", month: "long", day: "numeric" })}</h2><p>{selectedMoods.length ? `${selectedMoods.length} ${selectedMoods.length === 1 ? "check-in" : "check-ins"} saved for this day.` : "No check-in saved for this day."}</p></div>{selectedMood && <MoodBadge moodId={selectedMood.mood} />}</div>
          {selectedMoods.length ? <div style={{ marginTop: 18, display: "grid", gap: 14 }}>
            {selectedMoods.map((entry) => (
              <div key={entry.id} style={{ padding: 14, borderRadius: 13, background: "#faf8fd" }}>
                <div className="row-between" style={{ marginBottom: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <MoodBadge moodId={entry.mood} />
                    {entry.label && <span className="quote-author">{entry.label}</span>}
                  </div>
                  <small className="quote-author">{new Date(entry.created_at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })} · Intensity {entry.intensity}/5</small>
                </div>
                <p style={{ margin: 0, fontSize: 12, color: "#655e70", lineHeight: 1.8 }}>{entry.reflection || "You left this reflection open-ended."}</p>
                {!!entry.emotions?.length && <div className="tag-list" style={{ marginTop: 10 }}>{entry.emotions.map((emotion) => <span className="tag selected" key={emotion}>{emotion}</span>)}</div>}
              </div>
            ))}
            {selectedJournal.map((entry) => <div key={entry.id} style={{ padding: 14, borderRadius: 13, background: "#f5f1fc" }}><strong style={{ fontSize: 11 }}>{entry.title}</strong><p style={{ margin: "6px 0 0", color: "#77718a", fontSize: 10, lineHeight: 1.7 }}>{entry.content}</p></div>)}
          </div> : <div style={{ marginTop: 15 }}><Link href="/check-in" className="button button-secondary button-small">Check in today <ArrowRight size={13} /></Link></div>}
        </section>
      </>
    );
  }

  function InsightsView({ moods }) {
    const total = moods.length;
    const mostCommon = getMostFrequentMood(moods);
    const averageIntensity = total
      ? (moods.reduce((sum, entry) => sum + Number(entry.intensity || 0), 0) / total).toFixed(1)
      : "—";
    const distribution = MOODS.map((mood) => ({
      ...mood,
      count: moods.filter((entry) => entry.mood === mood.id).length,
    }));
    const today = new Date();
    const monthly = Array.from({ length: 6 }, (_, index) => {
      const date = new Date(today.getFullYear(), today.getMonth() - (5 - index), 1);
      const prefix = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-`;
      const count = moods.filter((entry) => entry.entry_date.startsWith(prefix)).length;
      return { month: date.toLocaleDateString(undefined, { month: "short" }), count };
    });
    const byDate = new Set(moods.map((entry) => entry.entry_date));
    const start = new Date();
    if (!byDate.has(localDateKey(start))) start.setDate(start.getDate() - 1);
    let streak = 0;
    while (byDate.has(localDateKey(start))) {
      streak += 1;
      start.setDate(start.getDate() - 1);
    }
    const currentWeek = getWeekEntries(moods);

    return (
      <>
        <div className="page-heading"><h1>Your patterns, gently</h1><p>These simple reflections are based on the check-ins you’ve saved. Nothing here is a diagnosis.</p></div>
        <div className="analytics-grid">
          <div className="stat-card"><span>Total check-ins</span><strong>{total}</strong><small>Every check-in is yours to keep</small></div>
          <div className="stat-card"><span>Most frequent mood</span><strong>{mostCommon ? `${mostCommon.mood.emoji} ${mostCommon.mood.label}` : "—"}</strong><small>{mostCommon ? `${mostCommon.count} of your saved check-ins` : "There’s no data yet"}</small></div>
          <div className="stat-card"><span>Average intensity</span><strong>{averageIntensity}</strong><small>{total ? "Out of 5 · from your own entries" : "Based on your saved check-ins"}</small></div>
          <div className="stat-card"><span>Check-in streak</span><strong>{streak} {streak === 1 ? "day" : "days"}</strong><small>{streak ? "A rhythm you’re building" : "Whenever you feel like checking in"}</small></div>
          <div className="stat-card"><span>This week</span><strong>{currentWeek.reduce((sum, item) => sum + item.count, 0)}</strong><small>Check-ins in the last seven days</small></div>
          <div className="stat-card"><span>Moods you’ve noticed</span><strong>{distribution.filter((item) => item.count > 0).length} / {MOODS.length}</strong><small>Every feeling is welcome here</small></div>
        </div>
        {total ? <div className="analytics-charts">
          <section className="card chart-panel">
            <div className="card-title"><div><h2>Your recent mood rhythm</h2><p>Check-ins saved over the last seven days.</p></div><LineChart size={17} color="#9277d0" /></div>
            <div className="chart-area">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={currentWeek} margin={{ top: 12, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke="#f0edf3" strokeDasharray="3 5" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: "#9993a2", fontSize: 9 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 6]} ticks={[1, 2, 3, 4, 5]} tick={{ fill: "#9993a2", fontSize: 9 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #eeeaf2", fontSize: 10 }} />
                  <Line type="monotone" dataKey="score" name="Mood score" stroke="#a78bfa" strokeWidth={3} connectNulls={false} dot={{ r: 5, fill: "#a78bfa", stroke: "white", strokeWidth: 2 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
          <section className="card chart-panel">
            <div className="card-title"><div><h2>Your mood mix</h2><p>How often each mood appears in your entries.</p></div><Sparkles size={17} color="#9277d0" /></div>
            <div className="chart-area" style={{ height: 190 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={distribution.filter((item) => item.count)} dataKey="count" nameKey="label" innerRadius={52} outerRadius={78} paddingAngle={4} stroke="none">
                    {distribution.filter((item) => item.count).map((item) => <Cell key={item.id} fill={CHART_COLORS[MOODS.findIndex((mood) => mood.id === item.id)]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #eeeaf2", fontSize: 10 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="distribution-list">
              {distribution.filter((item) => item.count).map((item) => (
                <div className="distribution-row" key={item.id}><span>{item.emoji}</span><span>{item.label}</span><div className="distribution-track"><i style={{ width: `${Math.max(8, item.count / total * 100)}%`, background: CHART_COLORS[MOODS.findIndex((mood) => mood.id === item.id)] }} /></div><b>{item.count}</b></div>
              ))}
            </div>
          </section>
          <section className="card chart-panel" style={{ gridColumn: "1 / -1" }}>
            <div className="card-title"><div><h2>Your check-ins over time</h2><p>A monthly count of the entries you’ve saved.</p></div><BarChart3 size={17} color="#9277d0" /></div>
            <div className="chart-area">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthly} margin={{ top: 12, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke="#f0edf3" strokeDasharray="3 5" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: "#9993a2", fontSize: 9 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: "#9993a2", fontSize: 9 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #eeeaf2", fontSize: 10 }} />
                  <Bar dataKey="count" name="Check-ins" fill="#b09ae8" radius={[7, 7, 2, 2]} maxBarSize={38} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div> : <section className="card"><EmptyState emoji="🌱" title="Your story starts when you’re ready" detail="Check in with yourself to begin collecting your own patterns. Until then, there’s nothing to guess or fill in." action="Make a check-in" href="/check-in" /></section>}
      </>
    );
  }

  function SettingsView({ profile, user, darkMode, onThemeChange, onSave, onDeleteAccount, onSignOut }) {
    const [saving, setSaving] = useState(false);
    const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url || "");
    const [uploading, setUploading] = useState(false);
    const [uploadError, setUploadError] = useState("");
    const [reminderEnabled, setReminderEnabled] = useState(Boolean(profile?.reminder_enabled));
    const [reminderTime, setReminderTime] = useState(profile?.reminder_time || "20:00");
    const [reminderChannel, setReminderChannel] = useState(profile?.reminder_channel || "push");
    const [verifyMessage, setVerifyMessage] = useState("");
    const [devVerifyUrl, setDevVerifyUrl] = useState("");
    const [sendingVerify, setSendingVerify] = useState(false);
    const [deleting, setDeleting] = useState(false);

    async function resendVerification() {
      setSendingVerify(true);
      setVerifyMessage("");
      setDevVerifyUrl("");
      try {
        const result = await requestMoodlyApi("/api/auth/resend-verification", { method: "POST" });
        setVerifyMessage(result.message);
        if (result.dev_verify_url) setDevVerifyUrl(result.dev_verify_url);
      } catch (error) {
        setVerifyMessage(error.message);
      } finally {
        setSendingVerify(false);
      }
    }

    async function saveReminderPreferences(event) {
      event.preventDefault();
      if (reminderEnabled && reminderChannel !== "email" && typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
        await Notification.requestPermission().catch(() => {});
      }
      setSaving(true);
      await onSave({
        full_name: profile?.full_name || user?.name || "Friend",
        avatar_url: avatarUrl || null,
        reminder_enabled: reminderEnabled,
        reminder_time: reminderTime,
        reminder_channel: reminderChannel,
      });
      setSaving(false);
    }

    async function handleDeleteAccount() {
      if (!window.confirm("Permanently delete your Moodly account and all your check-ins and journal entries? This cannot be undone.")) return;
      setDeleting(true);
      await onDeleteAccount();
      setDeleting(false);
    }

    async function uploadAvatar(event) {
      const input = event.currentTarget;
      const file = input.files?.[0];
      input.value = "";
      if (!file) return;

      const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/avif"];
      if (!allowedTypes.includes(file.type) || file.size > 5 * 1024 * 1024) {
        setUploadError("Choose a JPEG, PNG, WebP, or AVIF image smaller than 5 MB.");
        return;
      }

      setUploading(true);
      setUploadError("");
      const uploadForm = new FormData();
      uploadForm.set("file", file);
      try {
        const response = await fetch("/api/uploads/avatar", {
          method: "POST",
          body: uploadForm,
          credentials: "same-origin",
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "The image couldn’t be uploaded.");
        setAvatarUrl(result.avatar_url);
      } catch (error) {
        setUploadError(error.message);
      } finally {
        setUploading(false);
      }
    }

    async function submitProfile(event) {
      event.preventDefault();
      const formData = new FormData(event.currentTarget);
      const name = formData.get("full_name");
      if (!String(name || "").trim()) return;
      setSaving(true);
      await onSave({ full_name: String(name), avatar_url: String(formData.get("avatar_url") || "") });
      setSaving(false);
    }

    return (
      <>
        <div className="page-heading"><h1>Your settings</h1><p>Make this little space feel like yours.</p></div>
        <div className="settings-layout">
          <div className="dashboard-column">
            <section className="card settings-card">
              <h2>Your profile</h2><p>A few details to make Moodly feel a little more personal.</p>
              <div className="settings-avatar"><ProfileAvatar name={profile?.full_name || user?.email} avatarUrl={avatarUrl} size={53} /><div><strong>{profile?.full_name || "Your little space"}</strong><small>{user?.email || "Private Moodly account"}</small></div></div>
              <form className="form-stack" onSubmit={submitProfile}>
                <div className="field"><label htmlFor="settings-name">Your name</label><input id="settings-name" name="full_name" defaultValue={profile?.full_name || ""} placeholder="What should we call you?" maxLength={70} required /></div>
                <div className="field">
                  <label htmlFor="settings-avatar-file">Choose a profile photo from your device</label>
                  <input id="settings-avatar-file" className="avatar-upload-input" type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={uploadAvatar} disabled={uploading} />
                  <small>JPEG, PNG, WebP, or AVIF · Up to 5 MB · Uploaded with Uploadcare.</small>
                  <input type="hidden" name="avatar_url" value={avatarUrl} />
                  {uploading && <small role="status">Uploading your photo…</small>}
                  {uploadError && <small className="avatar-upload-error" role="alert">{uploadError}</small>}
                  {avatarUrl && <button className="button button-secondary button-small avatar-remove-button" type="button" onClick={() => setAvatarUrl("")}>Remove photo</button>}
                </div>
                {user && <div className="field"><label htmlFor="settings-email">Email address</label><input id="settings-email" value={user.email || ""} readOnly /></div>}
                <div><button className="button button-small" disabled={saving || uploading}>{saving ? "Saving…" : "Save changes"}<Check size={14} /></button></div>
              </form>
            </section>
            <section className="card settings-card">
              <h2>Make yourself at home</h2><p>Choose the look that feels kindest on your eyes.</p>
              <div className="setting-row"><div><strong>{darkMode ? "Evening quiet" : "Soft daylight"}</strong><small>Switch between a light and a low-light color theme.</small></div><button className={`switch${darkMode ? " on" : ""}`} role="switch" aria-checked={darkMode} aria-label="Toggle dark theme" onClick={onThemeChange} /></div>
            </section>
            <section className="card settings-card">
              <h2><Bell size={16} style={{ verticalAlign: "middle", marginRight: 6 }} />Gentle daily reminders</h2>
              <p>A soft nudge at the time that suits you best.</p>
              <form className="form-stack" onSubmit={saveReminderPreferences}>
                <div className="setting-row">
                  <div><strong>Enable daily reminder</strong><small>Only reminds you if you haven’t checked in today.</small></div>
                  <button type="button" className={`switch${reminderEnabled ? " on" : ""}`} role="switch" aria-checked={reminderEnabled} aria-label="Toggle daily reminder" onClick={() => setReminderEnabled((value) => !value)} />
                </div>
                <div className="field"><label htmlFor="reminder-time">Preferred time</label><input id="reminder-time" type="time" value={reminderTime} onChange={(event) => setReminderTime(event.target.value)} /></div>
                <div className="field">
                  <label htmlFor="reminder-channel">Reminder channel</label>
                  <select id="reminder-channel" value={reminderChannel} onChange={(event) => setReminderChannel(event.target.value)}>
                    <option value="push">Browser notification</option>
                    <option value="email">Email (when mail provider is configured)</option>
                    <option value="both">Both browser &amp; email</option>
                  </select>
                </div>
                <div><button className="button button-small" disabled={saving}>{saving ? "Saving…" : "Save reminder settings"}<Check size={14} /></button></div>
              </form>
            </section>
          </div>
          <aside className="dashboard-column">
            <section className="card settings-card">
              <h2>Your privacy</h2>
              <p>Your account data is stored in your configured PostgreSQL database and accessed through your private Auth.js session.</p>
              <div className="setting-row">
                <div><strong>Email verification</strong><small>{profile?.email_verified ? "Your email address is verified." : "Verify your email to help keep your account secure."}</small></div>
                {profile?.email_verified ? <span className="mood-badge" style={{ background: "#ddf2e5", color: "#47795a" }}>Verified</span> : <button type="button" className="button button-secondary button-small" onClick={resendVerification} disabled={sendingVerify}>{sendingVerify ? "Sending…" : "Send link"}</button>}
              </div>
              {verifyMessage && <small style={{ display: "block", marginTop: 8, color: "var(--muted)" }}>{verifyMessage}</small>}
              {devVerifyUrl && <small style={{ display: "block", marginTop: 6, wordBreak: "break-all" }}>Dev link: <a href={devVerifyUrl} style={{ color: "var(--purple)", fontWeight: 700 }}>{devVerifyUrl}</a></small>}
              <div className="setting-row">
                <div><strong>Export your history</strong><small>Download all your mood check-ins and journal notes.</small></div>
              </div>
              <div className="button-row">
                <a className="button button-secondary button-small" href="/api/moodly/export?format=json"><Download size={13} />JSON</a>
                <a className="button button-secondary button-small" href="/api/moodly/export?format=csv"><Download size={13} />CSV</a>
              </div>
            </section>
            <section className="card settings-card">
              <h2>Your account</h2><p>Signing out won’t delete your journal notes or check-ins.</p>
              <div className="button-row">
                <button className="button button-danger button-small" type="button" onClick={handleDeleteAccount} disabled={deleting}><Trash2 size={14} />{deleting ? "Deleting…" : "Delete my account"}</button>
              </div>
            </section>
            <section className="card settings-card">
              <h2>A small note</h2><p>Moodly is a personal reflection tool, not a medical service or a substitute for professional care.</p>
              <div className="insight-icon"><CircleHelp size={17} /></div>
            </section>
          </aside>
        </div>
      </>
    );
  }

  function AuthPage({ view, remoteConfigured, message, messageKind, onSignIn, onSignUp }) {
    const signUp = view === "sign-up";
    const [submitting, setSubmitting] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    async function submit(event) {
      event.preventDefault();
      const formData = new FormData(event.currentTarget);
      const values = {
        full_name: String(formData.get("full_name") || ""),
        email: String(formData.get("email") || "").trim(),
        password: String(formData.get("password") || ""),
      };
      setSubmitting(true);
      await (signUp ? onSignUp(values) : onSignIn(values));
      setSubmitting(false);
    }

    return (
      <main className="auth-wrap">
        <aside className="auth-aside">
          <Link className="brand" href="/"><span className="brand-mark"><MoonStar size={19} /></span>moodly</Link>
          <div className="auth-aside-copy"><span aria-hidden="true">🌙</span><h1>A softer place to land, every day.</h1><p>Your feelings are welcome here, exactly as they are.</p></div>
          <div style={{ color: "#8f869f", fontSize: 10 }}>A little space for your feelings. ♡</div>
        </aside>
        <section className="auth-main">
          <div className="auth-form">
            <div className="eyebrow"><span className="eyebrow-dot" /> {signUp ? "A space that’s yours" : "Welcome back"}</div>
            <h2>{signUp ? "Let’s make your space" : "Come on in."}</h2>
            <p>{signUp ? "Create your private Moodly account to keep your notes safe and close." : "Your little space will be right where you left it."}</p>
            {!remoteConfigured && <div className="notice" style={{ marginBottom: 16 }}>Auth.js and PostgreSQL aren’t configured yet. Follow the setup instructions before creating an account.</div>}
            {message && <div className={messageKind === "success" ? "success-message" : "error-message"} role="status" style={{ marginBottom: 16 }}>{message}</div>}
            <form className="form-stack" onSubmit={submit}>
              {signUp && <div className="field"><label htmlFor="signup-name">Your name</label><input id="signup-name" name="full_name" autoComplete="name" placeholder="How should we call you?" maxLength={70} required /></div>}
              <div className="field"><label htmlFor="auth-email">Email address</label><input id="auth-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></div>
              <div className="field">
                <label htmlFor="auth-password">Password</label>
                <div className="password-field">
                  <input
                    id="auth-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={signUp ? "new-password" : "current-password"}
                    minLength={8}
                    placeholder={signUp ? "At least 8 characters" : "Your password"}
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
              <button className="button" disabled={submitting}>{submitting ? "One moment…" : signUp ? "Create my account" : "Sign in"}<ArrowRight size={15} /></button>
              {!signUp && <div style={{ textAlign: "right" }}><Link href="/forgot-password" style={{ color: "var(--purple)", fontSize: 11, fontWeight: 700 }}>Forgot password?</Link></div>}
            </form>
            <div className="auth-switch">{signUp ? "Already have a little space?" : "New to Moodly?"} <Link href={signUp ? "/sign-in" : "/sign-up"}>{signUp ? "Sign in" : "Create an account"}</Link></div>
            <div className="auth-footer">Your feelings are yours. Always.</div>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className={`workspace${darkMode ? " dark-mode" : ""}`}>
      <AppNavigation view={view} fullName={fullName} email={user?.email} avatarUrl={profile?.avatar_url} onSignOut={signOut} darkMode={darkMode} />
      <div className="workspace-main">
        <div className="workspace-content">
          {message && <div className={messageKind === "success" ? "success-message" : "error-message"} role="status" style={{ marginBottom: 17 }}>{message}</div>}
          {view === "dashboard" && <views.DashboardView fullName={fullName} moods={moods} journals={sortedJournals} onSaveMood={saveMoodEntry} onMessage={showMessage} />}
          {view === "check-in" && <views.CheckInView existing={todaysMood} onSaveMood={saveMoodEntry} onMessage={showMessage} />}
          {view === "journal" && <views.JournalView journals={sortedJournals} moods={moods} onSave={saveJournalEntry} onDelete={deleteJournalEntry} onTogglePin={togglePinJournal} onMessage={showMessage} />}
          {view === "calendar" && <views.CalendarView moods={moods} journals={journals} />}
          {view === "insights" && <views.InsightsView moods={moods} />}
          {view === "games" && <GamesView darkMode={darkMode} />}
          {view === "settings" && <views.SettingsView profile={profile} user={user} darkMode={darkMode} onThemeChange={toggleTheme} onSave={saveProfile} onDeleteAccount={deleteAccount} onSignOut={signOut} />}
        </div>
      </div>
    </main>
  );
}
