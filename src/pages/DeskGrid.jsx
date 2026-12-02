import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NudgeButton } from './Nudge';
import { fmtDuration } from './Leaderboard';
import { lastSeenInfo } from '../hooks/useLastSeen';
import './desk-grid.css';

const clock = (sec) =>
  `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

const MEDALS = { 1: '🥇', 2: '🥈', 3: '🥉' };

/* The Nudge popup is ~260px wide but a tile is only ~140px, so it has to be placed by hand (CSS reads
   data-align and data-vert). It must stay inside the CARD that holds the desks (.panel or .st-group),
   because that card clips anything sticking out of it: below the tile if it fits, else above, else over the tile.
   It is placed once on click with a guess, then again when the popup is on screen and can be measured. */
const POPUP_W = 260;
const POPUP_H = 220; // first guess at the popup height, replaced by the real height once it is open

const placePopup = (tile, popupH) => {
  const clip = (tile.closest('.panel, .st-group') || tile.parentElement).getBoundingClientRect();
  const b = {
    top: Math.max(clip.top, 0),
    bottom: Math.min(clip.bottom, window.innerHeight),
    left: Math.max(clip.left, 0),
    right: Math.min(clip.right, window.innerWidth),
  };
  const r = tile.getBoundingClientRect();

  // horizontal: centred under the tile, or lined up with the tile's left / right edge
  const mid = r.left + r.width / 2;
  tile.dataset.align =
    mid - POPUP_W / 2 < b.left + 8 ? 'left' : mid + POPUP_W / 2 > b.right - 8 ? 'right' : 'center';

  // vertical
  const below = b.bottom - r.bottom - 8;
  const above = r.top - b.top - 8;
  const vert = below >= popupH ? 'down' : above >= popupH ? 'up' : 'over';
  tile.dataset.vert = vert;

  // over the tile and still too tall for the card: slide it up just enough to stay inside
  if (vert === 'over') {
    const maxShift = b.bottom - 8 - (r.top + popupH);
    const minShift = b.top + 8 - r.top;
    tile.style.setProperty('--dk-shift', `${Math.max(Math.min(0, maxShift), minShift)}px`);
  } else {
    tile.style.removeProperty('--dk-shift');
  }
};

const alignPopup = (e) => {
  const tile = e.currentTarget;
  placePopup(tile, POPUP_H);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const dlg = tile.querySelector('[role="dialog"]');
    if (dlg) placePopup(tile, dlg.offsetHeight + 12);
  }));
};

/* ---------- line-art person at a desk ----------
   Everything is stroke-drawn in the tile's accent colour (CSS var --c), so the whole scene
   re-colours with the state: focus = orange, break = green, online = soft indigo, offline = grey.
   Each person gets one of 5 hairstyles, picked from their id, so a room full of people is not identical. */
const hashId = (s) => [...String(s)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);

const HAIR = [
  // short
  () => <path d="M38.2 29 C37 18.5 59 18.5 57.8 29 C54 23.5 42 23.5 38.2 29 Z" />,
  // spiky
  () => <path d="M38 28 L38.5 19 L43 22.5 L45.5 14.5 L49 21.5 L53 14.5 L54.5 22 L58.5 19 L58 28" />,
  // bun
  () => (
    <>
      <path d="M38.2 29 C37 18.5 59 18.5 57.8 29 C54 23.5 42 23.5 38.2 29 Z" />
      <circle cx="48" cy="14.5" r="4" />
    </>
  ),
  // long
  () => (
    <>
      <path d="M38 28 C37 17 59 17 58 28 V43" />
      <path d="M38 28 V43" />
    </>
  ),
  // headband
  () => (
    <>
      <path d="M38.2 27 C38 18 58 18 57.8 27" />
      <path d="M38 25 H58" />
    </>
  ),
];

function Face({ state }) {
  if (state === 'break') {
    return (
      <>
        <path d="M42 30 Q44 27.5 46 30 M50 30 Q52 27.5 54 30" />
        <path d="M44.5 34 Q48 38 51.5 34" />
      </>
    );
  }
  if (state === 'focus') {
    return (
      <>
        <path d="M41.5 25.8 L46 26.8 M54.5 25.8 L50 26.8" />
        <circle className="dk-dot" cx="44" cy="31.2" r="1.3" />
        <circle className="dk-dot" cx="52" cy="31.2" r="1.3" />
        <path d="M45.5 35.5 H50.5" />
      </>
    );
  }
  return (
    <>
      <circle className="dk-dot" cx="44" cy="30" r="1.3" />
      <circle className="dk-dot" cx="52" cy="30" r="1.3" />
      <path d="M44.5 34 Q48 37.5 51.5 34" />
    </>
  );
}

function Scene({ state, id }) {
  const away = state === 'offline';
  const invite = state === 'invite';
  const empty = away || invite; // nobody at the desk: no person, paper, arms or lamp light
  const Hair = HAIR[hashId(id) % HAIR.length];

  return (
    <svg className={`dk-art dk-art-${state}`} viewBox="0 0 120 100" aria-hidden="true">
      {/* lamp light falling on the desk */}
      {!empty && <path className="dk-cone" d="M99 50 L108 52 L118 66 L78 66 Z" />}

      {invite ? (
        /* an open spot: a dashed circle with a plus where the person would sit */
        <g className="dk-plus">
          <circle cx="48" cy="33" r="14" />
          <path d="M48 26 V40 M41 33 H55" />
        </g>
      ) : away ? (
        /* nobody here: a wall clock above the empty desk */
        <g className="dk-clock">
          <circle cx="48" cy="33" r="14" />
          <path d="M48 33 V23.5 M48 33 L54.5 37" />
        </g>
      ) : (
        <g className="dk-person">
          {/* shoulders, neck */}
          <path d="M30 66 V57 Q30 46 48 46 Q66 46 66 57 V66" />
          <path d="M48 40 V46" />
          {/* head (leans over the paper while focusing) */}
          <g className="dk-head">
            <circle cx="48" cy="30" r="10" />
            <Hair />
            <Face state={state} />
          </g>
        </g>
      )}

      {/* paper lying on the desk, with handwriting that draws itself while focusing */}
      {!empty && (
        <g className="dk-sheet">
          <path className="dk-paper-bg" d="M35 66 L38 56 H58 L61 66 Z" />
          <path className="dk-paper" d="M35 66 L38 56 H58 L61 66 Z" />
          <path className="dk-ink dk-ink-1" pathLength="1" d="M40 58.6 H56.5" />
          <path className="dk-ink dk-ink-2" pathLength="1" d="M39 61.2 H57.5" />
          <path className="dk-ink dk-ink-3" pathLength="1" d="M38.2 63.8 H55" />
        </g>
      )}

      {/* arms: left hand holds the paper, right hand writes (pen only while focusing) */}
      {!empty && (
        <>
          <path d="M33 55.5 Q29 63 43 63.8" />
          <g className="dk-write">
            <path d="M63 55.5 Q67 63 53 63.8" />
            {state === 'focus' && <path className="dk-pen" d="M50.5 65 L56.5 56" />}
          </g>
        </>
      )}

      {/* a stack of books */}
      <g className="dk-books">
        <rect className="dk-book" x="4" y="59" width="24" height="7" rx="1.5" />
        <path d="M8 59 V66 M24 59 V66" />
        <rect className="dk-book dk-book-hi" x="7" y="52.5" width="20" height="6.5" rx="1.5" />
        <path d="M11 52.5 V59 M23 52.5 V59" />
        <rect className="dk-book" x="9" y="46.5" width="16" height="6" rx="1.5" />
        <path d="M13 46.5 V52.5" />
      </g>

      {/* coffee on a break */}
      {state === 'break' && (
        <g className="dk-mug">
          <rect x="69" y="55" width="9" height="11" rx="2" />
          <path d="M78 57.5 q4.5 0 4.5 3.5 q0 3.5 -4.5 3.5" />
          <path className="dk-steam" d="M71.5 51 q-2 -3 0 -6 M76 51 q-2 -3 0 -6" />
        </g>
      )}

      {/* lamp */}
      <g className="dk-lamp">
        <path d="M86 66 H102" />
        <path d="M92 66 L95 49 L104 44" />
        <path className="dk-shade" d="M100 39 L112 45 L107 51 L97 45 Z" />
      </g>

      {/* desk */}
      <rect className="dk-top" x="6" y="66" width="108" height="6" rx="2" />
      <path d="M16 72 V97 M104 72 V97" />
    </svg>
  );
}

/* study-room furniture that fills the empty side of the room when the group is small */
function Decor({ height }) {
  return (
    <svg className="dk-decor" viewBox="0 0 240 186" style={{ height }} aria-hidden="true">
      <defs>
        <linearGradient id="dkFloorFade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.06" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* window onto a night sky */}
      <rect className="dk-night" x="23" y="15" width="98" height="78" rx="4" />
      <path className="dk-moon" d="M104 24 A10 10 0 1 0 110 42 A8 8 0 1 1 104 24 Z" />
      <circle className="dk-star" cx="40" cy="28" r="1.4" />
      <circle className="dk-star" cx="58" cy="42" r="1.2" style={{ animationDelay: '0.9s' }} />
      <circle className="dk-star" cx="86" cy="72" r="1.4" style={{ animationDelay: '1.8s' }} />
      <circle className="dk-star" cx="108" cy="62" r="1.2" style={{ animationDelay: '0.4s' }} />
      <rect x="20" y="12" width="104" height="84" rx="6" />
      <path d="M72 12 V96 M20 54 H124 M14 100 H130" />
      {/* picture on the wall */}
      <rect x="150" y="22" width="48" height="36" rx="3" />
      <circle cx="186" cy="33" r="3.2" />
      <path d="M156 52 L168 40 L176 47 L184 38 L192 52" />
      {/* plant */}
      <path className="dk-leaf" d="M190 150 C176 130 178 112 190 100 C202 112 204 130 190 150 Z" />
      <path className="dk-leaf" d="M190 150 C170 146 160 134 160 120 C176 122 188 134 190 150 Z" />
      <path className="dk-leaf" d="M190 150 C210 146 220 134 220 120 C204 122 192 134 190 150 Z" />
      <path className="dk-pot" d="M176 150 H204 L200 184 H180 Z" />
      {/* the floor carries on under the furniture */}
      <rect className="dk-floor-band" x="-14" y="184" width="260" height="150" />
      <path className="dk-floor-line" d="M-14 184 H246" />
    </svg>
  );
}

/* must match .dk-grid in desk-grid.css */
const MIN_W = 140;
const GAP = 12;
const DECOR_W = 210; // widest the furniture gets (it scales with the desks)
const MAX_INVITE_MEMBERS = 5; // the "empty desk" invite tile only shows for small groups

/**
 * Desk view of a group: one tile per member, standing in a little study room.
 * Same data as the list view (rank, status, weekly time, Nudge), just a different layout.
 *
 * getInfo(row)     -> live status object for that member (or undefined)
 * getLastSeen(row) -> last-seen ISO string for that member
 * onInvite         -> optional: when given, small groups get an empty "invite a friend" desk
 * inviteText       -> optional: text for the invite button (e.g. "Code copied")
 *
 * Small group: the desks grow bigger and a window + plant fill the rest of the room.
 */
export default function DeskGrid({ rows, userId, getInfo, getLastSeen, myName, groupName, onInvite, inviteText }) {
  const stageRef = useRef(null);
  const [width, setWidth] = useState(0);
  const [floorY, setFloorY] = useState(0); // distance from the top of the room to the floor line the desks stand on
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // re-measure after every layout change, so the plant always stands exactly on the floor line
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const floor = stage && stage.querySelector('.dk-floor');
    if (floor) setFloorY(Math.round(floor.getBoundingClientRect().top - stage.getBoundingClientRect().top));
  });

  const cols = Math.max(1, Math.floor((width + GAP) / (MIN_W + GAP))); // desks that fit in one row
  const showInvite = !!onInvite && rows.length < MAX_INVITE_MEMBERS && cols > rows.length;
  const items = rows.length + (showInvite ? 1 : 0);
  const spacious = width > 600 && width - DECOR_W - GAP >= items * MIN_W + (items - 1) * GAP;

  return (
    <div className={`dk-room${spacious ? ' has-decor' : ''}`}>
      <div className="dk-stage" ref={stageRef}>
        <ul className={`dk-grid${spacious ? ' dk-spacious' : ''}`} style={spacious ? { '--dk-n': items } : undefined}>
          {rows.map((r) => {
            const isMe = r.user_id === userId;
            const info = getInfo(r);
            const seen = lastSeenInfo(getLastSeen(r));
            const total = Number(r.total_sec || 0);

            const state = info && info.state !== 'idle'
              ? info.state
              : seen?.online ? 'online' : 'offline';

            let sub;
            if (state === 'focus' || state === 'break') {
              const left = info.paused ? 'paused' : `${clock(info.remaining)} left`;
              const subject = state === 'focus' && info.subject ? `${info.subject} · ` : '';
              sub = `${state === 'focus' ? 'Focusing' : 'On break'} · ${subject}${left}`;
            } else if (state === 'online') {
              sub = 'Online';
            } else {
              sub = seen ? `Last seen ${seen.text}` : 'Not studying';
            }

            const medal = total > 0 ? MEDALS[r.rank] : null;

            return (
              <li
                key={r.user_id}
                className={`dk-tile ${state}${isMe ? ' me' : ''}`}
                onClickCapture={alignPopup}
              >
                {medal && <span className="dk-medal" title={`Rank ${r.rank}`}>{medal}</span>}

                <div className="dk-scene">
                  <Scene state={state} id={r.user_id} />
                </div>
                <div className="dk-floor" aria-hidden="true" />

                <span className="dk-who">
                  <strong className="dk-name">{r.display_name}</strong>
                  {isMe && <span className="dk-you">you</span>}
                </span>
                <span className="dk-time">{fmtDuration(total)}</span>
                <span className="dk-sub" title={sub}>{sub}</span>

                {!isMe && (
                  <NudgeButton
                    toId={r.user_id}
                    toName={r.display_name}
                    myName={myName}
                    groupName={groupName}
                  />
                )}
              </li>
            );
          })}

          {showInvite && (
            <li className="dk-tile invite">
              <div className="dk-scene">
                <Scene state="invite" id="invite" />
              </div>
              <div className="dk-floor" aria-hidden="true" />
              <span className="dk-who">
                <strong className="dk-name">Empty desk</strong>
              </span>
              <span className="dk-sub">Room for one more</span>
              <button type="button" className="dk-invite-btn" onClick={onInvite}>
                {inviteText || '+ Invite a friend'}
              </button>
            </li>
          )}
        </ul>

        {spacious && <Decor height={floorY || 140} />}
      </div>
    </div>
  );
}
