import React from "react";

/**
 * ChatMascot (group version)
 * Each person in the chat pops up from behind the top edge of the message box,
 * visible down to the chest, with both hands holding the edge of the box.
 *
 *  - not typing: both hands hold the edge of the box
 *  - typing:     right hand goes to the chin (thinking) and a thought bubble appears
 *
 * Put it right above the input bar inside a zero-height, position: relative anchor
 * (GroupChat.jsx already does this).
 */

const SKIN = [["#f4d2b4", "#e3b290"], ["#eebf99", "#d9a27a"], ["#d6a07a", "#bb8260"], ["#b98560", "#9c6a49"]];
const HAIR = [["#6b4630", "#4a2e1f"], ["#54402f", "#352619"], ["#8a5f3a", "#63401f"], ["#3a2f2b", "#201815"]];

const EDGE = 116; // y (in the 150-wide viewBox) where the box edge cuts the character: chest height

function hashOf(str) {
  let h = 7;
  for (let i = 0; i < str.length; i += 1) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

/* A small hand holding the edge: back of the hand on the edge, fingers hooked over it, thumb on the inner side (toward the other hand). Origin = the edge. */
function GripHand({ x, flip = false, skin, skinD }) {
  return (
    <g transform={`translate(${x} ${EDGE}) scale(${flip ? -0.78 : 0.78} 0.78)`}>
      <ellipse cx="0" cy="-4" rx="10.5" ry="7.5" fill={skin} />
      {[-6.2, -2.1, 2.1, 6.2].map((fx, i) => (
        <rect key={i} x={fx - 2} y="-3" width="4" height="13" rx="2" fill={skin} />
      ))}
      <path d="M-4.1 2V9M0 2V9.5M4.1 2V9" stroke={skinD} strokeWidth="0.9" strokeLinecap="round" />
      <ellipse cx="10.6" cy="-5" rx="2.8" ry="4.4" fill={skin} transform="rotate(24 10.6 -5)" />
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
  const visibleH = (size * EDGE) / 150;

  return (
    <div
      className={`cm-person ${typing ? "is-typing" : "is-idle"}`}
      style={{ width: size, height: visibleH, zIndex: typing ? 5 : 1 }}
      title={name}
    >
      {/* character: clipped at the box edge, so it pops up to the chest */}
      <div className="cm-clip" style={{ animationDelay: `${index * 0.1}s` }}>
        <svg viewBox={`0 0 150 ${EDGE}`} width={size} height={visibleH} style={{ display: "block" }}>
          {/* hoodie */}
          <clipPath id={`cmb${h}`}><path d="M32 128 C32 106 46 95 75 95 C104 95 118 106 118 128 Z" /></clipPath>
          <path d="M32 128 C32 106 46 95 75 95 C104 95 118 106 118 128 Z" fill={hood} />
          <path d="M32 128 C32 109 38 100 50 97 C45 107 45 118 47 128 Z" fill={hoodS} opacity=".25" />
          <path d="M56 94 C60 108 90 108 94 94 C88 100 62 100 56 94 Z" fill={hoodS} opacity=".55" />
          <path d="M69 101 V115 M81 101 V115" stroke="#eef3ee" strokeWidth="2.2" strokeLinecap="round" opacity=".85" />

          {/* idle arms: sleeves go down to the hands on the edge */}
          <g clipPath={`url(#cmb${h})`}>
            <path d="M45 98 L42 122" stroke={hoodD} strokeWidth="15" strokeLinecap="butt" />
            <g className="cm-down">
              <path d="M105 98 L108 122" stroke={hoodD} strokeWidth="15" strokeLinecap="butt" />
            </g>
          </g>

          {/* neck, ears, head */}
          <rect x="65" y="80" width="20" height="18" rx="8" fill={skinD} />
          <ellipse cx="44" cy="62" rx="6" ry="8" fill={skin} />
          <ellipse cx="106" cy="62" rx="6" ry="8" fill={skin} />
          <ellipse cx="45" cy="63" rx="2.6" ry="4" fill={skinD} opacity=".6" />
          <ellipse cx="105" cy="63" rx="2.6" ry="4" fill={skinD} opacity=".6" />
          <ellipse cx="75" cy="60" rx="31" ry="30" fill={skin} />
          <path d="M75 90 C95 90 106 74 105 58 C101 76 92 84 75 84 C62 84 54 80 50 74 C54 84 62 90 75 90 Z" fill={skinD} opacity=".35" />

          {/* curly hair: dark layer behind, base layer on top */}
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

          {/* face */}
          <g className="cm-eyes">
            <ellipse cx="63" cy="62" rx="3.4" ry="4.2" fill="#33241d" />
            <ellipse cx="87" cy="62" rx="3.4" ry="4.2" fill="#33241d" />
          </g>
          <path d="M57 54 Q63 51 69 53 M81 53 Q87 51 93 54" stroke={hairD} strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <path d="M73 66 Q75 70 77.5 69" stroke={skinD} strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <ellipse cx="55" cy="72" rx="5" ry="3" fill="#e7897a" opacity=".2" />
          <ellipse cx="95" cy="72" rx="5" ry="3" fill="#e7897a" opacity=".2" />
          <path d="M68 76 Q75 81 82 76" stroke="#9a5546" strokeWidth="2" strokeLinecap="round" fill="none" />

          {/* typing only: right arm comes up and the hand rests on the chin */}
          <g className="cm-up">
            <path d="M104 106 Q116 96 98 86" stroke={hoodD} strokeWidth="14" strokeLinecap="round" fill="none" />
            <ellipse cx="92" cy="83" rx="7.5" ry="6.5" fill={skin} />
            <path d="M88.4 79.5V84.5M92 78.5V84.5M95.6 79.5V84.5" stroke={skinD} strokeWidth="0.8" strokeLinecap="round" />
          </g>
        </svg>
      </div>

      {/* hands: drawn in front of the box so the fingers hook over its edge */}
      <svg className="cm-hands" viewBox={`0 0 150 ${EDGE}`} width={size} height={visibleH} overflow="visible">
        <GripHand x={42} skin={skin} skinD={skinD} />
        <g className="cm-down">
          <GripHand x={108} flip skin={skin} skinD={skinD} />
        </g>
      </svg>

      <div className="cm-bubble"><span /><span /><span /></div>
    </div>
  );
}

export default function ChatMascot({ people = [], left = 20, size = 84 }) {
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
  bottom: -2px;               /* edge of the message box (2px tucked in so there is no gap) */
  display: flex; align-items: flex-end;
  z-index: 5; pointer-events: none; line-height: 0;
}
.cm-person { position: relative; flex: none; margin: 0 -8px; }

/* cut off at the box edge: the character pops up from behind it */
.cm-clip { position: absolute; inset: 0; overflow: hidden; }
.cm-clip svg { animation: cm-rise .5s cubic-bezier(.2,1.3,.4,1) both; animation-delay: inherit; }
.cm-hands { position: absolute; left: 0; top: 0; animation: cm-hands-in .3s ease-out .25s both; }
@keyframes cm-rise { from { transform: translateY(100%); } to { transform: none; } }
@keyframes cm-hands-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }

/* typing: right hand moves from the box edge to the chin */
.cm-up   { opacity: 0; transform: translateY(10px); }
.cm-down { opacity: 1; }
.cm-up, .cm-down { transition: opacity .25s ease, transform .25s ease; }
.is-typing .cm-up   { opacity: 1; transform: none; }
.is-typing .cm-down { opacity: 0; transform: translateY(6px); }

.cm-eyes { transform-origin: 75px 62px; animation: cm-blink 4.5s infinite; }
@keyframes cm-blink { 0%, 94%, 100% { transform: scaleY(1); } 97% { transform: scaleY(.1); } }

.cm-bubble {
  position: absolute; top: -24px; left: 66%;
  display: flex; gap: 4px; align-items: center;
  padding: 7px 11px; border-radius: 14px;
  background: #fff; box-shadow: 0 3px 10px rgba(0,0,0,.3);
  opacity: 0; transform: scale(.6); transform-origin: left bottom;
  transition: opacity .2s ease, transform .25s cubic-bezier(.2,1.6,.4,1);
}
.is-typing .cm-bubble { opacity: 1; transform: scale(1); }
.cm-bubble span { width: 5px; height: 5px; border-radius: 50%; background: #8b8b99; animation: cm-dot 1.1s infinite ease-in-out; }
.cm-bubble span:nth-child(2) { animation-delay: .15s; }
.cm-bubble span:nth-child(3) { animation-delay: .3s; }
@keyframes cm-dot { 0%, 60%, 100% { transform: translateY(0); } 30% { transform: translateY(-4px); } }

.cm-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }

@media (prefers-reduced-motion: reduce) {
  .cm-eyes, .cm-bubble span, .cm-clip svg, .cm-hands { animation: none !important; }
}
`;
