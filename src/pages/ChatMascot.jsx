import React from "react";

/**
 * ChatMascot (group version)
 * One soft-shaded character per person in the chat, peeking over the top edge
 * of the message box. Each person gets their own look (skin, hair, hoodie colour)
 * derived from their name, so the same person always looks the same.
 *
 *  - not typing: both hands grip the top edge of the message box
 *  - typing:     right hand lifts to the chin and a thought bubble appears
 *
 * Usage (wrapper around the input bar must be position: relative):
 *   <div style={{ position: "relative" }}>
 *     <ChatMascot
 *       people={[
 *         { key: "vikram", name: "Vikram Parmar", typing: false },
 *         { key: "you",    name: "Me",            typing: message.length > 0 },
 *       ]}
 *     />
 *     <input ... />
 *   </div>
 */

const SKIN = [["#fbd8bb", "#eaaf86"], ["#f2c29b", "#d99a72"], ["#d9a077", "#b87c55"], ["#b9835c", "#946141"]];
const HAIR = [["#7a4e34", "#4a2c1d"], ["#5b4636", "#2f2219"], ["#a0703f", "#6e4624"], ["#3a2e2a", "#1a1412"]];

function hashOf(str) {
  let h = 7;
  for (let i = 0; i < str.length; i += 1) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

function Hand({ x, y, flip = false, skin, skinD }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`}>
      <ellipse cx="0" cy="-2" rx="11" ry="8" fill={skin} />
      {[-7, -2.5, 2, 6.5].map((fx, i) => (
        <rect key={i} x={fx - 2.2} y="0" width="4.4" height="10" rx="2.2" fill={skin} stroke={skinD} strokeWidth="0.8" />
      ))}
      <ellipse cx="-10" cy="-4" rx="3.5" ry="5" fill={skin} transform="rotate(-25 -10 -4)" />
    </g>
  );
}

function Mascot({ name, typing, index, size }) {
  const h = hashOf(name);
  const [skinL, skinD] = SKIN[h % SKIN.length];
  const [hairL, hairD] = HAIR[Math.floor(h / 5) % HAIR.length];
  const hue = Math.floor(h / 31) % 360;
  const hoodL = `hsl(${hue} 45% 62%)`;
  const hoodD = `hsl(${hue} 42% 45%)`;
  const hoodS = `hsl(${hue} 40% 36%)`;
  const id = `cm${h}`;
  const skin = `url(#${id}s)`;

  return (
    <div
      className={`cm-person ${typing ? "is-typing" : "is-idle"}`}
      style={{ animationDelay: `${index * 0.1}s`, zIndex: typing ? 5 : 1 }}
      title={name}
    >
      <svg viewBox="0 0 150 128" width={size} height={(size * 128) / 150} overflow="visible">
        <defs>
          <radialGradient id={`${id}s`} cx="40%" cy="35%" r="75%">
            <stop offset="0" stopColor={skinL} /><stop offset="1" stopColor={skinD} />
          </radialGradient>
          <radialGradient id={`${id}h`} cx="40%" cy="30%" r="80%">
            <stop offset="0" stopColor={hairL} /><stop offset="1" stopColor={hairD} />
          </radialGradient>
          <linearGradient id={`${id}t`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={hoodL} /><stop offset="1" stopColor={hoodD} />
          </linearGradient>
        </defs>

        <path d="M34 128 C34 102 48 94 75 94 C102 94 116 102 116 128 Z" fill={`url(#${id}t)`} />
        <path d="M58 94 C62 106 88 106 92 94 C88 100 62 100 58 94 Z" fill={hoodS} opacity=".55" />
        <path d="M70 100 V114 M80 100 V114" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".75" />

        <rect x="66" y="82" width="18" height="16" rx="7" fill={skinD} />
        <ellipse cx="44" cy="62" rx="6" ry="8" fill={skin} />
        <ellipse cx="106" cy="62" rx="6" ry="8" fill={skin} />
        <ellipse cx="75" cy="60" rx="31" ry="30" fill={skin} />

        <g fill={`url(#${id}h)`}>
          <circle cx="50" cy="40" r="11" /><circle cx="62" cy="31" r="12" /><circle cx="77" cy="28" r="12" />
          <circle cx="91" cy="32" r="12" /><circle cx="101" cy="42" r="10" /><circle cx="45" cy="52" r="7" />
          <circle cx="106" cy="52" r="7" /><circle cx="70" cy="40" r="9" /><circle cx="86" cy="40" r="9" />
        </g>

        <g className="cm-eyes">
          <ellipse cx="63" cy="62" rx="4.2" ry="5" fill="#2b2230" />
          <ellipse cx="87" cy="62" rx="4.2" ry="5" fill="#2b2230" />
          <circle cx="64.4" cy="60.2" r="1.4" fill="#fff" /><circle cx="88.4" cy="60.2" r="1.4" fill="#fff" />
        </g>
        <path d="M56 53 Q63 49 70 52 M80 52 Q87 49 94 53" stroke={hairD} strokeWidth="2.4" strokeLinecap="round" fill="none" />
        <ellipse cx="55" cy="72" rx="5" ry="3" fill="#f08a7a" opacity=".35" />
        <ellipse cx="95" cy="72" rx="5" ry="3" fill="#f08a7a" opacity=".35" />
        <path d="M67 75 Q75 82 83 75" stroke="#8a4a3a" strokeWidth="2.4" strokeLinecap="round" fill="none" />

        {/* left hand: always holding the box */}
        <path d="M44 100 L26 120" stroke={hoodD} strokeWidth="15" strokeLinecap="round" />
        <Hand x={22} y={120} skin={skin} skinD={skinD} />

        {/* right hand: on the box when idle */}
        <g className="cm-down">
          <path d="M106 100 L124 120" stroke={hoodD} strokeWidth="15" strokeLinecap="round" />
          <Hand x={128} y={120} flip skin={skin} skinD={skinD} />
        </g>
        {/* ...and at the chin when typing */}
        <g className="cm-up">
          <path d="M106 102 Q118 92 96 82" stroke={hoodD} strokeWidth="15" strokeLinecap="round" fill="none" />
          <ellipse cx="93" cy="80" rx="8" ry="7" fill={skin} stroke={skinD} strokeWidth="1" />
        </g>
      </svg>

      <div className="cm-bubble"><span /><span /><span /></div>
    </div>
  );
}

export default function ChatMascot({ people = [], left = 20, size = 96 }) {
  const typers = people.filter((p) => p.typing).map((p) => p.name);
  if (!people.length) return null;

  return (
    <div className="cm-row" style={{ left }}>
      <style>{css}</style>
      <span className="cm-sr" role="status" aria-live="polite">
        {typers.length ? `${typers.join(", ")} ${typers.length > 1 ? "are" : "is"} typing` : ""}
      </span>
      {people.map((p, i) => (
        <Mascot key={p.key} name={p.name} typing={!!p.typing} index={i} size={size} />
      ))}
    </div>
  );
}

const css = `
.cm-row {
  position: absolute;
  bottom: calc(100% - 4px);   /* hands sit on the top edge of the box */
  display: flex; align-items: flex-end;
  z-index: 5; pointer-events: none; line-height: 0;
}
.cm-person { position: relative; margin-right: -10px; animation: cm-in .35s cubic-bezier(.2,.9,.3,1.2) both; }
@keyframes cm-in { from { transform: translateY(40%); opacity: 0; } to { transform: none; opacity: 1; } }

.cm-up   { opacity: 0; transform: translateY(8px); }
.cm-down { opacity: 1; }
.cm-up, .cm-down { transition: opacity .25s ease, transform .25s ease; }
.is-typing .cm-up   { opacity: 1; transform: none; }
.is-typing .cm-down { opacity: 0; transform: translateY(8px); }

.cm-eyes { transform-origin: 75px 62px; animation: cm-blink 4.5s infinite; }
@keyframes cm-blink { 0%, 94%, 100% { transform: scaleY(1); } 97% { transform: scaleY(.1); } }

.cm-bubble {
  position: absolute; top: -10px; left: 70%;
  display: flex; gap: 4px; align-items: center;
  padding: 7px 10px; border-radius: 14px;
  background: rgba(255,255,255,.95); box-shadow: 0 2px 8px rgba(0,0,0,.25);
  opacity: 0; transform: scale(.7); transform-origin: left bottom;
  transition: opacity .2s ease, transform .2s ease;
}
.is-typing .cm-bubble { opacity: 1; transform: scale(1); }
.cm-bubble span { width: 5px; height: 5px; border-radius: 50%; background: #8b8b99; animation: cm-dot 1.1s infinite ease-in-out; }
.cm-bubble span:nth-child(2) { animation-delay: .15s; }
.cm-bubble span:nth-child(3) { animation-delay: .3s; }
@keyframes cm-dot { 0%, 60%, 100% { transform: translateY(0); } 30% { transform: translateY(-4px); } }

.cm-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }

@media (prefers-reduced-motion: reduce) {
  .cm-eyes, .cm-bubble span, .cm-person { animation: none; }
}
`;
