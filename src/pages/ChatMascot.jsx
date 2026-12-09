import React from "react";

/**
 * ChatMascot (group version, "peeking" style)
 * Each person in the chat peeks up from behind the top edge of the message box:
 * only the eyes and hair are visible (the rest is hidden behind the box),
 * with both hands resting on the edge and the fingers hooked over it.
 *
 *  - not typing: both hands hold the edge of the box
 *  - typing:     right hand rises beside the head and waves, thought bubble appears
 *
 * Put it right above the input bar inside a zero-height, position: relative anchor
 * (GroupChat.jsx already does this).
 */

const SKIN = [["#f4d2b4", "#e3b290"], ["#eebf99", "#d9a27a"], ["#d6a07a", "#bb8260"], ["#b98560", "#9c6a49"]];
const HAIR = [["#6b4630", "#4a2e1f"], ["#54402f", "#352619"], ["#8a5f3a", "#63401f"], ["#3a2f2b", "#201815"]];

const EDGE = 74; // y (in the 150-wide viewBox) where the message box edge cuts the character

function hashOf(str) {
  let h = 7;
  for (let i = 0; i < str.length; i += 1) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

/* A hand holding the edge: back of the hand sits on the edge, fingers hang over it. Origin = the edge. */
function GripHand({ x, flip = false, skin, skinD }) {
  return (
    <g transform={`translate(${x} ${EDGE}) scale(${flip ? -0.78 : 0.78} 0.78)`}>
      <ellipse cx="0" cy="-4" rx="10.5" ry="7.5" fill={skin} />
      {[-6.2, -2.1, 2.1, 6.2].map((fx, i) => (
        <rect key={i} x={fx - 2} y="-3" width="4" height="13" rx="2" fill={skin} />
      ))}
      <path d="M-4.1 2V9M0 2V9.5M4.1 2V9" stroke={skinD} strokeWidth="0.9" strokeLinecap="round" />
      <ellipse cx="-10.6" cy="-5" rx="2.8" ry="4.4" fill={skin} transform="rotate(-24 -10.6 -5)" />
    </g>
  );
}

function Mascot({ name, typing, index, size }) {
  const h = hashOf(name);
  const [skin, skinD] = SKIN[h % SKIN.length];
  const [hair, hairD] = HAIR[Math.floor(h / 5) % HAIR.length];
  const hue = Math.floor(h / 31) % 360;
  const sleeve = `hsl(${hue} 34% 46%)`;
  const visibleH = (size * EDGE) / 150;

  return (
    <div
      className={`cm-person ${typing ? "is-typing" : "is-idle"}`}
      style={{ width: size, height: visibleH, zIndex: typing ? 5 : 1 }}
      title={name}
    >
      {/* head: clipped at the box edge so only the top of the head peeks out */}
      <div className="cm-clip" style={{ animationDelay: `${index * 0.1}s` }}>
        <svg viewBox={`0 0 150 ${EDGE}`} width={size} height={visibleH} style={{ display: "block" }}>
          <ellipse cx="44" cy="62" rx="6" ry="8" fill={skin} />
          <ellipse cx="106" cy="62" rx="6" ry="8" fill={skin} />
          <ellipse cx="45" cy="63" rx="2.6" ry="4" fill={skinD} opacity=".6" />
          <ellipse cx="105" cy="63" rx="2.6" ry="4" fill={skinD} opacity=".6" />
          <ellipse cx="75" cy="60" rx="31" ry="30" fill={skin} />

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

          <g className="cm-eyes">
            <ellipse cx="63" cy="62" rx="3.4" ry="4.2" fill="#33241d" />
            <ellipse cx="87" cy="62" rx="3.4" ry="4.2" fill="#33241d" />
          </g>
          <path d="M57 54 Q63 51 69 53 M81 53 Q87 51 93 54" stroke={hairD} strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <path d="M73 66 Q75 70 77.5 69" stroke={skinD} strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <ellipse cx="55" cy="72" rx="5" ry="3" fill="#e7897a" opacity=".2" />
          <ellipse cx="95" cy="72" rx="5" ry="3" fill="#e7897a" opacity=".2" />
          <path d="M68 76 Q75 81 82 76" stroke="#9a5546" strokeWidth="2" strokeLinecap="round" fill="none" />

          {/* typing: right arm rises from behind the box beside the head and waves */}
          <g className="cm-up">
            <g className="cm-wave">
              <path d={`M114 ${EDGE + 8} L116 60`} stroke={sleeve} strokeWidth="11" strokeLinecap="butt" fill="none" />
              <ellipse cx="116" cy="56" rx="7" ry="7" fill={skin} />
              {[-4.5, -1.5, 1.5, 4.5].map((fx, i) => (
                <rect key={i} x={116 + fx - 1.5} y={45 - (i === 0 || i === 3 ? 0 : 2)} width="3" height="10" rx="1.5" fill={skin} />
              ))}
              <ellipse cx="108.8" cy="57" rx="2.2" ry="3.6" fill={skin} transform="rotate(30 108.8 57)" />
            </g>
          </g>
        </svg>
      </div>

      {/* hands: drawn in front of the box so the fingers hook over its edge */}
      <svg className="cm-hands" viewBox={`0 0 150 ${EDGE}`} width={size} height={visibleH} overflow="visible">
        <GripHand x={38} skin={skin} skinD={skinD} />
        <g className="cm-down">
          <GripHand x={112} flip skin={skin} skinD={skinD} />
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
.cm-person { position: relative; flex: none; margin: 0 -14px; }

/* head is cut off at the box edge: only the top peeks out */
.cm-clip { position: absolute; inset: 0; overflow: hidden; }
.cm-clip svg { animation: cm-rise .5s cubic-bezier(.2,1.3,.4,1) both; animation-delay: inherit; }
.cm-hands { position: absolute; left: 0; top: 0; animation: cm-hands-in .3s ease-out .25s both; }
@keyframes cm-rise { from { transform: translateY(100%); } to { transform: none; } }
@keyframes cm-hands-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }

.cm-up   { opacity: 0; transform: translateY(16px); }
.cm-down { opacity: 1; }
.cm-up, .cm-down { transition: opacity .25s ease, transform .25s ease; }
.is-typing .cm-up   { opacity: 1; transform: none; }
.is-typing .cm-down { opacity: 0; transform: translateY(6px); }

.cm-wave { transform-box: fill-box; transform-origin: 50% 100%; }
.is-typing .cm-wave { animation: cm-wave 1s ease-in-out infinite; }
@keyframes cm-wave { 0%, 100% { transform: rotate(-8deg); } 50% { transform: rotate(10deg); } }

.cm-eyes { transform-origin: 75px 62px; animation: cm-blink 4.5s infinite; }
@keyframes cm-blink { 0%, 94%, 100% { transform: scaleY(1); } 97% { transform: scaleY(.1); } }

.cm-bubble {
  position: absolute; top: -28px; left: 66%;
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
  .cm-eyes, .cm-bubble span, .cm-clip svg, .cm-hands, .cm-wave { animation: none !important; }
}
`;
