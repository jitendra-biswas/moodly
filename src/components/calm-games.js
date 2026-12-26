"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Pause, Play, RotateCcw,
  Sparkles, Volume2, VolumeX,
} from "lucide-react";

const BUBBLE_COLORS = [
  { fill: "rgba(255, 233, 174, 0.85)", stroke: "#f0c967", glow: "#ffe9ae" },
  { fill: "rgba(221, 242, 229, 0.85)", stroke: "#8dc39a", glow: "#ddf2e5" },
  { fill: "rgba(252, 224, 236, 0.85)", stroke: "#d994b2", glow: "#fce0ec" },
  { fill: "rgba(229, 233, 250, 0.85)", stroke: "#a9b5e3", glow: "#e5e9fa" },
  { fill: "rgba(237, 231, 255, 0.88)", stroke: "#a78bfa", glow: "#ede7ff" },
];

const PENTATONIC_FREQS = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33];

const MEMORY_SYMBOLS = ["😊", "😌", "🌙", "🌷", "☁️", "🦋", "🍵", "✨"];

function playSoftChime(audioRef) {
  if (typeof window === "undefined") return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;

  if (!audioRef.current) {
    audioRef.current = new AudioCtx();
  }
  const ctx = audioRef.current;
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const freq = PENTATONIC_FREQS[Math.floor(Math.random() * PENTATONIC_FREQS.length)];

  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.36);
}

function BubblePopGame({ darkMode }) {
  const canvasRef = useRef(null);
  const audioRef = useRef(null);
  const soundEnabledRef = useRef(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [popped, setPopped] = useState(0);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    let animationId = 0;
    let width = 0;
    let height = 0;
    const bubbles = [];
    const particles = [];

    function spawnBubble(randomY = false) {
      const palette = BUBBLE_COLORS[Math.floor(Math.random() * BUBBLE_COLORS.length)];
      const radius = 18 + Math.random() * 22;
      bubbles.push({
        x: radius + Math.random() * Math.max(40, width - radius * 2),
        y: randomY ? Math.random() * height : height + radius + Math.random() * 40,
        radius,
        vy: 0.45 + Math.random() * 0.75,
        swayAmp: 0.35 + Math.random() * 0.55,
        swaySpeed: 0.012 + Math.random() * 0.015,
        phase: Math.random() * Math.PI * 2,
        palette,
      });
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      while (bubbles.length < 14) {
        spawnBubble(true);
      }
    }

    resize();
    window.addEventListener("resize", resize);

    function draw() {
      ctx.clearRect(0, 0, width, height);

      const gradient = ctx.createLinearGradient(0, 0, 0, height);
      if (darkMode) {
        gradient.addColorStop(0, "#242031");
        gradient.addColorStop(1, "#2f2a3d");
      } else {
        gradient.addColorStop(0, "#fbf8ff");
        gradient.addColorStop(1, "#fff8f1");
      }
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);

      for (let i = bubbles.length - 1; i >= 0; i -= 1) {
        const b = bubbles[i];
        b.phase += b.swaySpeed;
        b.y -= b.vy;
        b.x += Math.sin(b.phase) * b.swayAmp;

        if (b.y + b.radius < -12) {
          bubbles.splice(i, 1);
          spawnBubble(false);
          continue;
        }

        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.fillStyle = b.palette.fill;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = b.palette.stroke;
        ctx.stroke();

        // Soft highlight
        ctx.beginPath();
        ctx.arc(b.x - b.radius * 0.32, b.y - b.radius * 0.32, b.radius * 0.22, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255, 255, 255, 0.68)";
        ctx.fill();
      }

      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= 0.03;
        if (p.alpha <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.alpha;
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      animationId = window.requestAnimationFrame(draw);
    }

    animationId = window.requestAnimationFrame(draw);

    function handlePointerDown(event) {
      const rect = canvas.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;

      for (let i = bubbles.length - 1; i >= 0; i -= 1) {
        const b = bubbles[i];
        const dist = Math.hypot(px - b.x, py - b.y);
        if (dist <= b.radius + 6) {
          for (let j = 0; j < 10; j += 1) {
            const angle = (Math.PI * 2 * j) / 10 + Math.random() * 0.3;
            const speed = 1 + Math.random() * 2.4;
            particles.push({
              x: b.x,
              y: b.y,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              size: 2 + Math.random() * 3,
              alpha: 1,
              color: b.palette.stroke,
            });
          }
          bubbles.splice(i, 1);
          spawnBubble(false);
          setPopped((count) => count + 1);
          if (soundEnabledRef.current) {
            playSoftChime(audioRef);
          }
          break;
        }
      }
    }

    canvas.addEventListener("pointerdown", handlePointerDown);

    return () => {
      window.cancelAnimationFrame(animationId);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointerdown", handlePointerDown);
      if (audioRef.current) {
        audioRef.current.close().catch(() => {});
        audioRef.current = null;
      }
    };
  }, [darkMode]);

  return (
    <section className="card game-panel">
      <div className="game-header">
        <div>
          <h2>Pastel Bubble Pop</h2>
          <p>Tap or click the drifting bubbles at your own pace. No timers, no rush.</p>
        </div>
        <div className="game-stats">
          <span className="game-pill">Popped: <strong>{popped}</strong></span>
          <button
            type="button"
            className="button button-secondary button-small"
            onClick={() => setSoundEnabled((prev) => !prev)}
            aria-pressed={soundEnabled}
          >
            {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            {soundEnabled ? "Chimes on" : "Muted"}
          </button>
        </div>
      </div>
      <div className="game-canvas-wrap">
        <canvas ref={canvasRef} className="game-canvas bubble-canvas" aria-label="Pastel Bubble Pop interactive canvas" />
      </div>
    </section>
  );
}

