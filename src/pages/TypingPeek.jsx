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
/* [highlight, base] */
const HAIR = [
  ['#4a3b2f', '#2b2118'], ['#6d4d3a', '#4a3224'], ['#b07a3f', '#8a5a2b'], ['#e3c26c', '#c9a24a'],
  ['#d4645a', '#b0443a'], ['#7f98ff', '#4a64d8'], ['#ff9ac7', '#e0589a'],
];
const INK = '#2b2118';
const LINE = 'rgba(0,0,0,0.14)';
const LEAVE_MS = 260;

function hashOf(str) {
  let h = 7;
  for (let i = 0; i < str.length; i += 1) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

const Eye = ({ cx }) => (
  <g className="gc-eye">
    <ellipse cx={cx} cy="32" rx="3.3" ry="3.7" fill="#fff" />
    <circle cx={cx + 0.9} cy="31.3" r="2.4" fill={INK} />
    <circle cx={cx + 1.7} cy="30.4" r="0.85" fill="#fff" />
  </g>
);

function Person({ name, index, typing, leaving }) {
  const h = hashOf(name);
  const [skinL, skin, skinD] = SKIN[h % SKIN.length];
  const [hairL, hair] = HAIR[Math.floor(h / 7) % HAIR.length];
  const style = Math.floor(h / 49) % 5;      // 0 short · 1 long · 2 bun · 3 curly · 4 cap
  const hoodie = Math.floor(h / 245) % 2 === 1;
  const hue = Math.floor(h / 490) % 360;
  const shirtL = `hsl(${hue} 62% 63%)`;
  const shirt = `hsl(${hue} 55% 50%)`;
  const shirtD = `hsl(${hue} 50% 36%)`;
  const capC = `hsl(${(hue + 170) % 360} 50% 48%)`;
  const lash = style === 1 || style === 2;
  const id = `gcp${h}`;

  return (
    <span
      className={leaving ? 'gc-peek-person leaving' : 'gc-peek-person'}
      style={{ animationDelay: leaving ? '0s' : `${index * 0.12}s`, zIndex: typing ? 5 : 1 }}
      title={name}
    >
      {typing && <span className="gc-peek-bubble"><i /><i /><i /></span>}
      <span
        className="gc-peek-sway"
        style={{ '--d': `${-(h % 40) / 10}s` }}
      >
        <svg viewBox="0 0 76 76" width="100%" height="100%" aria-hidden="true" overflow="visible">
          <defs>
            <radialGradient id={`${id}s`} cx="38%" cy="30%" r="80%">
              <stop offset="0" stopColor={skinL} /><stop offset="0.7" stopColor={skin} /><stop offset="1" stopColor={skinD} />
            </radialGradient>
            <linearGradient id={`${id}t`} x1="0" y1="0" x2="0.3" y2="1">
              <stop offset="0" stopColor={shirtL} /><stop offset="1" stopColor={shirt} />
            </linearGradient>
            <linearGradient id={`${id}h`} x1="0.2" y1="0" x2="0.8" y2="1">
              <stop offset="0" stopColor={hairL} /><stop offset="1" stopColor={hair} />
            </linearGradient>
          </defs>

          {/* hair behind the head */}
          {style === 1 && <path d="M20 31C17 4 59 4 56 31L61 70Q38 78 15 70Z" fill={`url(#${id}h)`} />}
          {style === 2 && (
            <>
              <circle cx="38" cy="8" r="6.8" fill={`url(#${id}h)`} />
              <path d="M34 5.5Q37 3.5 40 4.5" stroke="#fff" strokeOpacity="0.35" strokeWidth="1.4" strokeLinecap="round" fill="none" />
            </>
          )}
          {hoodie && <ellipse cx="38" cy="57" rx="22" ry="9" fill={shirtD} />}

          {/* neck */}
          <rect x="32.5" y="42" width="11" height="19" rx="4" fill={skin} />
          <path d="M32.5 50Q38 56 43.5 50V58H32.5Z" fill={skinD} fillOpacity="0.55" />

          {/* shoulders */}
          <path d="M4 94C4 68 17 57.5 31 56.5Q38 62.5 45 56.5C59 57.5 72 68 72 94Z" fill={`url(#${id}t)`} />
          <path d="M31 56.5Q38 62.5 45 56.5" stroke={shirtD} strokeOpacity="0.55" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <path d="M22 72Q27 82 24 94" stroke="#000" strokeOpacity="0.1" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          {hoodie && (
            <g stroke="#fff" strokeOpacity="0.85" strokeWidth="1.3" strokeLinecap="round">
              <path d="M34 61V71M42 61V71" />
              <circle cx="34" cy="72" r="1.1" fill="#fff" stroke="none" /><circle cx="42" cy="72" r="1.1" fill="#fff" stroke="none" />
            </g>
          )}
          {style === 1 && (
            <path d="M21 33C19.5 46 18 58 15.5 68" stroke={`url(#${id}h)`} strokeWidth="5.5" strokeLinecap="round" fill="none" />
          )}

          {/* arm: forearm first, sleeve on top */}
          <path d="M59 72L50 47" stroke={skin} strokeWidth="8" strokeLinecap="round" fill="none" />
          <path d="M65 94L60 70" stroke={shirt} strokeWidth="14" strokeLinecap="round" fill="none" />
          <path d="M57 74.5Q62 78 66 74" stroke={shirtD} strokeOpacity="0.4" strokeWidth="1.3" strokeLinecap="round" fill="none" />

          {/* head */}
          <circle cx="22.8" cy="33" r="3.3" fill={skin} stroke={LINE} strokeWidth="0.8" />
          <circle cx="53.2" cy="33" r="3.3" fill={skin} stroke={LINE} strokeWidth="0.8" />
          <ellipse cx="38" cy="31" rx="15.5" ry="16.5" fill={`url(#${id}s)`} stroke={LINE} strokeWidth="0.8" />

          {/* face */}
          <path d="M28.3 26Q32 24.2 35.8 25.6" stroke={INK} strokeOpacity="0.85" strokeWidth="1.5" strokeLinecap="round" fill="none" />
          <path d="M40.4 24.6Q44.2 22.2 48.2 24.8" stroke={INK} strokeOpacity="0.85" strokeWidth="1.5" strokeLinecap="round" fill="none" />
          <Eye cx={32.3} />
          <Eye cx={43.7} />
          {lash && (
            <g stroke={INK} strokeWidth="1" strokeLinecap="round">
              <path d="M28.8 30.6L27.2 29.4M43.6 28.6" />
              <path d="M47.5 30.4L49.1 29.2" />
            </g>
          )}
          <path d="M38.2 34.6Q36.8 37.8 38.8 38.2" stroke="#000" strokeOpacity="0.28" strokeWidth="1.1" strokeLinecap="round" fill="none" />
          <path d="M33.4 41.2Q38 44.2 43.6 40.6" stroke="#8b3a3a" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <circle cx="28.2" cy="38" r="3.4" fill="#ff6f8a" fillOpacity="0.26" />
          <circle cx="47.8" cy="38" r="3.4" fill="#ff6f8a" fillOpacity="0.26" />

          {/* hair in front */}
          {style !== 3 && style !== 4 && (
            <>
              <path d="M21.5 31C18 3 58 3 54.5 31C53.5 25 50 21.5 43 21C38 24.5 29 25.5 21.5 31Z" fill={`url(#${id}h)`} />
              <path d="M27 14.5Q38 8.5 49 14.5" stroke="#fff" strokeOpacity="0.3" strokeWidth="1.8" strokeLinecap="round" fill="none" />
            </>
          )}
          {style === 2 && <ellipse cx="38" cy="13.2" rx="6.5" ry="1.8" fill={shirt} />}
          {style === 3 && (
            <g fill={`url(#${id}h)`}>
              <circle cx="24" cy="21" r="7" /><circle cx="30" cy="13.5" r="7.5" /><circle cx="38" cy="11" r="7.5" />
              <circle cx="46" cy="13.5" r="7.5" /><circle cx="52" cy="21" r="7" />
              <circle cx="21.5" cy="29" r="4.6" /><circle cx="54.5" cy="29" r="4.6" />
              <circle cx="31" cy="11.5" r="2.4" fill="#fff" fillOpacity="0.2" /><circle cx="45" cy="12" r="2" fill="#fff" fillOpacity="0.18" />
            </g>
          )}
          {style === 4 && (
            <>
              <path d="M21.5 27C21.5 2 54.5 2 54.5 27Z" fill={capC} />
              <path d="M27 11Q38 4.5 49 11" stroke="#fff" strokeOpacity="0.3" strokeWidth="1.8" strokeLinecap="round" fill="none" />
              <circle cx="38" cy="4.6" r="1.9" fill={capC} stroke="#000" strokeOpacity="0.15" strokeWidth="0.8" />
              <path d="M20 27.5H64" stroke="#000" strokeOpacity="0.2" strokeWidth="5" strokeLinecap="round" fill="none" transform="translate(0 1)" />
              <path d="M20 27.5H64" stroke={capC} strokeWidth="4.4" strokeLinecap="round" fill="none" />
            </>
          )}

          {/* hand on the chin, drawn last */}
          <circle cx="48.6" cy="45.5" r="5.4" fill={skin} stroke={LINE} strokeWidth="0.8" />
          <path d="M47 42.6Q45.8 36.4 49.8 35.6" stroke={skin} strokeWidth="3.4" strokeLinecap="round" fill="none" />
          <path d="M45.8 47.6Q48.6 49.4 51.4 47.2" stroke={skinD} strokeWidth="1" strokeLinecap="round" fill="none" />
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
