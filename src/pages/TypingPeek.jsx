import { useEffect, useRef, useState } from 'react';

/* Snapchat-style presence + typing.
   Everybody who is in the chat stays peeking up from the bottom edge, hand on chin.
   When one of them types, a thought bubble of bouncing dots pops up over their head.
   People slide in when they join and slide out when they leave.
   The look (skin, hair, hair style, shirt) is derived from the name, so the same person
   always gets the same character.
   people = [{ key, name, typing }] */

/* [light, base, shade] */
const SKIN = [
  ['#fde8d6', '#f7d3b5', '#e5b48f'],
  ['#f8d4b0', '#f1c19a', '#dba67c'],
  ['#e8b88a', '#d9a273', '#c28758'],
  ['#c98f63', '#b57c52', '#9b6540'],
  ['#a06b48', '#8a5a3b', '#734a2f'],
];
/* [highlight, base] natural hair colours */
const HAIR = [
  ['#4a3b2f', '#241b14'], ['#6d4d3a', '#43301f'], ['#b07a3f', '#7d4f22'], ['#e8c96f', '#c9a24a'],
  ['#d4645a', '#a8402f'],
];
const INK = '#241b14';
const IRIS = ['#5a3a22', '#3a2a1c', '#3f6a8a', '#4a6b3a'];
const LEAVE_MS = 260;

