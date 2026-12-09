import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabaseClient';
import { lastSeenInfo } from '../hooks/useLastSeen';
import useChatPresence from '../hooks/useChatPresence';
import { Avatar } from './Avatar';
import ChatMascot from './ChatMascot';
import './group-chat.css';

const MAX_LEN = 500;
const CLUSTER_GAP = 5 * 60 * 1000; // messages from one person within 5 min are grouped

/* built-in emoji set (no extra package needed). The key is the tab icon. */
const EMOJI = {
  '😀': ['😀', '😄', '😁', '😂', '🤣', '😊', '😍', '🥰', '😘', '😎', '🤓', '🤔',
         '😅', '😉', '🙂', '🙃', '😴', '🥱', '😭', '😢', '😤', '😡', '🤯', '🥳'],
  '👍': ['👍', '👎', '👏', '🙌', '🙏', '💪', '👀', '🤝', '✌️', '🤞', '👋', '🤗'],
  '📚': ['📚', '📖', '✏️', '📝', '💡', '🎯', '⏰', '☕', '🍕', '🔥', '⚡', '🏆',
         '⭐', '✅', '❌', '💯'],
  '❤️': ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '💔', '🎉', '🎊', '🚀', '🌟',
        '🌈', '🐱', '🙈', '💤'],
};

/* a message that is just 1-3 emojis is shown big, without a bubble */
const ONLY_EMOJI = /^(?:\p{Extended_Pictographic}[\uFE0F\u200D]*\s*){1,3}$/u;

/* chat background themes: the id is used as data-theme (see group-chat.css) */
const THEMES = [
  { id: 'glass',    label: 'Glass',          swatch: 'linear-gradient(135deg,#2a3042,#1b2230)' },
  { id: 'sakura',   label: 'Cherry Blossom', swatch: 'linear-gradient(135deg,#ff9ec0,#4b2a45)', fx: true },
  { id: 'neon',     label: 'Neon',           swatch: 'linear-gradient(135deg,#ff2eb0,#3a1b8a 60%,#00f0ff)', fx: true },
  { id: 'lofi',     label: 'Lo-fi Study',    swatch: 'linear-gradient(135deg,#ffb45a,#2b2145 60%)', fx: true },
  { id: 'midnight', label: 'Midnight',       swatch: 'linear-gradient(135deg,#1a2147,#0b1026)', fx: true },
  { id: 'forest',   label: 'Forest',         swatch: 'linear-gradient(135deg,#1f4a3c,#0f2a22)', fx: true },
  { id: 'sunset',   label: 'Sunset',         swatch: 'linear-gradient(135deg,#6b3f5a,#2f2a4a)' },
  { id: 'rainy',     label: 'Rainy Window',   swatch: 'linear-gradient(135deg,#3a4a60,#161d29)', fx: true },
  { id: 'fireplace', label: 'Cozy Fireplace', swatch: 'linear-gradient(135deg,#e0762f,#1c1614 65%)', fx: true },
  { id: 'snow',      label: 'Snowfall',       swatch: 'linear-gradient(135deg,#dbe8f8,#2b3a50 65%)', fx: true },
  { id: 'space',     label: 'Deep Space',     swatch: 'linear-gradient(135deg,#7a4fd8,#2a4aa8 50%,#07061a)', fx: true },
  { id: 'paper',     label: 'Paper Day',      swatch: 'linear-gradient(135deg,#f6f7f2,#d9dfd2)', fx: true },
  { id: 'ocean',    label: 'Ocean',          swatch: 'linear-gradient(135deg,#175a6b,#0c2a3d)', fx: true },
  { id: 'doodle',   label: 'Notebook',       swatch: 'linear-gradient(135deg,#2c2f38,#22252d)' },
];
const THEME_KEY = 'st-chat-theme';
const CHARACTER_KEY = 'st-chat-character'; // set on the Settings page

function savedCharacter() {
  try { return localStorage.getItem(CHARACTER_KEY) || ''; } catch { return ''; }
}

const timeOf = (iso) =>
  new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

const dayKey = (iso) => new Date(iso).toDateString();

