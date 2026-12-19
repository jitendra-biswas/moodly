import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  BookHeart,
  CalendarDays,
  Heart,
  LineChart,
  MoonStar,
  Sparkles,
} from "lucide-react";

const steps = [
  {
    icon: <Heart size={21} />,
    title: "Check in with yourself",
    body: "A few gentle taps are all it takes to notice how you’re feeling, without judgment.",
  },
  {
    icon: <BookHeart size={21} />,
    title: "Make room for your thoughts",
    body: "Save the little moments, big feelings, and everything in between in your own journal.",
  },
  {
    icon: <LineChart size={21} />,
    title: "Get to know your patterns",
    body: "Look back over time and spot the rhythms in your days, at your own pace.",
  },
];

const features = [
  ["🌱", "A tiny daily ritual", "Six familiar moods and a simple check-in make it easy to show up for yourself."],
  ["📝", "Your words, your way", "Write a quick note or a whole page. Your journal is yours alone."],
  ["🌙", "Gentle, not clinical", "Thoughtful reflections help you notice patterns without labels or diagnoses."],
];

const stories = [
  ["“It feels like a small exhale at the end of the day.”", "A quiet moment", "Demo story"],
  ["“I like seeing that even the ordinary days have something in them.”", "A little perspective", "Demo story"],
  ["“The prompts help me start writing when I don’t know where to begin.”", "A softer start", "Demo story"],
];

export default function Home() {
  return (
    <main className="landing">
      <header className="landing-nav">
        <Link className="brand" href="/">
          <span className="brand-mark"><MoonStar size={19} /></span>
          moodly
        </Link>
        <nav className="landing-nav-links" aria-label="Main navigation">
          <a href="#how-it-works">How it works</a>
          <a href="#your-space">Your space</a>
          <a href="#stories">Kind words</a>
        </nav>
        <div className="nav-actions">
          <Link className="text-link" href="/sign-in">Sign in</Link>
          <Link className="button button-small" href="/sign-up">Start for free <ArrowRight size={14} /></Link>
        </div>
      </header>

      <section className="hero">
        <div>
          <div className="eyebrow"><span className="eyebrow-dot" /> A softer way to check in</div>
          <h1>Your feelings deserve a <span>little space.</span></h1>
          <p className="hero-copy">
            A gentle place to track your moods, capture your thoughts, and understand yourself a little better every day.
          </p>
          <div className="hero-actions">
            <Link className="button" href="/sign-up">Start your journey <ArrowRight size={16} /></Link>
            <a className="button button-secondary" href="#how-it-works">Explore Moodly <ArrowDown size={15} /></a>
          </div>
          <div className="hero-meta">
            <div className="avatar-stack" aria-hidden="true"><span>🌷</span><span>☀️</span><span>🌿</span></div>
            <span>A little room for all of your feelings</span>
          </div>
        </div>
        <div className="hero-art" aria-label="A cheerful illustrated mood">
          <Sparkles className="sparkle sparkle-one" size={25} />
          <Sparkles className="sparkle sparkle-two" size={19} />
          <Sparkles className="sparkle sparkle-three" size={22} />
          <span className="hero-mood" role="img" aria-label="Happy face">😊</span>
          <div className="floating-note note-left">
            <span className="note-emoji">🌤️</span>
            <span><strong>A fresh start</strong><small>One day at a time</small></span>
          </div>
          <div className="floating-note note-right">
            <span><strong>Your week, gently</strong><span className="mini-week"><span>😌</span><span>😊</span><span>🌱</span><span>☁️</span></span></span>
          </div>
        </div>
      </section>

      <section className="landing-section" id="how-it-works">
        <div className="section-inner">
          <div className="section-heading">
            <div><div className="eyebrow"><span className="eyebrow-dot" /> Your own gentle rhythm</div><h2>A little check-in can go a long way.</h2></div>
            <p>No streaks to keep. No perfect words to find. Just a welcoming place to meet yourself where you are.</p>
          </div>
          <div className="steps-grid">
            {steps.map((step, index) => (
              <article className="step-card" key={step.title}>
                <div className="step-icon">{step.icon}</div>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
                <div className="eyebrow" style={{ marginTop: 19, fontSize: 9 }}>0{index + 1} <span>of your own pace</span></div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="landing-section feature-band" id="your-space">
        <div className="section-inner">
          <div className="section-heading">
            <div><div className="eyebrow"><span className="eyebrow-dot" /> Thoughtfully made for you</div><h2>More noticing. Less noise.</h2></div>
            <p>Everything has a little breathing room, so the important part can be you.</p>
          </div>
          <div className="feature-grid">
            {features.map(([emoji, title, body]) => (
              <article className="feature-item" key={title}>
                <span className="feature-emoji">{emoji}</span>
                <div><h3>{title}</h3><p>{body}</p></div>
              </article>
            ))}
            <article className="feature-item">
              <span className="feature-emoji">🗓️</span>
              <div><h3>A calendar that remembers</h3><p>See your check-ins over the month and revisit the days you want to hold onto.</p></div>
            </article>
            <article className="feature-item">
              <span className="feature-emoji">✨</span>
              <div><h3>Patterns, not judgments</h3><p>Your insights come from your own entries—not assumptions or comparisons.</p></div>
            </article>
            <article className="feature-item">
              <span className="feature-emoji">🔒</span>
              <div><h3>A space that’s yours</h3><p>Your private account keeps your journal and check-ins together wherever you sign in.</p></div>
            </article>
          </div>
        </div>
      </section>

      <section className="landing-section" id="stories">
        <div className="section-inner">
          <div className="section-heading">
            <div><div className="eyebrow"><span className="eyebrow-dot" /> Notes from the Moodly world</div><h2>A kinder way to make space.</h2></div>
            <p>These are sample stories to show the kinds of moments Moodly makes room for.</p>
          </div>
          <div className="quote-grid">
            {stories.map(([quote, title, label]) => (
              <article className="testimonial-card" key={title}>
                <div className="quote-stars" aria-label="Illustrative rating">✦ ✦ ✦ ✦ ✦</div>
                <blockquote>{quote}</blockquote>
                <div className="quote-person"><span className="avatar-circle">♡</span><span><strong>{title}</strong>{label} · illustrative sample</span></div>
              </article>
            ))}
          </div>
          <p className="quote-disclaimer">Demo content for illustration only. These are not verified customer testimonials.</p>
        </div>
      </section>

      <section className="landing-section" style={{ paddingTop: 10 }}>
        <div className="section-inner final-cta">
          <div className="eyebrow"><span className="eyebrow-dot" /> Whenever you’re ready</div>
          <h2>Start exactly where you are.</h2>
          <p>There’s no right way to feel, and no perfect time to begin. Your little space is ready when you are.</p>
          <Link className="button" href="/sign-up">Make a little space <ArrowRight size={16} /></Link>
        </div>
      </section>

      <footer className="landing-footer">
        <div className="footer-main">
          <div><Link className="brand" href="/"><span className="brand-mark"><MoonStar size={18} /></span>moodly</Link><p>A little space for your feelings.</p></div>
          <nav className="footer-links" aria-label="Footer"><a href="#how-it-works">How it works</a><a href="#your-space">Your space</a><Link href="/sign-in">Sign in</Link><Link href="/sign-up">Get started</Link></nav>
        </div>
        <div className="footer-bottom">Moodly. A gentle companion, not a substitute for professional care.</div>
      </footer>
    </main>
  );
}
