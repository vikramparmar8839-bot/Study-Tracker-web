import { useEffect, useRef, useState } from "react";

const COLS = 50;      // the snow pile is split into 50 thin columns
const MAX_SNOW = 22;  // tallest the pile can get (px)
const START_R = 8;    // size of a new snowball
const MAX_R = 34;     // size limit, change this if you like
const H = 240;        // drawing space above the box
const G = 900;        // gravity (px per second, per second)

// Bumpy outline. The same seed always gives the same bumps.
const roughPath = (r, seed) => {
  const pts = Array.from({ length: 36 }, (_, i) => {
    const n = Math.sin(seed + i * 12.9898) * 43758.5453;
    const k = r * (0.95 + 0.09 * (n - Math.floor(n)));
    const a = (i / 36) * Math.PI * 2;
    return `${(Math.cos(a) * k).toFixed(1)},${(Math.sin(a) * k).toFixed(1)}`;
  });
  return `M${pts.join(" L")} Z`;
};

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export default function SnowPlay({ children }) {
  const svgRef = useRef(null);
  const wrapRef = useRef(null);
  const snow = useRef(Array(COLS).fill(6)); // height of each column
  const balls = useRef([]);                 // {id, x, y, r}; y = height above box
  const drag = useRef(null);                // id of the ball being held
  const mouse = useRef({ x: 0, y: 0 });
  const slide = useRef({ x: null, dist: 0, id: null }); // finger sliding on snow
  const bits = useRef([]);                  // loose crumbs of falling snow
  const [, setTick] = useState(0);
  const redraw = () => setTick((t) => t + 1);

  const width = () => svgRef.current?.clientWidth || 600;

  // Screen position -> position inside our drawing
  const toLocal = (e) => {
    const box = svgRef.current.getBoundingClientRect();
    return { x: e.clientX - box.left, y: box.bottom - e.clientY };
  };

  // Is the ball's centre past the left or right border?
  const offEdge = (ball) => ball.x < 0 || ball.x > width();

  // Take snow from the pile under the ball and make the ball bigger
  const collect = (ball, moved) => {
    if (offEdge(ball) || ball.y > ball.r + MAX_SNOW || ball.r >= MAX_R) return;
    const colW = width() / COLS;
    const col = clamp(Math.floor(ball.x / colW), 0, COLS - 1);
    const taken = Math.min(snow.current[col], moved * 0.4);
    snow.current[col] -= taken;
    ball.r = Math.min(MAX_R, ball.r + taken * 0.08);
  };

  // Turn some snow into crumbs that fall off one side (-1 left, 1 right)
  const spill = (side, amount) => {
    const x = side < 0 ? 0 : width();
    for (let n = 0; n < Math.ceil(amount); n++) {
      bits.current.push({
        id: Math.random(),
        x: x + side * Math.random() * 4,
        y: Math.random() * 10,
        vx: side * (15 + Math.random() * 70),
        vy: Math.random() * 60,
        r: 1.5 + Math.random() * 3,
      });
    }
    bits.current = bits.current.slice(-150);
  };

  // A ball rolling on the pile shoves some snow ahead of it
  const push = (ball, dir) => {
    if (ball.y > ball.r + MAX_SNOW) return;
    const colW = width() / COLS;
    const front = Math.floor((ball.x + dir * ball.r) / colW);
    const under = clamp(Math.floor(ball.x / colW), 0, COLS - 1);
    const amount = snow.current[under] * 0.5;
    if (amount < 0.5) return;
    snow.current[under] -= amount;
    if (front < 0 || front >= COLS) spill(dir, amount);
    else snow.current[front] = Math.min(MAX_SNOW, snow.current[front] + amount);
  };

  // Move everything forward by dt seconds. Returns true if anything moved.
  const step = (dt) => {
    let moving = false;
    const placed = [];
    [...balls.current]
      .sort((a, b) => a.y - b.y)
      .forEach((ball) => {
        if (ball.id === drag.current) return placed.push(ball);
        if (ball.falling) {
          ball.vy -= G * dt;
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;
          ball.angle += (ball.vx * dt) / ball.r;
          moving = true;
          return;
        }
        let rest = ball.r;
        placed.forEach((other) => {
          if (Math.abs(other.x - ball.x) < other.r) {
            rest = Math.max(rest, other.y + other.r + ball.r * 0.75);
          }
        });
        if (ball.vy !== 0 || Math.abs(ball.y - rest) > 0.5) {
          ball.vy -= G * dt;
          ball.y += ball.vy * dt;
          if (ball.y <= rest) {
            ball.y = rest;
            ball.vy = ball.vy < -120 ? -ball.vy * 0.2 : 0; // small bounce
          }
          moving = true;
        }
        placed.push(ball);
      });
    balls.current = balls.current.filter((b) => b.y > -500);

    bits.current.forEach((c) => {
      c.vy -= G * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      moving = true;
    });
    bits.current = bits.current.filter((c) => c.y > -350);
    return moving;
  };

  const endSlide = () => (slide.current = { x: null, dist: 0, id: null });

  // Sliding over the pile (no tap needed) makes a ball and rolls it
  const roll = (e) => {
    if (!document.body.classList.contains("christmas")) return endSlide();
    const p = toLocal(e);
    const onSnow =
      p.x > -30 && p.x < width() + 30 && p.y > -10 && p.y < MAX_SNOW + 15;
    if (!onSnow) return endSlide();

    const s = slide.current;
    const dx = s.x === null ? 0 : p.x - s.x;
    s.x = p.x;
    s.dist += Math.abs(dx);

    // keep rolling the same ball, or pick up one that is right here
    let ball = balls.current.find((b) =>
      s.id === null
        ? !b.falling && b.y < b.r + MAX_SNOW && Math.abs(b.x - p.x) < b.r + 10
        : b.id === s.id
    );
    if (!ball) {
      if (s.dist < 25) return; // slide a little before a ball forms
      ball = { id: Date.now(), x: p.x, y: START_R, r: START_R, vx: 0, vy: 0, angle: 0 };
      balls.current = [...balls.current.slice(-5), ball]; // keep at most 6
    }
    if (ball.falling) return;
    s.id = ball.id;
    ball.x = p.x;
    ball.angle += dx / ball.r;
    collect(ball, Math.abs(dx));
    if (dx !== 0) push(ball, Math.sign(dx));
    if (offEdge(ball)) {
      ball.falling = true;
      ball.vx = clamp(dx * 20, -200, 200);
      spill(ball.x < 0 ? -1 : 1, ball.r / 2);
      endSlide();
    }
  };

  const startDrag = (e, id) => {
    e.preventDefault();
    drag.current = id;
  };

  useEffect(() => {
    const move = (e) => {
      mouse.current = { x: e.clientX, y: e.clientY };
      const ball = balls.current.find((b) => b.id === drag.current);
      if (ball) {
        const p = toLocal(e);
        const dx = p.x - ball.x;
        ball.x = p.x; // no side limit, so it can go past the border
        ball.y = offEdge(ball)
          ? Math.min(p.y, H - ball.r)
          : clamp(p.y, ball.r, H - ball.r);
        ball.vx = clamp(dx * 20, -200, 200);
        ball.vy = 0;
        ball.angle += dx / ball.r; // turns as it rolls
        collect(ball, Math.abs(dx));
        if (dx !== 0) push(ball, Math.sign(dx));
      } else if (e.pointerType !== "touch") {
        roll(e); // mouse and pen; fingers are handled by fingerSlide
      }
      redraw();
    };
    const up = () => {
      endSlide();
      if (drag.current === null) return;
      const held = balls.current.find((b) => b.id === drag.current);
      drag.current = null;
      if (held && offEdge(held)) {
        held.falling = true;
        spill(held.x < 0 ? -1 : 1, held.r / 2);
      }
      redraw();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);

    // Touch screens: a finger on the snow must drag it, not scroll the page.
    // passive: false is required, or preventDefault is ignored.
    const svg = svgRef.current;
    const noScroll = (e) => e.preventDefault();
    svg.addEventListener("touchstart", noScroll, { passive: false });
    svg.addEventListener("touchmove", noScroll, { passive: false });

    // Fingers: touch events keep coming even if pointer events are cancelled
    const fingerSlide = (e) => {
      if (drag.current !== null) return; // already carrying a ball
      roll(e.touches[0]);
      redraw();
    };
    window.addEventListener("touchmove", fingerSlide, { passive: true });
    window.addEventListener("touchend", endSlide);

    // Animation loop, about 60 times a second
    let frame;
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.03, (now - last) / 1000);
      last = now;
      if (step(dt)) redraw();
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    // Fresh snow keeps piling up
    const timer = setInterval(() => {
      if (!document.body.classList.contains("christmas")) return;
      for (let n = 0; n < 4; n++) {
        const i = Math.floor(Math.random() * COLS);
        snow.current[i] = Math.min(MAX_SNOW, snow.current[i] + 1.5);
      }
      redraw();
    }, 300);

    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      clearInterval(timer);
      cancelAnimationFrame(frame);
      window.removeEventListener("touchmove", fingerSlide);
      window.removeEventListener("touchend", endSlide);
      svg.removeEventListener("touchstart", noScroll);
      svg.removeEventListener("touchmove", noScroll);
    };
  }, []);

  // Where is the timer card really? (margins can push it down on mobile)
  const card = wrapRef.current?.firstElementChild;

  const colW = width() / COLS;
  // Average with neighbours so the pile looks smooth
  const points = snow.current.map((h, i, a) => {
    const smooth = ((a[i - 1] ?? h) + h + (a[i + 1] ?? h)) / 3;
    return `${(i + 0.5) * colW},${H - smooth}`;
  });
  const pile = `M0,${H} L${points.join(" L")} L${width()},${H} Z`;

  // A head is a ball that sits on one ball and has nothing on top
  const touching = (top, bottom) =>
    top.y > bottom.y + bottom.r * 0.5 && Math.abs(top.x - bottom.x) < bottom.r;
  const isHead = (ball) =>
    drag.current !== ball.id &&
    !ball.falling &&
    ball.vy === 0 &&
    balls.current.some((b) => touching(ball, b)) &&
    !balls.current.some((b) => touching(b, ball));

  // The body is the ball directly under a head
  const bodies = balls.current
    .filter(isHead)
    .map((head) => balls.current.find((b) => touching(head, b)));

  // One twig arm with three fingers. side: -1 = left, 1 = right
  const arm = (ball, side) => {
    const x = ball.x + side * ball.r * 0.85;
    const y = H - ball.y;
    const len = ball.r * 1.1;
    const hx = x + side * len;
    const hy = y - len * 0.45;
    const f = len * 0.3;
    return (
      `M${x},${y} L${hx},${hy} ` +
      `M${hx},${hy} l${side * f},${-f * 0.9} ` +
      `M${hx},${hy} l${side * f * 1.2},0 ` +
      `M${hx},${hy} l${side * f * 0.6},${f * 0.8}`
    );
  };

  // Where should a pupil sit so it looks at the cursor?
  const pupil = (ball, dx) => {
    const box = svgRef.current.getBoundingClientRect();
    const ex = ball.x + dx;
    const ey = H - ball.y - ball.r * 0.2;
    const angle = Math.atan2(
      mouse.current.y - (box.top + ey),
      mouse.current.x - (box.left + ex)
    );
    const reach = ball.r * 0.09;
    return { cx: ex + Math.cos(angle) * reach, cy: ey + Math.sin(angle) * reach };
  };

  return (
    <div ref={wrapRef} style={{ position: "relative" }}>
      {children}
      <svg
        className="snow-play"
        ref={svgRef}
        width={card?.offsetWidth ?? "100%"}
        height={H}
        style={{
          position: "absolute",
          left: card?.offsetLeft ?? 0,
          top: (card?.offsetTop ?? 0) - H + 4,
          overflow: "visible",
          pointerEvents: "none", // only the snow itself catches the mouse
          zIndex: 20,
        }}
      >
        <defs>
          <radialGradient id="snowShade" cx="35%" cy="30%" r="75%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="70%" stopColor="#eef6ff" />
            <stop offset="100%" stopColor="#bcd0e8" />
          </radialGradient>
        </defs>
        <path
          d={pile}
          fill="#eef6ff"
          stroke="transparent" // invisible border: easier to touch
          strokeWidth="20"
          onPointerDown={(e) => e.preventDefault()} // no text selecting
          style={{ pointerEvents: "auto", touchAction: "none", cursor: "grab" }}
        />
        {/* invisible strip: a bigger target for fingers */}
        <rect
          x="0"
          y={H - 32}
          width="100%"
          height="40"
          fill="transparent"
          style={{ pointerEvents: "auto", touchAction: "none" }}
          onPointerDown={(e) => e.preventDefault()}
        />
        {balls.current.map((ball) => {
          const cy = H - ball.y;
          const r = ball.r;
          return (
            <g
              key={ball.id}
              onPointerDown={(e) => startDrag(e, ball.id)}
              style={{
                pointerEvents: "auto",
                touchAction: "none",
                cursor: "grab",
                opacity: ball.falling ? clamp(1 + ball.y / 400, 0, 1) : 1,
              }}
            >
              <path
                d={roughPath(r, ball.id % 1000)}
                transform={`translate(${ball.x} ${cy}) rotate(${(ball.angle * 180) / Math.PI})`}
                fill="url(#snowShade)"
              />
              {isHead(ball) && (
                <>
                  {[-r * 0.35, r * 0.35].map((dx) => (
                    <g key={dx}>
                      <circle cx={ball.x + dx} cy={cy - r * 0.2} r={r * 0.22}
                        fill="#fff" stroke="#334" />
                      <circle {...pupil(ball, dx)} r={r * 0.12} fill="#111" />
                    </g>
                  ))}
                  <path
                    d={`M${ball.x},${cy} l${r * 0.7},${r * 0.15} l${-r * 0.7},${r * 0.15} Z`}
                    fill="#ff8a2a"
                  />
                </>
              )}
            </g>
          );
        })}
        {bits.current.map((c) => (
          <circle key={c.id} cx={c.x} cy={H - c.y} r={c.r} fill="#eef6ff" />
        ))}
        {bodies.map((body) => (
          <path
            key={body.id}
            d={`${arm(body, -1)} ${arm(body, 1)}`}
            stroke="#8b5a2b"
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
          />
        ))}
      </svg>
    </div>
  );
}