function hashOf(str) {
  let h = 7;
  for (let i = 0; i < str.length; i += 1) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

/* a realistic eye: almond shape, sclera, iris with pupil + catchlight, lid lines */
const Eye = ({ x, id, iris }) => {
  const shape = `M${x - 4.2} 33.3Q${x} 29.2 ${x + 4.2} 33.3Q${x} 36.4 ${x - 4.2} 33.3Z`;
  return (
    <g className="gc-eye">
      <clipPath id={`${id}e${Math.round(x)}`}><path d={shape} /></clipPath>
      <path d={shape} fill="#f3efec" />
      <g clipPath={`url(#${id}e${Math.round(x)})`}>
        <circle cx={x + 0.9} cy="32.7" r="2.5" fill={iris} />
        <circle cx={x + 0.9} cy="32.7" r="1.15" fill="#120d09" />
        <circle cx={x + 1.7} cy="31.8" r="0.7" fill="#fff" />
        <path d={`M${x - 4.5} 31.4Q${x} 27.8 ${x + 4.5} 31.4V30H${x - 4.5}Z`} fill="#000" fillOpacity="0.18" />
      </g>
      <path d={`M${x - 4.4} 33.4Q${x} 29 ${x + 4.4} 33.4`} stroke={INK} strokeWidth="1.3" strokeLinecap="round" fill="none" />
      <path d={`M${x - 3.2} 35.2Q${x} 36.6 ${x + 3.2} 35.2`} stroke="#000" strokeOpacity="0.18" strokeWidth="0.7" strokeLinecap="round" fill="none" />
      <path d={`M${x - 3.6} 30.6Q${x} 27.8 ${x + 3.6} 30.4`} stroke="#000" strokeOpacity="0.16" strokeWidth="0.8" strokeLinecap="round" fill="none" />
    </g>
  );
};

/* a boy, semi-realistic: natural proportions, soft shading, no outline */
function Person({ name, index, typing, leaving }) {
  const h = hashOf(name);
  const [skinL, skin, skinD] = SKIN[h % SKIN.length];
  const [hairL, hair] = HAIR[Math.floor(h / 7) % HAIR.length];
  const style = Math.floor(h / 49) % 5;            // 0 quiff · 1 side part · 2 curly · 3 messy · 4 beanie
  const glasses = Math.floor(h / 245) % 3 === 0;
  const hoodie = Math.floor(h / 735) % 2 === 1;
  const iris = IRIS[Math.floor(h / 3) % IRIS.length];
  const hue = Math.floor(h / 1470) % 360;
  const shirtL = `hsl(${hue} 42% 58%)`;
  const shirt = `hsl(${hue} 38% 44%)`;
  const shirtD = `hsl(${hue} 38% 30%)`;
  const beanie = `hsl(${(hue + 160) % 360} 42% 40%)`;
  const beanieD = `hsl(${(hue + 160) % 360} 40% 28%)`;
  const id = `gcp${h}`;
  const FACE = 'M23 29C23 14.5 57 14.5 57 29C57 41.5 50 54 40 54C30 54 23 41.5 23 29Z';

  return (
    <span
      className={leaving ? 'gc-peek-person leaving' : 'gc-peek-person'}
      style={{ animationDelay: leaving ? '0s' : `${index * 0.12}s`, zIndex: typing ? 5 : 1 }}
      title={name}
    >
      {typing && <span className="gc-peek-bubble"><i /><i /><i /></span>}
      <span className="gc-peek-sway" style={{ '--d': `${-(h % 40) / 10}s` }}>
        <svg viewBox="0 0 80 80" width="100%" height="100%" aria-hidden="true" overflow="visible">
          <defs>
            <radialGradient id={`${id}s`} cx="38%" cy="30%" r="80%">
              <stop offset="0" stopColor={skinL} /><stop offset="0.6" stopColor={skin} /><stop offset="1" stopColor={skinD} />
            </radialGradient>
            <linearGradient id={`${id}sh`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0.5" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.16" />
            </linearGradient>
            <linearGradient id={`${id}n`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={skinD} /><stop offset="1" stopColor={skin} />
            </linearGradient>
            <linearGradient id={`${id}t`} x1="0" y1="0" x2="0.35" y2="1">
              <stop offset="0" stopColor={shirtL} /><stop offset="1" stopColor={shirt} />
            </linearGradient>
            <linearGradient id={`${id}h`} x1="0.15" y1="0" x2="0.85" y2="1">
              <stop offset="0" stopColor={hairL} /><stop offset="1" stopColor={hair} />
            </linearGradient>
          </defs>

          {hoodie && <ellipse cx="40" cy="63" rx="25" ry="9" fill={shirtD} />}

          {/* neck, shadowed under the jaw */}
          <path d="M33.5 46H46.5V66Q40 70 33.5 66Z" fill={`url(#${id}n)`} />

          {/* shoulders */}
          <path d="M4 98C6 74 20 64 32 62Q40 67 48 62C60 64 74 74 76 98Z" fill={`url(#${id}t)`} />
          <path d="M32 62Q40 68 48 62" stroke={shirtD} strokeWidth="2.6" strokeLinecap="round" fill="none" />
          <path d="M32.6 63.2Q40 69.2 47.4 63.2" stroke="#fff" strokeOpacity="0.18" strokeWidth="0.8" strokeLinecap="round" fill="none" />
          <g stroke="#000" strokeOpacity="0.11" strokeWidth="1.5" strokeLinecap="round" fill="none">
            <path d="M18 80Q24 88 21 98" /><path d="M31 70Q27 80 29 90" /><path d="M58 76Q54 86 56 96" />
          </g>
          {hoodie && (
            <g stroke="#e9e9e9" strokeWidth="1.2" strokeLinecap="round">
              <path d="M36 67V77M44 67V77" />
              <circle cx="36" cy="78" r="1.1" fill="#e9e9e9" stroke="none" /><circle cx="44" cy="78" r="1.1" fill="#e9e9e9" stroke="none" />
            </g>
          )}

          {/* arm: forearm first, sleeve on top */}
          <path d="M62 80L54.5 56" stroke={skin} strokeWidth="9" strokeLinecap="round" fill="none" />
          <path d="M58 70L55 58" stroke="#000" strokeOpacity="0.1" strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d="M69 98L63.5 76" stroke={shirt} strokeWidth="15" strokeLinecap="round" fill="none" />
          <path d="M60.5 80.5Q65.5 84.5 70 80.5" stroke={shirtD} strokeOpacity="0.5" strokeWidth="1.4" strokeLinecap="round" fill="none" />

          {/* ears */}
          <path d="M23.4 30C19.2 29.4 18.4 37 22 39C22.7 38.4 23 36.4 23.4 35Z" fill={skin} />
          <path d="M21.4 32.4C20.4 33.6 20.6 36 21.8 37" stroke={skinD} strokeWidth="0.9" strokeLinecap="round" fill="none" />
          <path d="M56.6 30C60.8 29.4 61.6 37 58 39C57.3 38.4 57 36.4 56.6 35Z" fill={skin} />
          <path d="M58.6 32.4C59.6 33.6 59.4 36 58.2 37" stroke={skinD} strokeWidth="0.9" strokeLinecap="round" fill="none" />

          {/* head, lit from the upper left */}
          <path d={FACE} fill={`url(#${id}s)`} />
          <path d={FACE} fill={`url(#${id}sh)`} />
          <ellipse cx="40" cy="55" rx="9" ry="2.4" fill="#000" fillOpacity="0.08" />
          <circle cx="28" cy="41" r="4" fill="#ff7a7a" fillOpacity="0.12" />
          <circle cx="52" cy="41" r="4" fill="#ff7a7a" fillOpacity="0.12" />

          {/* brows: tapered, the right one lifted ("hmm") */}
          <path d="M27.4 29C29.6 25.6 34.8 24.6 39 26.8C35 26.6 31 27.6 27.4 29Z" fill={hair} />
          <path d="M41 25.4C45 22.2 50.4 22.8 53 26C49.2 24.6 45 24.8 41 25.4Z" fill={hair} />

          {/* eyes */}
          <Eye x={33.5} id={id} iris={iris} />
          <Eye x={46.5} id={id} iris={iris} />
          {glasses && (
            <g stroke="#1a1410" strokeWidth="1.2" strokeLinecap="round" fill="none">
              <circle cx="33.5" cy="33" r="6.4" fill="#cfe6ff" fillOpacity="0.1" />
              <circle cx="46.5" cy="33" r="6.4" fill="#cfe6ff" fillOpacity="0.1" />
              <path d="M39.9 32.2Q40 31.4 40.1 32.2" />
              <path d="M27.1 32.4L22.8 31.6M53.9 32.4L57.2 31.6" />
              <path d="M30.6 30.2Q32 29 33.6 28.8M43.6 30.2Q45 29 46.6 28.8" stroke="#fff" strokeOpacity="0.55" strokeWidth="0.9" />
            </g>
          )}

          {/* nose */}
          <path d="M41.2 34C42 37 42.8 39 43 40.4C42 42.2 38.2 42.4 37 40.6C38.6 41 40 40.4 40.6 39.4C40.8 37.6 40.6 35.8 40.2 34Z" fill="#000" fillOpacity="0.14" />
          <ellipse cx="38.5" cy="41" rx="1" ry="0.65" fill="#4a2020" fillOpacity="0.55" />
          <ellipse cx="42" cy="41" rx="1" ry="0.65" fill="#4a2020" fillOpacity="0.55" />
          <ellipse cx="39.9" cy="39.3" rx="1.1" ry="0.7" fill="#fff" fillOpacity="0.22" />

          {/* mouth: relaxed, slightly amused */}
          <path d="M34.2 45.4Q37.6 43.7 40 44.5Q42.4 43.7 46 45.2Q40.2 46.8 34.2 45.4Z" fill="#b25c5c" />
          <path d="M34.8 45.6Q40.2 47 45.6 45.4Q43.8 49.8 40.2 49.8Q36.6 49.8 34.8 45.6Z" fill="#cc7873" />
          <path d="M34 45.3Q40.2 47 46.2 45.1" stroke="#6e2f2f" strokeWidth="0.9" strokeLinecap="round" fill="none" />
          <path d="M33.4 44.5Q33.8 45.4 34.5 45.6M46.8 44.3Q46.5 45.2 45.8 45.5" stroke="#000" strokeOpacity="0.2" strokeWidth="0.9" strokeLinecap="round" fill="none" />
          <ellipse cx="40.2" cy="50.7" rx="3" ry="0.9" fill="#fff" fillOpacity="0.12" />

          {/* hair */}
          {style === 0 && (
            <>
              <path d="M22.6 30C16.5 8 30 -3 45 -0.6C61 2.4 64 17 57.4 30C56.6 25 55 21.4 52 19.8C47 22.8 38 20.2 33 18C28 20.2 24 25 22.6 30Z" fill={`url(#${id}h)`} />
              <path d="M27 19C31.5 11 41 7.6 52 11.5" stroke="#fff" strokeOpacity="0.3" strokeWidth="1.5" strokeLinecap="round" fill="none" />
              <path d="M25.5 22C30 15 44 12.6 56 17.6M30 11.5C36 6.6 45 5.6 52 8" stroke="#000" strokeOpacity="0.22" strokeWidth="0.8" strokeLinecap="round" fill="none" />
            </>
          )}
          {style === 1 && (
            <>
              <path d="M22.6 30C17 3 63 3 57.4 30C56.4 25 54 21.4 50 20.2C44 22.4 33 21.8 29 19.2C25 21.4 23.6 25.4 22.6 30Z" fill={`url(#${id}h)`} />
              <path d="M28.5 17Q40 10 52.5 16" stroke="#fff" strokeOpacity="0.28" strokeWidth="1.5" strokeLinecap="round" fill="none" />
              <path d="M31.5 9.6C34.4 13.6 33.6 17.4 31.2 20.2M25.6 15C24.6 18.6 24 22 23.6 25.6M44 8.6C49 10.4 53.4 13.4 56 19" stroke="#000" strokeOpacity="0.25" strokeWidth="0.8" strokeLinecap="round" fill="none" />
            </>
          )}
          {style === 2 && (
            <g fill={`url(#${id}h)`}>
              <circle cx="27" cy="19.5" r="6.6" /><circle cx="34" cy="13" r="7" /><circle cx="41.5" cy="10.8" r="7.6" />
              <circle cx="49" cy="13" r="7" /><circle cx="55" cy="19.5" r="6.6" />
              <circle cx="24" cy="28" r="4.6" /><circle cx="56" cy="28" r="4.6" />
              <circle cx="34" cy="19.6" r="4.4" /><circle cx="47" cy="19.4" r="4.4" />
              <circle cx="35" cy="11.6" r="2.2" fill="#fff" fillOpacity="0.2" /><circle cx="49" cy="12.4" r="1.9" fill="#fff" fillOpacity="0.18" />
              <circle cx="41" cy="9" r="1.8" fill="#fff" fillOpacity="0.16" />
            </g>
          )}
          {style === 3 && (
            <>
              <path d="M22.6 30C21 19 23 15 25 14L26.6 7.6L31.4 12.6L35.4 4.6L40.4 11.6L45 4.2L49 12.4L54 7L55.6 14C57.6 17 59 22.4 57.4 30C56 24.6 53.6 21 50 20.4C44 23 34.6 22.8 29.4 20.4C25.4 22 23.6 25.6 22.6 30Z" fill={`url(#${id}h)`} />
              <path d="M31.4 12.6L35 7.6M45.4 12L48.6 7.6" stroke="#fff" strokeOpacity="0.26" strokeWidth="1.4" strokeLinecap="round" fill="none" />
            </>
          )}
          {style === 4 && (
            <>
              <path d="M22 27C20.6 4 59.4 4 58 27Z" fill={beanie} />
              <path d="M28.4 12.4Q40 6 51.6 12.4" stroke="#fff" strokeOpacity="0.24" strokeWidth="1.8" strokeLinecap="round" fill="none" />
              <path d="M20.6 22.6H59.4V29.6Q40 33 20.6 29.6Z" fill={beanieD} />
              <g stroke="#000" strokeOpacity="0.16" strokeWidth="1" strokeLinecap="round">
                <path d="M26 23.6V30.4M32 23.6V31.4M38 23.6V32M44 23.6V32M50 23.6V31.4M55.6 23.6V30.4" />
              </g>
              <circle cx="40" cy="4.2" r="3.4" fill={beanieD} />
            </>
          )}
          {style !== 4 && <path d="M25 27Q40 21 55 27" stroke="#000" strokeOpacity="0.07" strokeWidth="3" strokeLinecap="round" fill="none" />}

          {/* hand on the chin, drawn last: relaxed fist, index finger resting on the cheek */}
          <path d="M47.8 52.8Q45.2 52.2 44.8 49.8" stroke={skin} strokeWidth="3.4" strokeLinecap="round" fill="none" />
          <path d="M50.2 49.4L48.8 41.2" stroke={skin} strokeWidth="3.6" strokeLinecap="round" fill="none" />
          <path d="M50.4 44.6L49.4 44.4M50.7 46.4L49.6 46.2" stroke={skinD} strokeWidth="0.7" strokeLinecap="round" fill="none" />
          <ellipse cx="53.4" cy="51.6" rx="6.6" ry="5.2" fill={skin} />
          <g fill={skin} stroke={skinD} strokeWidth="0.8" strokeOpacity="0.8">
            <circle cx="51.4" cy="48.8" r="1.9" /><circle cx="54.2" cy="47.9" r="1.9" /><circle cx="57" cy="48.7" r="1.8" />
          </g>
          <path d="M49.4 53.6Q53.6 56.4 57.6 53" stroke={skinD} strokeWidth="1" strokeLinecap="round" fill="none" />
          <ellipse cx="52.2" cy="51.4" rx="2.2" ry="1.1" fill="#fff" fillOpacity="0.2" />
        </svg>
      </span>
    </span>
  );
}

function label(names) {
  if (names.length === 1) return `${names[0]} is typing`;
  if (names.length === 2) return `${names[0]} and ${names[1]} are typing`;
  return 'Several people are typing';
}

export default function TypingPeek({ people = [] }) {
  const [leaving, setLeaving] = useState({}); // key -> person, kept on screen while sliding out
  const prev = useRef([]);
  const sig = people.map((p) => p.key).join('|');

  // someone left: keep them for a moment so they can slide down instead of vanishing
  useEffect(() => {
    const now = new Set(people.map((p) => p.key));
    const gone = prev.current.filter((p) => !now.has(p.key));
    prev.current = people;
    if (!gone.length) return;
    setLeaving((l) => ({ ...l, ...Object.fromEntries(gone.map((p) => [p.key, p])) }));
    setTimeout(() => {
      setLeaving((l) => {
        const n = { ...l };
        gone.forEach((p) => delete n[p.key]);
        return n;
      });
    }, LEAVE_MS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  const here = new Set(people.map((p) => p.key));
  const rows = [
    ...people,
    ...Object.values(leaving).filter((p) => !here.has(p.key)).map((p) => ({ ...p, typing: false, leaving: true })),
  ];
  if (!rows.length) return null;

  const typers = people.filter((p) => p.typing).map((p) => p.name);

  return (
    <div className="gc-peek">
      <span className="gc-sr" role="status" aria-live="polite">{typers.length ? label(typers) : ''}</span>
      <div className="gc-peek-row" aria-hidden="true">
        {rows.map((p, i) => (
          <Person key={p.key} name={p.name} index={i} typing={p.typing} leaving={p.leaving} />
        ))}
      </div>
    </div>
  );
}
