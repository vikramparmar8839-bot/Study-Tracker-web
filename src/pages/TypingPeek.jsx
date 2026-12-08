import { useEffect, useRef, useState } from 'react';

/* Snapchat-style presence + typing.
   Everybody who is in the chat stays peeking up from the bottom edge, hand on chin.
   When one of them types, a thought bubble of bouncing dots pops up over their head.
   People slide in when they join and slide out when they leave.
   The look (skin, hair, hair style, shirt) is derived from the name, so the same person
   always gets the same character.
   people = [{ key, name, typing }] */

const SKIN  = ['#f7d3b5', '#f1c19a', '#d9a273', '#b57c52', '#8a5a3b'];
const HAIR  = ['#2b2118', '#4a3224', '#8a5a2b', '#c9a24a', '#b0443a'];
const LEAVE_MS = 260;

function hashOf(str) {
  let h = 7;
  for (let i = 0; i < str.length; i += 1) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

function Person({ name, index, typing, leaving }) {
  const h = hashOf(name);
  const skin = SKIN[h % SKIN.length];
  const hair = HAIR[Math.floor(h / 5) % HAIR.length];
  const style = Math.floor(h / 25) % 5; // 0 short · 1 long · 2 bun · 3 curly · 4 cap
  const shirt = `hsl(${Math.floor(h / 125) % 360} 55% 52%)`;
  const shade = 'rgba(0,0,0,0.12)';

  return (
    <span
      className={leaving ? 'gc-peek-person leaving' : 'gc-peek-person'}
      style={{ animationDelay: leaving ? '0s' : `${index * 0.12}s`, zIndex: typing ? 5 : 1 }}
      title={name}
    >
      {typing && <span className="gc-peek-bubble"><i /><i /><i /></span>}
      <span className="gc-peek-sway" style={{ animationDelay: `${(h % 10) * -0.24}s` }}>
        <svg viewBox="0 0 60 60" width="100%" height="100%" aria-hidden="true" overflow="visible">
        {/* hair that sits behind the head */}
        {style === 1 && <path d="M16.5 22C15 10 45 10 43.5 22L45.5 44H14.5Z" fill={hair} />}
        {style === 2 && <circle cx="30" cy="7" r="5.2" fill={hair} />}

        {/* neck + shoulders */}
        <rect x="26" y="33" width="8" height="12" rx="3" fill={skin} />
        <path d="M26 38Q30 42 34 38V45H26Z" fill={shade} />
        <path d="M4 72C4 52 14 43 30 43C46 43 56 52 56 72Z" fill={shirt} />

        {/* arm: sleeve, forearm, then the hand on the chin */}
        <path d="M50 66L45 50" stroke={shirt} strokeWidth="9" strokeLinecap="round" fill="none" />
        <path d="M45 50L39 39" stroke={skin} strokeWidth="6" strokeLinecap="round" fill="none" />

        {/* head + face */}
        <ellipse cx="30" cy="23" rx="12.5" ry="13.5" fill={skin} />
        <circle cx="25.5" cy="24" r="1.6" fill="#2b2118" />
        <circle cx="34.5" cy="24" r="1.6" fill="#2b2118" />
        <path d="M22.5 19.6Q25.5 18 28 19.4M32 19.4Q34.5 18 37.5 19.6" stroke="#2b2118" strokeWidth="1.1" strokeLinecap="round" fill="none" />
        <circle cx="22" cy="28.5" r="2.4" fill="#ff7a8a" fillOpacity="0.3" />
        <circle cx="38" cy="28.5" r="2.4" fill="#ff7a8a" fillOpacity="0.3" />
        <path d="M27.5 29.6Q30 31.6 32.5 29.6" stroke="#2b2118" strokeWidth="1.2" strokeLinecap="round" fill="none" />

        {/* hair in front */}
        {style !== 4 && style !== 3 && (
          <path d="M16.6 23C14 1 46 1 43.4 23C41 17 36 15.2 30 15.2C24 15.2 19 17 16.6 23Z" fill={hair} />
        )}
        {style === 3 && (
          <g fill={hair}>
            <circle cx="19" cy="16" r="5.6" /><circle cx="25" cy="10.5" r="5.6" />
            <circle cx="32" cy="9.5" r="5.6" /><circle cx="38" cy="12" r="5.6" />
            <circle cx="41.5" cy="18" r="4.6" />
          </g>
        )}
        {style === 4 && (
          <>
            <path d="M17 19C17 4 43 4 43 19Z" fill={hair} />
            <path d="M16 19.5H50" stroke={hair} strokeWidth="3.2" strokeLinecap="round" />
          </>
        )}

        {/* hand, drawn last so it sits on top of the face */}
        <circle cx="38" cy="36.5" r="4" fill={skin} />
        <path d="M36 35.6Q38 34.4 40 35.6" stroke={shade} strokeWidth="0.9" strokeLinecap="round" fill="none" />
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