function dayLabel(iso) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
}

// every person gets their own soft name colour, always the same one
function nameColor(id = '') {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) % 360;
  return `hsl(${h} 70% 78%)`;
}

const Icon = ({ d }) => (
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const PENCIL = 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z';
const TRASH = 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6';
const ARROW_UP = 'M12 19V5M5 12l7-7 7 7';
const ARROW_DOWN = 'M12 5v14M19 12l-7 7-7-7';
const PALETTE = 'M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.2-1.6-.4-1 .2-2.1 1.4-2.1H17a4 4 0 0 0 4-4c0-5-4-10.3-9-10.3Z';

/* presence + seen are optional: pass them to show the live status ring on avatars.
   chat.editMessage(id, body) and chat.deleteMessage(id) are optional too: without them
   this component edits/deletes straight in Supabase. */
export default function GroupChat({ groupId, chat, presence, seen }) {
  const { user } = useAuth();
  const {
    messages, send, loading, error, typingNames = [], notifyTyping, editMessage, deleteMessage,
  } = chat;

  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [tab, setTab] = useState(Object.keys(EMOJI)[0]);

  // background theme (remembered on this device)
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      return THEMES.some((t) => t.id === saved) ? saved : 'glass';
    } catch { return 'glass'; }
  });
  const [themeOpen, setThemeOpen] = useState(false);
  const themeRef = useRef(null);

  // edit / delete
  const [overrides, setOverrides] = useState({}); // id -> { body, edited_at } shown straight away
  const [gone, setGone] = useState(() => new Set()); // ids deleted by me
  const [activeId, setActiveId] = useState(null); // my message whose buttons are open (tap on phones)
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const [confirmId, setConfirmId] = useState(null);
  const [actionError, setActionError] = useState('');

  // scrolling
  const [atBottom, setAtBottom] = useState(true);
  const [unseen, setUnseen] = useState(0);
  const atBottomRef = useRef(true);
  const prevCount = useRef(0);
  const knownIds = useRef(null); // messages that were already there on load do not animate in

  const listRef = useRef(null);
  const inputRef = useRef(null);
  const pickerRef = useRef(null);

  // the name other people see when I am typing
  const myName =
    messages.find((m) => m.user_id === user.id)?.sender_name ||
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    user.email?.split('@')[0] ||
    'Someone';

  // everyone else who has the chat open right now (live, via Supabase presence)
  const inChat = useChatPresence(user.id, myName, savedCharacter(), groupId);

  // status ring for a member's avatar (undefined = no ring, when presence isn't passed in)
  function ringFor(uid) {
    if (!presence && !seen) return undefined;
    const info = presence?.[uid];
    if (info && info.state !== 'idle') return info.state;
    return lastSeenInfo(seen?.[uid])?.online ? 'online' : 'offline';
  }

  const focusing = presence
    ? Object.values(presence).filter((p) => p?.state === 'focusing').length
    : 0;

  /* ---------- who is in the chat (the avatars peeking from the bottom) ----------
     Everyone who has the chat open right now stays on screen. People who are typing are
     always shown too, in case their presence has not arrived yet. */
  const peekPeople = (() => {
    const list = inChat.map((p) => ({ ...p, typing: typingNames.includes(p.name) }));
    typingNames.forEach((name) => {
      if (name !== myName && !list.some((p) => p.name === name)) {
        list.push({ key: `typing:${name}`, name, typing: true });
      }
    });
    if (list.length <= 5) return list;
    const typers = list.filter((p) => p.typing);
    const rest = list.filter((p) => !p.typing).slice(0, Math.max(0, 5 - typers.length));
    const keep = new Set([...typers, ...rest].map((p) => p.key));
    return list.filter((p) => keep.has(p.key));
  })();
  const peekSig = peekPeople.map((p) => p.key).join('|');

  /* ---------- what is shown: my edits applied, my deletes removed ---------- */
  const visible = messages
    .filter((m) => !gone.has(m.id))
    .map((m) => (overrides[m.id] ? { ...m, ...overrides[m.id] } : m));

  if (!loading && knownIds.current === null) knownIds.current = new Set(messages.map((m) => m.id));

  // group neighbours: day dividers, and who gets the name / avatar / time
  const items = [];
  visible.forEach((m, i) => {
    const prev = visible[i - 1];
    const next = visible[i + 1];
    const newDay = !prev || dayKey(prev.created_at) !== dayKey(m.created_at);
    if (newDay) items.push({ type: 'day', key: `day-${m.id}`, label: dayLabel(m.created_at) });
    const joinsPrev = prev && !newDay && prev.user_id === m.user_id
      && new Date(m.created_at) - new Date(prev.created_at) < CLUSTER_GAP;
    const joinsNext = next && dayKey(next.created_at) === dayKey(m.created_at)
      && next.user_id === m.user_id
      && new Date(next.created_at) - new Date(m.created_at) < CLUSTER_GAP;
    items.push({ type: 'msg', key: m.id, m, first: !joinsPrev, last: !joinsNext });
  });

  /* ---------- scrolling ---------- */
  function scrollToEnd(smooth) {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  }

  function onScroll() {
    const el = listRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    atBottomRef.current = near;
    setAtBottom(near);
    if (near) setUnseen(0);
  }

  // follow new messages, unless I scrolled up to read: then show the "jump to latest" pill
  const someoneTyping = typingNames.length > 0;
  useEffect(() => {
    const added = visible.length - prevCount.current;
    prevCount.current = visible.length;
    const mineLast = visible[visible.length - 1]?.user_id === user.id;
    if (atBottomRef.current || (added > 0 && mineLast)) {
      scrollToEnd(added > 0 && added <= 2);
    } else if (added > 0) {
      setUnseen((n) => n + added);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible.length, someoneTyping, peekSig]);

  // close the picker when clicking elsewhere or pressing Escape
  useEffect(() => {
    if (!pickerOpen) return undefined;
    const onDown = (e) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) setPickerOpen(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') setPickerOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [pickerOpen]);

  // close the theme menu when clicking elsewhere or pressing Escape
  useEffect(() => {
    if (!themeOpen) return undefined;
    const onDown = (e) => {
      if (themeRef.current && !themeRef.current.contains(e.target)) setThemeOpen(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') setThemeOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [themeOpen]);

  function chooseTheme(id) {
    setTheme(id);
    setThemeOpen(false);
    try { localStorage.setItem(THEME_KEY, id); } catch { /* private mode: just not remembered */ }
  }

  /* ---------- sending ---------- */
  function handleChange(value) {
    setText(value);
    if (value.trim()) notifyTyping?.(myName);
  }

  function insertEmoji(emoji) {
    const el = inputRef.current;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    const next = text.slice(0, start) + emoji + text.slice(end);
    if (next.length > MAX_LEN) return;
    handleChange(next);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      const pos = start + emoji.length;
      el.setSelectionRange(pos, pos);
    });
  }

  async function submit(e) {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    const ok = await send(body);
    if (ok) {
      setText('');
      setPickerOpen(false);
    }
    setSending(false);
  }

  /* ---------- edit and delete (only my own messages) ---------- */
  async function defaultEdit(id, body) {
    const { data, error: err } = await supabase
      .from('group_messages')
      .update({ body, edited_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', user.id)
      .select('id');
    return !err && !!data?.length;
  }

  async function defaultDelete(id) {
    const { data, error: err } = await supabase
      .from('group_messages')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id)
      .select('id');
    return !err && !!data?.length;
  }

  function startEdit(m) {
    setEditingId(m.id);
    setEditText(m.body);
    setActiveId(null);
    setConfirmId(null);
  }

  async function saveEdit(m) {
    const body = editText.trim();
    setEditingId(null);
    if (!body || body === m.body) return;
    setActionError('');
    const before = overrides[m.id];
    setOverrides((o) => ({ ...o, [m.id]: { body, edited_at: new Date().toISOString() } }));
    const ok = await (editMessage ? editMessage(m.id, body) : defaultEdit(m.id, body));
    if (ok === false) {
      setOverrides((o) => {
        const n = { ...o };
        if (before) n[m.id] = before; else delete n[m.id];
        return n;
      });
      setActionError("Couldn't edit that message. Please try again.");
    }
  }

  async function removeMessage(m) {
    setConfirmId(null);
    setActiveId(null);
    setActionError('');
    setGone((g) => new Set(g).add(m.id));
    const ok = await (deleteMessage ? deleteMessage(m.id) : defaultDelete(m.id));
    if (ok === false) {
      setGone((g) => {
        const n = new Set(g);
        n.delete(m.id);
        return n;
      });
      setActionError("Couldn't delete that message. Please try again.");
    }
  }

  /* ---------- one message ---------- */
  function renderMessage({ m, first, last }) {
    const mine = m.user_id === user.id;
    const big = ONLY_EMOJI.test(m.body.trim());
    const editing = editingId === m.id;
    const confirming = confirmId === m.id;
    const isNew = knownIds.current && !knownIds.current.has(m.id);
    const rowClass = [
      'st-msg-row',
      mine && 'mine',
      first && 'first',
      last && 'last',
      isNew && 'fresh',
      activeId === m.id && 'active',
    ].filter(Boolean).join(' ');

    return (
      <div key={m.id} className={rowClass}>
        {!mine && (last
          ? <Avatar name={m.sender_name} id={m.user_id} status={ringFor(m.user_id)} />
          : <span className="st-avatar-gap" />)}

        <div className={mine ? 'st-msg mine' : 'st-msg'}>
          {!mine && first && (
            <span className="st-msg-name" style={{ color: nameColor(m.user_id) }}>{m.sender_name}</span>
          )}

          {editing ? (
            <div className="gc-edit">
              <input
                className="gc-edit-input"
                value={editText}
                maxLength={MAX_LEN}
                autoFocus
                aria-label="Edit message"
                onChange={(e) => setEditText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); saveEdit(m); }
                  if (e.key === 'Escape') setEditingId(null);
                }}
              />
              <div className="gc-edit-row">
                <span className="gc-hint">Enter to save · Esc to cancel</span>
                <button type="button" className="gc-b gc-chip" onClick={() => setEditingId(null)}>Cancel</button>
                <button
                  type="button"
                  className="gc-b gc-chip gc-save"
                  onClick={() => saveEdit(m)}
                  disabled={!editText.trim()}
                >
                  Save
                </button>
              </div>
            </div>
          ) : (
            <div className="st-bubble-line">
              {mine && (
                <div className="gc-actions">
                  <button
                    type="button"
                    className="gc-b gc-icon"
                    aria-label="Edit message"
                    title="Edit"
                    onClick={() => startEdit(m)}
                  >
                    <Icon d={PENCIL} />
                  </button>
                  <button
                    type="button"
                    className="gc-b gc-icon gc-danger"
                    aria-label="Delete message"
                    title="Delete"
                    onClick={() => { setConfirmId(m.id); setActiveId(null); }}
                  >
                    <Icon d={TRASH} />
                  </button>
                </div>
              )}
              <div
                className={big ? 'st-msg-bubble emoji-only' : 'st-msg-bubble'}
                role={mine ? 'button' : undefined}
                tabIndex={mine ? 0 : undefined}
                aria-label={mine ? 'Message options' : undefined}
                onClick={mine ? () => setActiveId((id) => (id === m.id ? null : m.id)) : undefined}
                onKeyDown={mine ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveId((id) => (id === m.id ? null : m.id));
                  }
                } : undefined}
              >
                {m.body}
              </div>
            </div>
          )}

          {confirming && (
            <div className="gc-confirm" role="alertdialog" aria-label="Delete this message?">
              <span>Delete this message?</span>
              <button type="button" className="gc-b gc-chip" onClick={() => setConfirmId(null)}>Cancel</button>
              <button type="button" className="gc-b gc-chip gc-del" onClick={() => removeMessage(m)}>Delete</button>
            </div>
          )}

          {(last || m.edited_at) && (
            <span className="st-msg-time">
              {last && timeOf(m.created_at)}
              {last && m.edited_at && ' · '}
              {m.edited_at && 'edited'}
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="st-chat gc"
      data-theme={theme}
      data-fx={THEMES.find((t) => t.id === theme)?.fx ? 'on' : undefined}
    >
      <div className="st-chat-head">
        <span>Group chat</span>
        <div className="st-head-right">
          {focusing > 0 && (
            <span className="st-live"><i />{focusing} focusing</span>
          )}
          <div className="gc-theme-wrap" ref={themeRef}>
            <button
              type="button"
              className="gc-b gc-theme-btn"
              onClick={() => setThemeOpen((o) => !o)}
              aria-label="Chat background"
              aria-expanded={themeOpen}
              title="Chat background"
            >
              <Icon d={PALETTE} />
            </button>
            {themeOpen && (
              <div className="gc-theme-menu" role="menu" aria-label="Chat background">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={theme === t.id}
                    className={theme === t.id ? 'gc-b gc-theme-opt on' : 'gc-b gc-theme-opt'}
                    onClick={() => chooseTheme(t.id)}
                  >
                    <span className="gc-swatch" style={{ background: t.swatch }} />
                    {t.label}
                    {t.fx && <span className="gc-fx" aria-hidden="true">✨</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="st-chat-stage">
        <div className="st-chat-list" ref={listRef} onScroll={onScroll}>
          {loading && <p className="st-chat-note">Loading messages…</p>}
          {!loading && visible.length === 0 && (
            <div className="gc-empty">
              <span aria-hidden="true">👋</span>
              <p>No messages yet</p>
              <small>Say hi and get the group going.</small>
            </div>
          )}

          {items.map((it) => (it.type === 'day'
            ? <div key={it.key} className="st-day"><span>{it.label}</span></div>
            : renderMessage(it)))}

          {peekPeople.length > 0 && <div className="gc-peek-spacer" aria-hidden="true" />}
        </div>

        {!atBottom && (
          <div className="gc-jump-wrap">
            <button type="button" className="gc-b gc-jump" onClick={() => scrollToEnd(true)}>
              <Icon d={ARROW_DOWN} />
              {unseen > 0 ? `${unseen} new` : 'Latest'}
            </button>
          </div>
        )}
      </div>

      {(error || actionError) && <p className="st-error">{error || actionError}</p>}

      <div className="gc-form-wrap">
      {/* zero-height anchor: the mascots sit on the top edge of the message box */}
      <div style={{ position: 'relative', height: 0 }}>
        <ChatMascot key={groupId} people={peekPeople} />
      </div>
      <form className="st-chat-form" onSubmit={submit}>
        <div className="st-emoji-wrap" ref={pickerRef}>
          <button
            type="button"
            className="gc-b gc-emoji"
            onClick={() => setPickerOpen((o) => !o)}
            aria-label="Add emoji"
            aria-expanded={pickerOpen}
            title="Add emoji"
          >
            😊
          </button>

          {pickerOpen && (
            <div className="st-emoji-panel" role="dialog" aria-label="Emoji picker">
              <div className="st-emoji-tabs">
                {Object.keys(EMOJI).map((key) => (
                  <button
                    key={key}
                    type="button"
                    className={tab === key ? 'gc-b st-emoji-tab active' : 'gc-b st-emoji-tab'}
                    onClick={() => setTab(key)}
                  >
                    {key}
                  </button>
                ))}
              </div>
              <div className="st-emoji-grid">
                {EMOJI[tab].map((emoji) => (
                  <button key={emoji} type="button" className="gc-b st-emoji-item" onClick={() => insertEmoji(emoji)}>
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <input
          ref={inputRef}
          className="gc-input"
          value={text}
          onChange={(e) => handleChange(e.target.value)}
          placeholder="Message your group…"
          maxLength={MAX_LEN}
          autoComplete="off"
        />
        <button
          type="submit"
          className="gc-b gc-send"
          aria-label="Send message"
          disabled={sending || !text.trim()}
        >
          <Icon d={ARROW_UP} />
        </button>
      </form>
      </div>
    </div>
  );
}
