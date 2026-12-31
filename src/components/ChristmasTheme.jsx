import { useEffect, useRef, useState } from "react";
import "./christmas.css";

// Creates random flakes once, so they don't jump on every re-render
const REACH = 90; // how close the cursor must be (px)
const PUSH = 0.12; // how strongly the cursor sweeps the flakes

const SWAY = 18; // how far each flake wobbles (px)
const WIND = 40; // how far gusts carry the snow (px)

const makeFlakes = (count) =>
  Array.from({ length: count }, (_, i) => ({
    id: i,
    left: Math.random() * 100,        // start position (% of width)
    size: 1.5 + Math.random() * 2.5,  // px
    duration: 8 + Math.random() * 10, // seconds to fall
    delay: -Math.random() * 18,       // negative = snow already on screen
    drift: -40 + Math.random() * 80,  // sideways movement in px
    opacity: 0.4 + Math.random() * 0.5,
  }));

export default function ChristmasTheme() {
  const [on, setOn] = useState(
    () => localStorage.getItem("christmas") !== "off"
  );
  const [flakes] = useState(() => makeFlakes(130));

  useEffect(() => {
    document.body.classList.toggle("christmas", on);
    localStorage.setItem("christmas", on ? "on" : "off");
  }, [on]);

  const snowRef = useRef(null);

  // Flakes near the cursor are swept along in the direction it moves
  useEffect(() => {
    if (!on || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const spans = [...snowRef.current.children];
    const flakeState = spans.map(() => ({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      phase: Math.random() * Math.PI * 2, // so flakes don't wobble together
      speed: 0.6 + Math.random() * 1.2,
    }));
    let mouse = null;
    let dx = 0; // cursor movement since the last frame
    let dy = 0;
    let frame;

    const move = (e) => {
      if (mouse) {
        dx += e.clientX - mouse.x;
        dy += e.clientY - mouse.y;
      }
      mouse = { x: e.clientX, y: e.clientY };
    };
    const leave = () => (mouse = null);
    const lift = (e) => e.pointerType === "touch" && leave();

    const loop = (now) => {
      const t = now / 1000;
      // two slow waves of different length make uneven gusts
      const gust = Math.sin(t * 0.23) * 0.7 + Math.sin(t * 0.61) * 0.3;

      spans.forEach((span, i) => {
        const p = flakeState[i];
        if (mouse && (dx || dy)) {
          const box = span.getBoundingClientRect();
          const dist = Math.hypot(box.left - mouse.x, box.top - mouse.y);
          if (dist < REACH) {
            const force = (1 - dist / REACH) * PUSH;
            p.vx += dx * force;
            p.vy += dy * force;
          }
        }
        p.vx *= 0.92; // air slows the flake down
        p.vy *= 0.92;
        p.x = (p.x + p.vx) * 0.99; // slowly settles back to its path
        p.y = (p.y + p.vy) * 0.99;
        // swirl: a slow wide sway plus a quicker small flutter
        const a = t * p.speed + p.phase;
        const swayX = Math.sin(a) * SWAY + Math.sin(a * 2.7) * SWAY * 0.35;
        const swayY = Math.cos(a * 1.3) * SWAY * 0.5;
        const windX = gust * WIND * (0.5 + p.speed / 2);
        span.style.translate = `${p.x + swayX + windX}px ${p.y + swayY}px`;
      });
      dx = 0;
      dy = 0;
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", lift);
    window.addEventListener("pointercancel", leave);
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", lift);
      window.removeEventListener("pointercancel", leave);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, [on]);

  return (
    <>
      {on && (
        <div className="snow" aria-hidden="true" ref={snowRef}>
          {flakes.map((f) => (
            <span
              key={f.id}
              style={{
                left: `${f.left}%`,
                width: f.size,
                height: f.size,
                opacity: f.opacity,
                animationDuration: `${f.duration}s`,
                animationDelay: `${f.delay}s`,
                "--drift": `${f.drift}px`,
              }}
            />
          ))}
        </div>
      )}
      <button className="xmas-toggle" onClick={() => setOn(!on)}>
        {on ? "Turn off snow 🎄" : "Let it snow ❄️"}
      </button>
    </>
  );
}
