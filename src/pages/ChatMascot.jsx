import React, { useEffect, useState } from "react";

/**
 * ChatMascot (group version)
 * Each person in the chat pops up from behind the top edge of the message box,
 * visible down to the chest, with both hands holding the edge of the box.
 *
 *  - joins:      pops up from behind the box
 *  - leaves:     sinks back down, then is removed
 *  - not typing: both hands hold the edge of the box
 *  - typing:     right hand goes to the chin (thinking) and a thought bubble appears
 *
 * Put it right above the input bar inside a zero-height, position: relative anchor
 * (GroupChat.jsx already does this).
 */

const SKIN = "#f7d6b5";
const SKIN_D = "#c99573";
const LOOKS = {
  boy: { hood: "#5561b8", hoodD: "#434d9c", cord: "#dfe2fa", brow: "#6b432b" },
  girl: { hood: "#d9668f", hoodD: "#b94d75", cord: "#ffe0ea", brow: "#3d261c" },
};
const LEAVE_MS = 450;
const NOBODY = [];

const EDGE = 116; // y (in the 150-wide viewBox) where the box edge cuts the character: chest height

function hashOf(str) {
  let h = 7;
  for (let i = 0; i < str.length; i += 1) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

/* Rounded mitten hand with two finger lines, resting on the box edge. x = centre in the viewBox. */
function GripHand({ x }) {
  return (
    <g transform={`translate(${x} ${EDGE})`}>
      <rect x="-10" y="-6.4" width="20" height="14.3" rx="6.4" fill={SKIN} stroke={SKIN_D} strokeWidth="0.75" />
      <path d="M-3.6 0.7V7.1M3.6 0.7V7.1" stroke={SKIN_D} strokeWidth="0.75" strokeLinecap="round" />
    </g>
  );
}

function BoyHead() {
  return (
    <g>
      <g fill="#f2c9a5"><circle cx="-30" cy="2" r="7" /><circle cx="30" cy="2" r="7" /></g>
      <circle r="31" fill={SKIN} />
      <g fill="#6b432b">
        <circle cx="-25" cy="-18" r="12" /><circle cx="-13" cy="-29" r="14" /><circle cx="4" cy="-32" r="15" />
        <circle cx="19" cy="-26" r="13" /><circle cx="28" cy="-13" r="9" /><circle cx="-8" cy="-21" r="8" /><circle cx="9" cy="-21" r="8" />
      </g>
      <path d="M-31 -20q2-8 10-6M-18 -34q8-7 13 1M0 -40q9-5 12 5M17 -30q9-2 9 7M-11 -23q4-6 9-1M7 -23q5-5 9 1" fill="none" stroke="#8d5d3e" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  );
}

function GirlHead() {
  return (
    <g>
      <g fill="#f2c9a5"><circle cx="-30" cy="5" r="6" /><circle cx="30" cy="5" r="6" /></g>
      <circle r="31" fill={SKIN} />
      <path d="M-33 8Q-38 -38 2 -37Q38 -36 33 6Q24 -16 8 -22Q-8 -6 -28 -8Z" fill="#3d261c" />
      <path d="M-27 -17Q-18 -31 0 -33M-17 -14Q-2 -19 5 -29M13 -29Q25 -23 29 -10" fill="none" stroke="#654233" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M-31 -2Q-35 14 -28 22" fill="none" stroke="#3d261c" strokeWidth="4" strokeLinecap="round" />
      <circle cx="25" cy="-24" r="6" fill="#ffd166" /><circle cx="25" cy="-24" r="2.5" fill="#e8913a" />
      <g fill="#ffd166"><circle cx="-31" cy="12" r="2.2" /><circle cx="31" cy="12" r="2.2" /></g>
    </g>
  );
}

function Mascot({ name, character, typing, leaving, index, size }) {
  const type = LOOKS[character] ? character : hashOf(name) % 2 ? "girl" : "boy";
  const { hood, hoodD, cord, brow } = LOOKS[type];
  const girl = type === "girl";
  const visibleH = (size * EDGE) / 150;

  return (
    <div
      className={`cm-person ${typing ? "is-typing" : "is-idle"}${leaving ? " is-leaving" : ""}`}
      style={{ width: size, height: visibleH, zIndex: typing ? 5 : 1 }}
      title={name}
    >
      {/* character: clipped at the box edge, so it pops up to the chest */}
      <div className="cm-clip" style={{ animationDelay: `${index * 0.1}s` }}>
        <svg viewBox={`0 0 150 ${EDGE}`} width={size} height={visibleH} style={{ display: "block" }}>
          {/* ponytail sits behind the body */}
          {girl && (
            <g transform="translate(75 60)">
              <ellipse cx="33" cy="-2" rx="14" ry="29" transform="rotate(-25 33 -2)" fill="#3d261c" />
              <path d="M33 -14Q45 0 42 20M27 -8Q37 4 36 18" fill="none" stroke="#654233" strokeWidth="1.8" strokeLinecap="round" />
            </g>
          )}

          {/* hoodie */}
          <g transform="translate(75 60)">
            <path d="M-34 62Q-32 30 0 30Q32 30 34 62Z" fill={hood} />
            <path d="M-21 33Q0 52 21 33Q11 28 0 29Q-11 28 -21 33Z" fill={hoodD} />
            <path d="M-7 43V56M7 43V56" stroke={cord} strokeWidth="1.8" strokeLinecap="round" />
            <path d="M-28 46Q-34 54 -31 62" fill="none" stroke={hoodD} strokeWidth="2" />
            <path className="cm-down" d="M28 46Q34 54 31 62" fill="none" stroke={hoodD} strokeWidth="2" />
          </g>

          {/* head and face */}
          <g transform="translate(75 60)">
            {girl ? <GirlHead /> : <BoyHead />}
            <path d="M-17 -8q6-3 11 0M6 -8q6-3 11 0" fill="none" stroke={brow} strokeWidth="2.3" strokeLinecap="round" />
            <g className="cm-eyes" fill="#2b1d16">
              <circle cx="-11" cy="2" r="4" /><circle cx="11" cy="2" r="4" />
              {girl && <path d="M-15 0l-4-3M15 0l4-3" stroke="#2b1d16" strokeWidth="1.6" strokeLinecap="round" />}
            </g>
            <path d="M-1 7q4 3 0 5" fill="none" stroke={SKIN_D} strokeWidth="1.6" strokeLinecap="round" />
            <g fill="#f0a3a0" opacity=".75"><circle cx="-20" cy="12" r="4" /><circle cx="20" cy="12" r="4" /></g>
            <path d="M-8 17Q0 24 8 17" fill="none" stroke="#8a4b3a" strokeWidth="2.5" strokeLinecap="round" />
          </g>

          {/* typing only: right arm comes up and the hand rests on the chin */}
          <g className="cm-up">
            <path d="M101 108 Q118 100 100 90" stroke={hoodD} strokeWidth="11" strokeLinecap="round" fill="none" />
            <rect x="83" y="77" width="19" height="14" rx="6.4" fill={SKIN} stroke={SKIN_D} strokeWidth="0.75" />
            <path d="M89 78V83M96 78V83" stroke={SKIN_D} strokeWidth="0.75" strokeLinecap="round" />
          </g>
        </svg>
      </div>

      {/* hands: drawn in front of the box so the fingers hook over its edge */}
      <svg className="cm-hands" viewBox={`0 0 150 ${EDGE}`} width={size} height={visibleH} overflow="visible">
        <GripHand x={47} />
        <g className="cm-down">
          <GripHand x={103} />
        </g>
      </svg>

      <div className="cm-bubble"><span /><span /><span /></div>
    </div>
  );
}

/* Keeps people who left on screen just long enough to animate out. */
function useLeaving(people) {
  const [list, setList] = useState(people);

  useEffect(() => {
    setList((prev) => {
      const now = new Map(people.map((p) => [p.key, p]));
      const kept = prev.map((p) => now.get(p.key) || { ...p, typing: false, leaving: true });
      const added = people.filter((p) => !prev.some((o) => o.key === p.key));
      return [...kept, ...added];
    });
  }, [people]);

  const gone = list.filter((p) => p.leaving).map((p) => p.key).join("|");
  useEffect(() => {
    if (!gone) return undefined;
    const t = setTimeout(() => setList((l) => l.filter((p) => !p.leaving)), LEAVE_MS);
    return () => clearTimeout(t);
  }, [gone]);

  return list;
}

export default function ChatMascot({ people = NOBODY, left = 20, size = 84 }) {
  const list = useLeaving(people);
  const typers = people.filter((p) => p.typing).map((p) => p.name);
  if (!list.length) return null;

  return (
    <div className="cm-row" style={{ left }}>
      <style>{css}</style>
      <span className="cm-sr" role="status" aria-live="polite">
        {typers.length ? `${typers.join(", ")} ${typers.length > 1 ? "are" : "is"} typing` : ""}
      </span>
      {list.map((p, i) => (
        <Mascot key={p.key} name={p.name} character={p.character} typing={!!p.typing} leaving={!!p.leaving} index={i} size={size} />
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

/* leaving: sinks behind the box and the hands let go */
.is-leaving .cm-clip svg { animation: cm-sink .4s ease-in forwards; }
.is-leaving .cm-hands { animation: cm-hands-out .3s ease-in forwards; }
@keyframes cm-sink { to { transform: translateY(100%); } }
@keyframes cm-hands-out { from { opacity: 1; } to { opacity: 0; transform: translateY(6px); } }

/* typing: right hand moves from the box edge to the chin */
.cm-up   { opacity: 0; transform: translateY(10px); }
.cm-down { opacity: 1; }
.cm-up, .cm-down { transition: opacity .25s ease, transform .25s ease; }
.is-typing .cm-up   { opacity: 1; transform: none; }
.is-typing .cm-down { opacity: 0; transform: translateY(6px); }

.cm-eyes { transform-origin: 0px 2px; animation: cm-blink 4.5s infinite; }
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