const GRID_SIZE = 16;
const SNAKE_BEST_KEY = "moodly-zen-snake-best";

function randomFood(snake) {
  const occupied = new Set(snake.map((seg) => `${seg.x},${seg.y}`));
  const free = [];
  for (let x = 0; x < GRID_SIZE; x += 1) {
    for (let y = 0; y < GRID_SIZE; y += 1) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (!free.length) return null;
  return free[Math.floor(Math.random() * free.length)];
}

function ZenSnakeGame({ darkMode }) {
  const canvasRef = useRef(null);
  const touchStartRef = useRef(null);
  const [status, setStatus] = useState("idle"); // idle | playing | paused | over
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => {
    if (typeof window === "undefined") return 0;
    return Number(window.localStorage.getItem(SNAKE_BEST_KEY) || 0);
  });

  const stateRef = useRef({
    snake: [{ x: 7, y: 8 }, { x: 6, y: 8 }, { x: 5, y: 8 }],
    dir: { x: 1, y: 0 },
    nextDir: { x: 1, y: 0 },
    food: { x: 11, y: 8 },
    score: 0,
  });

  const drawBoard = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = canvas.width;
    const cell = size / GRID_SIZE;
    const { snake, food } = stateRef.current;

    ctx.fillStyle = darkMode ? "#242031" : "#fbf8ff";
    ctx.fillRect(0, 0, size, size);

    // Subtle dot grid
    ctx.fillStyle = darkMode ? "rgba(255,255,255,0.05)" : "rgba(128,100,201,0.08)";
    for (let x = 0; x < GRID_SIZE; x += 1) {
      for (let y = 0; y < GRID_SIZE; y += 1) {
        ctx.beginPath();
        ctx.arc(x * cell + cell / 2, y * cell + cell / 2, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Food orb
    if (food) {
      const fx = food.x * cell + cell / 2;
      const fy = food.y * cell + cell / 2;
      ctx.beginPath();
      ctx.arc(fx, fy, cell * 0.36, 0, Math.PI * 2);
      ctx.fillStyle = "#f0c967";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(fx - cell * 0.1, fy - cell * 0.1, cell * 0.12, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.fill();
    }

    // Snake segments
    snake.forEach((seg, index) => {
      const pad = index === 0 ? 1.5 : 2.5;
      const x = seg.x * cell + pad;
      const y = seg.y * cell + pad;
      const w = cell - pad * 2;
      const r = Math.min(8, w / 2);

      ctx.beginPath();
      ctx.roundRect(x, y, w, w, r);
      ctx.fillStyle = index === 0 ? "#8064c9" : "#b39df2";
      ctx.fill();
    });
  }, [darkMode]);

  const resetGame = useCallback((startImmediately = true) => {
    const initialSnake = [{ x: 7, y: 8 }, { x: 6, y: 8 }, { x: 5, y: 8 }];
    stateRef.current = {
      snake: initialSnake,
      dir: { x: 1, y: 0 },
      nextDir: { x: 1, y: 0 },
      food: randomFood(initialSnake),
      score: 0,
    };
    setScore(0);
    setStatus(startImmediately ? "playing" : "idle");
    drawBoard();
  }, [drawBoard]);

  const changeDirection = useCallback((dx, dy) => {
    const { dir } = stateRef.current;
    if (dir.x + dx === 0 && dir.y + dy === 0) return;
    stateRef.current.nextDir = { x: dx, y: dy };
  }, []);

  useEffect(() => {
    drawBoard();
  }, [drawBoard]);

  useEffect(() => {
    if (status !== "playing") return undefined;

    const timer = window.setInterval(() => {
      const s = stateRef.current;
      s.dir = s.nextDir;
      const head = {
        x: (s.snake[0].x + s.dir.x + GRID_SIZE) % GRID_SIZE,
        y: (s.snake[0].y + s.dir.y + GRID_SIZE) % GRID_SIZE,
      };

      const ate = s.food && head.x === s.food.x && head.y === s.food.y;
      const bodyToCheck = ate ? s.snake : s.snake.slice(0, -1);
      const hitSelf = bodyToCheck.some((seg) => seg.x === head.x && seg.y === head.y);

      if (hitSelf) {
        setStatus("over");
        drawBoard();
        return;
      }

      const nextSnake = [head, ...s.snake];
      if (!ate) {
        nextSnake.pop();
      } else {
        s.score += 1;
        setScore(s.score);
        setBest((prev) => {
          const updated = Math.max(prev, s.score);
          if (typeof window !== "undefined") {
            window.localStorage.setItem(SNAKE_BEST_KEY, String(updated));
          }
          return updated;
        });
        s.food = randomFood(nextSnake);
      }

      s.snake = nextSnake;
      drawBoard();
    }, 155);

    return () => window.clearInterval(timer);
  }, [status, drawBoard]);

  useEffect(() => {
    function onKeyDown(event) {
      const key = event.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
        if (status === "playing") event.preventDefault();
      }
      if (key === "arrowup" || key === "w") changeDirection(0, -1);
      else if (key === "arrowdown" || key === "s") changeDirection(0, 1);
      else if (key === "arrowleft" || key === "a") changeDirection(-1, 0);
      else if (key === "arrowright" || key === "d") changeDirection(1, 0);
      else if (key === " " && (status === "playing" || status === "paused")) {
        setStatus((prev) => (prev === "playing" ? "paused" : "playing"));
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [status, changeDirection]);

  function handleTouchStart(event) {
    const touch = event.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  }

  function handleTouchEnd(event) {
    if (!touchStartRef.current) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(dx) < 18 && Math.abs(dy) < 18) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      changeDirection(dx > 0 ? 1 : -1, 0);
    } else {
      changeDirection(0, dy > 0 ? 1 : -1);
    }
  }

  return (
    <section className="card game-panel">
      <div className="game-header">
        <div>
          <h2>Zen Snake</h2>
          <p>Glide softly across the board and gather golden orbs. Walls wrap gently around.</p>
        </div>
        <div className="game-stats">
          <span className="game-pill">Score: <strong>{score}</strong></span>
          <span className="game-pill">Best: <strong>{best}</strong></span>
          {status === "playing" && (
            <button type="button" className="button button-secondary button-small" onClick={() => setStatus("paused")}>
              <Pause size={14} /> Pause
            </button>
          )}
          {status === "paused" && (
            <button type="button" className="button button-small" onClick={() => setStatus("playing")}>
              <Play size={14} /> Resume
            </button>
          )}
          {(status === "idle" || status === "over") && (
            <button type="button" className="button button-small" onClick={() => resetGame(true)}>
              <Play size={14} /> {status === "over" ? "Play again" : "Start"}
            </button>
          )}
        </div>
      </div>

      <div className="snake-stage">
        <div
          className="snake-board-wrap"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <canvas
            ref={canvasRef}
            width={360}
            height={360}
            className="snake-canvas"
            aria-label="Zen Snake game board"
          />
          {status !== "playing" && (
            <div className="game-overlay">
              <div className="game-overlay-card">
                <strong>
                  {status === "over" ? `Nice run · ${score} orbs` : status === "paused" ? "Paused" : "Ready when you are"}
                </strong>
                <p>Use arrow keys, WASD, swipe, or the pad below.</p>
                <button
                  type="button"
                  className="button button-small"
                  onClick={() => (status === "paused" ? setStatus("playing") : resetGame(true))}
                >
                  <Play size={14} />
                  {status === "over" ? "Play again" : status === "paused" ? "Resume" : "Start game"}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="dpad" aria-label="Snake direction controls">
          <button type="button" className="dpad-btn dpad-up" onClick={() => changeDirection(0, -1)} aria-label="Move up">
            <ArrowUp size={16} />
          </button>
          <button type="button" className="dpad-btn dpad-left" onClick={() => changeDirection(-1, 0)} aria-label="Move left">
            <ArrowLeft size={16} />
          </button>
          <button type="button" className="dpad-btn dpad-right" onClick={() => changeDirection(1, 0)} aria-label="Move right">
            <ArrowRight size={16} />
          </button>
          <button type="button" className="dpad-btn dpad-down" onClick={() => changeDirection(0, 1)} aria-label="Move down">
            <ArrowDown size={16} />
          </button>
        </div>
      </div>
    </section>
  );
}

const MEMORY_BEST_KEY = "moodly-memory-best";

function createShuffledDeck() {
  const deck = [...MEMORY_SYMBOLS, ...MEMORY_SYMBOLS].map((symbol, index) => ({
    id: `${index}-${symbol}`,
    symbol,
  }));
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function MemoryMatchGame() {
  const [cards, setCards] = useState(() => createShuffledDeck());
  const [flippedIds, setFlippedIds] = useState([]);
  const [matchedIds, setMatchedIds] = useState([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);
  const [bestMoves, setBestMoves] = useState(() => {
    if (typeof window === "undefined") return null;
    const saved = window.localStorage.getItem(MEMORY_BEST_KEY);
    return saved ? Number(saved) : null;
  });

  const won = matchedIds.length === cards.length && cards.length > 0;

  function resetDeck() {
    setCards(createShuffledDeck());
    setFlippedIds([]);
    setMatchedIds([]);
    setMoves(0);
    setLocked(false);
  }

  function handleFlip(card) {
    if (locked || flippedIds.includes(card.id) || matchedIds.includes(card.id)) return;

    const nextFlipped = [...flippedIds, card.id];
    setFlippedIds(nextFlipped);

    if (nextFlipped.length < 2) return;

    const nextMoves = moves + 1;
    setMoves(nextMoves);
    setLocked(true);

    const [firstId, secondId] = nextFlipped;
    const firstCard = cards.find((c) => c.id === firstId);
    const secondCard = cards.find((c) => c.id === secondId);

    if (firstCard && secondCard && firstCard.symbol === secondCard.symbol) {
      const nextMatched = [...matchedIds, firstId, secondId];
      setMatchedIds(nextMatched);
      setFlippedIds([]);
      setLocked(false);

      if (nextMatched.length === cards.length) {
        setBestMoves((prev) => {
          const updated = prev === null ? nextMoves : Math.min(prev, nextMoves);
          if (typeof window !== "undefined") {
            window.localStorage.setItem(MEMORY_BEST_KEY, String(updated));
          }
          return updated;
        });
      }
    } else {
      window.setTimeout(() => {
        setFlippedIds([]);
        setLocked(false);
      }, 650);
    }
  }

  return (
    <section className="card game-panel">
      <div className="game-header">
        <div>
          <h2>Mood Memory Match</h2>
          <p>Flip two cards at a time to find all eight gentle pairs.</p>
        </div>
        <div className="game-stats">
          <span className="game-pill">Moves: <strong>{moves}</strong></span>
          <span className="game-pill">Pairs: <strong>{matchedIds.length / 2} / {MEMORY_SYMBOLS.length}</strong></span>
          {bestMoves !== null && <span className="game-pill">Best: <strong>{bestMoves}</strong></span>}
          <button type="button" className="button button-secondary button-small" onClick={resetDeck}>
            <RotateCcw size={14} /> New game
          </button>
        </div>
      </div>

      {won && (
        <div className="success-message" role="status" style={{ marginBottom: 16 }}>
          All 8 pairs matched in {moves} moves! Take a slow breath and enjoy the moment.
        </div>
      )}

      <div className="memory-grid" role="grid" aria-label="Memory match cards">
        {cards.map((card) => {
          const isOpen = flippedIds.includes(card.id) || matchedIds.includes(card.id);
          const isMatched = matchedIds.includes(card.id);
          return (
            <button
              key={card.id}
              type="button"
              className={`memory-card${isOpen ? " flipped" : ""}${isMatched ? " matched" : ""}`}
              onClick={() => handleFlip(card)}
              aria-label={isOpen ? `Card ${card.symbol}` : "Hidden memory card"}
              aria-pressed={isOpen}
            >
              <span className="memory-card-face memory-card-back">
                <Sparkles size={18} />
              </span>
              <span className="memory-card-face memory-card-front">
                {card.symbol}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

const GAMES = [
  { id: "bubbles", label: "Pastel Bubble Pop", emoji: "🫧" },
  { id: "snake", label: "Zen Snake", emoji: "🐍" },
  { id: "memory", label: "Memory Match", emoji: "🌷" },
];

export default function GamesView({ darkMode }) {
  const [activeGame, setActiveGame] = useState("bubbles");

  return (
    <>
      <div className="page-heading">
        <h1>Calm games</h1>
        <p>A few gentle HTML5 mini-games whenever you want a quiet mental break.</p>
      </div>

      <div className="game-tabs" role="tablist" aria-label="Choose a calm game">
        {GAMES.map((game) => (
          <button
            key={game.id}
            type="button"
            role="tab"
            aria-selected={activeGame === game.id}
            className={`game-tab${activeGame === game.id ? " active" : ""}`}
            onClick={() => setActiveGame(game.id)}
          >
            <span aria-hidden="true">{game.emoji}</span>
            {game.label}
          </button>
        ))}
      </div>

      {activeGame === "bubbles" && <BubblePopGame darkMode={darkMode} />}
      {activeGame === "snake" && <ZenSnakeGame darkMode={darkMode} />}
      {activeGame === "memory" && <MemoryMatchGame />}
    </>
  );
}
