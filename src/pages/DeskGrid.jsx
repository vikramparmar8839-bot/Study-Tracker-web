import { NudgeButton } from './Nudge';
import { fmtDuration } from './Leaderboard';
import { lastSeenInfo } from '../hooks/useLastSeen';
import './desk-grid.css';

const clock = (sec) =>
  `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

const MEDALS = { 1: '🥇', 2: '🥈', 3: '🥉' };

/* The Nudge popup is ~260px wide but a tile is only ~140px. Just before it opens, work out whether
   it fits centred under the tile or must line up with the tile's left or right edge instead,
   so it never runs off the card or under the sidebar, and flips up or over the tile when the screen is short. (CSS reads the data-align value.) */
const POPUP_W = 260;
const POPUP_H = 220; // roughly how tall the popup is
const alignPopup = (e) => {
  const tile = e.currentTarget;
  const area = (tile.closest('.st-group') || tile.parentElement).getBoundingClientRect();
  const r = tile.getBoundingClientRect();
  const lo = Math.max(area.left, 0) + 8;
  const hi = Math.min(area.right, window.innerWidth) - 8;
  const mid = r.left + r.width / 2;
  tile.dataset.align =
    mid - POPUP_W / 2 < lo ? 'left' : mid + POPUP_W / 2 > hi ? 'right' : 'center';

  // vertical: below the tile if it fits on screen, else above it, else on top of the tile
  const below = window.innerHeight - r.bottom - 8;
  const above = r.top - 8;
  tile.dataset.vert = below >= POPUP_H ? 'down' : above >= POPUP_H ? 'up' : 'over';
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
  const Hair = HAIR[hashId(id) % HAIR.length];

  return (
    <svg className={`dk-art dk-art-${state}`} viewBox="0 0 120 100" aria-hidden="true">
      {/* lamp light falling on the desk */}
      {!away && <path className="dk-cone" d="M99 50 L108 52 L118 66 L78 66 Z" />}

      {away ? (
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
      {!away && (
        <g className="dk-sheet">
          <path className="dk-paper-bg" d="M35 66 L38 56 H58 L61 66 Z" />
          <path className="dk-paper" d="M35 66 L38 56 H58 L61 66 Z" />
          <path className="dk-ink dk-ink-1" pathLength="1" d="M40 58.6 H56.5" />
          <path className="dk-ink dk-ink-2" pathLength="1" d="M39 61.2 H57.5" />
          <path className="dk-ink dk-ink-3" pathLength="1" d="M38.2 63.8 H55" />
        </g>
      )}

      {/* arms: left hand holds the paper, right hand writes (pen only while focusing) */}
      {!away && (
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

/**
 * Desk view of a group: one tile per member.
 * Same data as the list view (rank, status, weekly time, Nudge), just a different layout.
 *
 * getInfo(row)     -> live status object for that member (or undefined)
 * getLastSeen(row) -> last-seen ISO string for that member
 */
export default function DeskGrid({ rows, userId, getInfo, getLastSeen, myName, groupName }) {
  return (
    <ul className="dk-grid">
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
    </ul>
  );
}
