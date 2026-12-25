import { useEffect, useState } from "react";
import "./christmas.css";

// Creates random flakes once, so they don't jump on every re-render
const makeFlakes = (count) =>
  Array.from({ length: count }, (_, i) => ({
    id: i,
    left: Math.random() * 100,        // start position (% of width)
    size: 3 + Math.random() * 5,      // px
    duration: 8 + Math.random() * 10, // seconds to fall
    delay: -Math.random() * 18,       // negative = snow already on screen
    drift: -40 + Math.random() * 80,  // sideways movement in px
    opacity: 0.4 + Math.random() * 0.5,
  }));

export default function ChristmasTheme() {
  const [on, setOn] = useState(
    () => localStorage.getItem("christmas") !== "off"
  );
  const [flakes] = useState(() => makeFlakes(60));

  useEffect(() => {
    document.body.classList.toggle("christmas", on);
    localStorage.setItem("christmas", on ? "on" : "off");
  }, [on]);

  return (
    <>
      {on && (
        <div className="snow" aria-hidden="true">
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
