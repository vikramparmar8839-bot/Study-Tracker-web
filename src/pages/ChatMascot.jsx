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

/* flat, matte colours: [base, shade] */
const SKIN = [["#f4d2b4", "#e3b290"], ["#eebf99", "#d9a27a"], ["#d6a07a", "#bb8260"], ["#b98560", "#9c6a49"]];
const HAIR = [["#6b4630", "#4a2e1f"], ["#54402f", "#352619"], ["#8a5f3a", "#63401f"], ["#3a2f2b", "#201815"]];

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
        <rect key={i} x={fx - 2.2} y="0" width="4.4" height="10" rx="2.2" fill={skin} />
      ))}
      <path d="M-4.6 2V8M-0.1 2V8M4.4 2V8" stroke={skinD} strokeWidth="0.9" strokeLinecap="round" />
      <ellipse cx="-10" cy="-4" rx="3.5" ry="5" fill={skin} transform="rotate(-25 -10 -4)" />
    </g>
  );
}

function Mascot({ name, typing, index, size }) {
  const h = hashOf(name);
  const [skin, skinD] = SKIN[h % SKIN.length];
  const [hair, hairD] = HAIR[Math.floor(h / 5) % HAIR.length];
  const hue = Math.floor(h / 31) % 360;
  const hood = `hsl(${hue} 34% 52%)`;
  const hoodD = `hsl(${hue} 32% 42%)`;
  const hoodS = `hsl(${hue} 32% 34%)`;

  return (
    <div
      className={`cm-person ${typing ? "is-typing" : "is-idle"}`}
      style={{ animationDelay: `${index * 0.1}s`, zIndex: typing ? 5 : 1 }}
      title={name}
    >
      <svg viewBox="0 0 150 128" width={size} height={(size * 128) / 150} overflow="visible">
        {/* hoodie */}
        <path d="M34 128 C34 102 48 94 75 94 C102 94 116 102 116 128 Z" fill={hood} />
        <path d="M34 128 C34 108 40 99 52 96 C46 106 46 118 48 128 Z" fill={hoodS} opacity=".25" />
        <path d="M56 93 C60 108 90 108 94 93 C88 99 62 99 56 93 Z" fill={hoodS} opacity=".55" />
        <path d="M69 101 V115 M81 101 V115" stroke="#eef3ee" strokeWidth="2.2" strokeLinecap="round" opacity=".85" />

        {/* neck, ears, head: flat skin, one soft shade */}
        <rect x="65" y="80" width="20" height="18" rx="8" fill={skinD} />
        <ellipse cx="44" cy="62" rx="6" ry="8" fill={skin} />
        <ellipse cx="106" cy="62" rx="6" ry="8" fill={skin} />
        <ellipse cx="45" cy="63" rx="2.6" ry="4" fill={skinD} opacity=".6" />
        <ellipse cx="105" cy="63" rx="2.6" ry="4" fill={skinD} opacity=".6" />
        <ellipse cx="75" cy="60" rx="31" ry="30" fill={skin} />
        <path d="M75 90 C95 90 106 74 105 58 C101 76 92 84 75 84 C62 84 54 80 50 74 C54 84 62 90 75 90 Z" fill={skinD} opacity=".35" />

        {/* curly hair: dark layer behind, base layer on top, no highlights */}
        <g fill={hairD}>
          <circle cx="51" cy="42" r="11" /><circle cx="63" cy="33" r="12" /><circle cx="78" cy="30" r="12" />
          <circle cx="92" cy="34" r="12" /><circle cx="102" cy="44" r="10" />
          <circle cx="46" cy="54" r="7" /><circle cx="105" cy="54" r="7" />
        </g>
        <g fill={hair}>
          <circle cx="50" cy="39" r="10.5" /><circle cx="62" cy="30" r="11.5" /><circle cx="77" cy="27" r="11.5" />
          <circle cx="91" cy="31" r="11.5" /><circle cx="101" cy="41" r="9.5" />
          <circle cx="45" cy="51" r="6.5" /><circle cx="106" cy="51" r="6.5" />
          <circle cx="68" cy="40" r="8" /><circle cx="83" cy="39" r="8" /><circle cx="94" cy="44" r="6" />
        </g>

        {/* face: simple, matte */}
        <g className="cm-eyes">
          <ellipse cx="63" cy="62" rx="3.4" ry="4.2" fill="#33241d" />
          <ellipse cx="87" cy="62" rx="3.4" ry="4.2" fill="#33241d" />
        </g>
        <path d="M57 54 Q63 51 69 53 M81 53 Q87 51 93 54" stroke={hairD} strokeWidth="2.2" strokeLinecap="round" fill="none" />
        <path d="M73 66 Q75 70 77.5 69" stroke={skinD} strokeWidth="1.6" strokeLinecap="round" fill="none" />
        <ellipse cx="55" cy="72" rx="5" ry="3" fill="#e7897a" opacity=".2" />
        <ellipse cx="95" cy="72" rx="5" ry="3" fill="#e7897a" opacity=".2" />
        <path d="M68 76 Q75 81 82 76" stroke="#9a5546" strokeWidth="2" strokeLinecap="round" fill="none" />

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
          <ellipse cx="93" cy="80" rx="8" ry="7" fill={skin} />
          <path d="M89 76V82M93 75V82M97 76V82" stroke={skinD} strokeWidth="0.9" strokeLinecap="round" />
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
