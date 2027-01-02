import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { listDirectMessages, sendDirectMessage } from '../lib/api';
import { supabase } from '../lib/supabaseClient';
import { sendPush } from '../lib/push';
import useChatPresence from '../hooks/useChatPresence';
import ChatMascot from './ChatMascot';
import { loadChatSound, playChatPing } from '../hooks/chatSound';
import './direct-chat.css';

const DAY = 24 * 60 * 60 * 1000;
const TYPING_MS = 2500; // "typing" stops this long after the last key
const savedCharacter = () => {
  try { return localStorage.getItem('st-chat-character') || ''; } catch { return ''; } // set on the Settings page
};
// a reply is stored as "[re:<message id>]" on the first line, so the database needs no change
const parseBody = (body) => {
  const found = /^\[re:(\d+)\]\n/.exec(body);
  return found ? { replyId: Number(found[1]), text: body.slice(found[0].length) } : { replyId: null, text: body };
};
const SWIPE_REPLY = 50; // px to slide a message before it counts as a reply
const readKey = (me, friendId) => `studytrack-dm-read-${me}-${friendId}`;
const merge = (a, b) =>
  [...new Map([...a, ...b].map((m) => [m.id, m])).values()].sort((x, y) => x.id - y.id);

export const hasUnread = (messages, me, friendId) => {
  const seen = Number(localStorage.getItem(readKey(me, friendId)) || 0);
  return messages.some((m) => m.sender_id === friendId && m.id > seen &&
    Date.now() - new Date(m.created_at).getTime() < DAY);
};

/** loads my messages and adds new incoming ones live */
export function useDirectMessages(me) {
  const [messages, setMessages] = useState([]);
  const [, setReadTick] = useState(0);

  // redraw when a chat is read, so the dot disappears
  useEffect(() => {
    const onRead = () => setReadTick((n) => n + 1);
    window.addEventListener('dm-read', onRead);
    return () => window.removeEventListener('dm-read', onRead);
  }, []);

  // lets a reconnect notice messages that were cleared while offline
  const latest = useRef(messages);
  latest.current = messages;

  const drop = (ids) => setMessages((old) => old.filter((m) => !ids.includes(m.id)));

  useEffect(() => {
    const onCleared = (e) => drop(e.detail);
    window.addEventListener('dm-cleared', onCleared);
    return () => window.removeEventListener('dm-cleared', onCleared);
  }, []);

  useEffect(() => {
    if (!me) return undefined; // not logged in yet
    const add = (rows) => setMessages((old) => merge(old, rows));
    const resync = () => {
      const before = new Set(latest.current.map((m) => m.id));
      listDirectMessages()
        .then((rows) => setMessages((old) => merge(old.filter((m) => !before.has(m.id)), rows)))
        .catch(() => { });
    };
    const channel = supabase
      .channel(`dm-${me}`)
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'direct_messages', filter: `receiver_id=eq.${me}` },
        (payload) => {
          add([payload.new]);
          if (loadChatSound()) playChatPing(); // same sound and on/off setting as group chat
        })
      // no filter: Supabase cannot filter delete events, and they carry only the id
      .on('postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'direct_messages' },
        (payload) => drop([payload.old.id]))
      .subscribe((status) => {
        // also runs after a reconnect, so missed messages are fetched
        if (status === 'SUBSCRIBED') resync();
      });
    listDirectMessages().then(add).catch(() => { });
    return () => { supabase.removeChannel(channel); };
  }, [me]);

  const send = async (to, body) => {
    const row = await sendDirectMessage(to, body);
    setMessages((old) => merge(old, [row]));
  };

  const unread = messages.filter((m) => m.receiver_id === me && hasUnread([m], me, m.sender_id)).length;

  return { messages, send, unread };
}

export default function DirectChat({ me, friend, messages, send, onClose }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const list = useRef(null);
  const input = useRef(null);
  const panel = useRef(null);
  const [replyTo, setReplyTo] = useState(null);
  const swipe = useRef(null);
  const [confirming, setConfirming] = useState(false);
  const [clearing, setClearing] = useState(false);
  const prefix = replyTo ? `[re:${replyTo.id}]\n` : '';

  function startReply(m) {
    setReplyTo(m);
    input.current.focus({ preventScroll: true });
  }

  function swipeStart(e, m) {
    if (e.pointerType === 'touch') swipe.current = { m, x: e.clientX, dx: 0 };
  }

  function swipeMove(e) {
    if (!swipe.current) return;
    swipe.current.dx = Math.max(0, Math.min(e.clientX - swipe.current.x, 80)); // slide right only
    e.currentTarget.style.transform = `translateX(${swipe.current.dx}px)`;
  }

  function swipeEnd(e) {
    e.currentTarget.style.transform = '';
    const done = swipe.current;
    swipe.current = null;
    if (done && e.type === 'pointerup' && done.dx >= SWIPE_REPLY) startReply(done.m);
  }

  // deletes the messages from the database, so they go for both people
  async function clearChat() {
    setClearing(true);
    setError('');
    const { data, error: failed } = await supabase
      .from('direct_messages')
      .delete()
      .or(`and(sender_id.eq.${me},receiver_id.eq.${friend.id}),and(sender_id.eq.${friend.id},receiver_id.eq.${me})`)
      .select('id');
    // no rows deleted usually means the database has no delete policy
    if (failed || !data.length) setError(`Chat not cleared: ${failed ? failed.message : 'the database deleted 0 messages'}`);
    else {
      window.dispatchEvent(new CustomEvent('dm-cleared', { detail: data.map((m) => m.id) }));
      setReplyTo(null);
    }
    setConfirming(false);
    setClearing(false);
  }

  const nameOf = (m) => (m.sender_id === me ? 'You' : friend.display_name || friend.username);

  // mascot: one private room per pair of friends (both sides build the same id)
  const [typing, setTyping] = useState(false);
  const typingTimer = useRef(null);
  const room = `dm-${[me, friend.id].sort().join('-')}`;
  const inChat = useChatPresence(me, '', savedCharacter(), room, typing);
  const peek = inChat
    .filter((p) => p.key === friend.id)
    .map((p) => ({ ...p, name: friend.display_name || friend.username }));
  const friendHere = peek.length > 0;
  const status = peek[0]?.typing ? 'typing…' : friendHere ? 'in this chat' : 'Messages disappear after 24 hours';

  useEffect(() => () => clearTimeout(typingTimer.current), []);

  function handleChange(value) {
    setText(value);
    clearTimeout(typingTimer.current);
    setTyping(!!value.trim());
    typingTimer.current = setTimeout(() => setTyping(false), TYPING_MS);
  }

  // tell the service worker which chat is on screen, so it only silences this friend
  useEffect(() => {
    const worker = navigator.serviceWorker;
    if (!worker) return undefined;
    const answer = (e) => {
      if (e.data?.type === 'which-chat') e.ports[0]?.postMessage(friend.id);
    };
    worker.addEventListener('message', answer);
    worker.startMessages();
    return () => worker.removeEventListener('message', answer);
  }, [friend.id]);

  const chat = messages.filter(
    (m) => (m.sender_id === friend.id || m.receiver_id === friend.id) &&
      now - new Date(m.created_at).getTime() < DAY
  );
  const lastId = chat.at(-1)?.id;
  const lastMine = chat.at(-1)?.sender_id === me;

  // follow new messages only if I'm already at the bottom
  const atBottom = useRef(true);
  const [showDown, setShowDown] = useState(false);
  const toBottom = () => { list.current.scrollTop = list.current.scrollHeight; };
  function handleScroll() {
    const el = list.current;
    atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    setShowDown(!atBottom.current);
  }

  useEffect(() => {
    input.current.focus({ preventScroll: true });
    const timer = setInterval(() => setNow(Date.now()), 60000); // drop expired messages
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (atBottom.current || lastMine) toBottom(); // scrolls the chat only, not the page
    if (lastId) {
      localStorage.setItem(readKey(me, friend.id), lastId);
      window.dispatchEvent(new Event('dm-read'));
    }
  }, [lastId, me, friend.id]);

  // keep the newest message visible when the mascot pops up
  useEffect(() => {
    if (atBottom.current) toBottom();
  }, [friendHere]);

  // the phone keyboard covers the page, so fit the chat into the part still visible
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return undefined;
    const fit = () => {
      panel.current.style.height = `${view.height}px`;
      panel.current.style.top = `${view.offsetTop}px`;
      if (atBottom.current) toBottom();
    };
    fit();
    view.addEventListener('resize', fit);
    view.addEventListener('scroll', fit);
    return () => {
      view.removeEventListener('resize', fit);
      view.removeEventListener('scroll', fit);
    };
  }, []);

  // give the open chat its own history entry, so the phone's back button closes only the chat
  const closeChat = useRef(onClose);
  closeChat.current = onClose;
  useEffect(() => {
    if (!window.history.state?.dmChat) window.history.pushState({ ...window.history.state, dmChat: true }, '');
    const onBack = () => closeChat.current();
    window.addEventListener('popstate', onBack);
    return () => window.removeEventListener('popstate', onBack);
  }, []);
  const goBack = () => window.history.back(); // the listener above then closes the chat

  async function submit(e) {
    e.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    setError('');
    try {
      await send(friend.id, prefix + body);
      sendPush(friend.id, { message: body, type: 'dm' }); // no await, so Send stays fast
      setReplyTo(null);
      setText('');
      setTyping(false);
    } catch {
      setError('Message not sent. Please try again.');
    }
    setBusy(false);
    input.current?.focus({ preventScroll: true }); // keep typing after Send
  }

  // drawn on <body>, so no page layout can trap or clip the full-screen chat
  return createPortal(
    <div className="st-page chat-portal">
      <aside ref={panel} className="dm" aria-label={`Chat with ${friend.display_name}`}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return;
          if (replyTo) setReplyTo(null); // first Escape cancels the reply
          else goBack();
        }}>
        <header>
          <button type="button" className="ghost dm-back" onClick={goBack} aria-label="Back to friends">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
              <path d="M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z" />
            </svg>
          </button>
          <span className="dm-avatar" aria-hidden="true">
            {friend.avatar_url ? <img src={friend.avatar_url} alt="" /> : (friend.display_name || friend.username || '?').charAt(0).toUpperCase()}
          </span>
          <span className="dm-who">
            <strong>{friend.display_name}</strong>
            <small>{status}</small>
          </span>
          {chat.length > 0 && (
            <button type="button" className="ghost dm-clear" onClick={() => setConfirming(true)}>Clear chat</button>
          )}
          <button type="button" className="ghost dm-close" onClick={goBack} aria-label="Close chat">✕</button>
        </header>

        {confirming && (
          <div className="dm-confirm" role="alert">
            <span>Delete all messages for both of you? This cannot be undone.</span>
            <button type="button" className="ghost" onClick={() => setConfirming(false)}>Cancel</button>
            <button type="button" className="dm-danger" disabled={clearing} onClick={clearChat}>Delete</button>
          </div>
        )}

        <div className="dm-list" ref={list} onScroll={handleScroll} aria-live="polite">
          {chat.length === 0 && <p className="dm-empty">No messages yet. Say hello 👋</p>}
          {chat.map((m, i) => {
            const { replyId, text: words } = parseBody(m.body);
            const original = replyId && chat.find((c) => c.id === replyId);
            const mine = m.sender_id === me ? 'mine' : '';
            const first = chat[i - 1]?.sender_id !== m.sender_id ? 'first' : ''; // starts a group
            return (
              <div key={m.id} className={`dm-row ${mine} ${first}`}>
                <div className={`dm-msg ${mine}`}
                  onPointerDown={(e) => swipeStart(e, m)} onPointerMove={swipeMove}
                  onPointerUp={swipeEnd} onPointerCancel={swipeEnd}>
                  {replyId && (
                    <span className="dm-quote">
                      {original ? <><b>{nameOf(original)}</b><span>{parseBody(original.body).text}</span></> : <span>Message expired</span>}
                    </span>
                  )}
                  {words}
                  <small>{new Date(m.created_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</small>
                </div>
                <button type="button" className="dm-reply" onClick={() => startReply(m)} aria-label="Reply" title="Reply">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 17l-5-5 5-5" />
                    <path d="M4 12h11a5 5 0 0 1 5 5v2" />
                  </svg>
                </button>
              </div>
            );
          })}
          {friendHere && <div className="dm-peek-spacer" aria-hidden="true" />}
        </div>

        {error && <p role="alert" className="st-error">{error}</p>}
        <div className="dm-compose">
          {/* zero-height anchor: the mascot sits on the top edge of the message box */}
          <div style={{ position: 'relative', height: 0 }}>
            <ChatMascot people={peek} left={16} />
            {showDown && chat.length > 0 && (
              <button type="button" className="dm-down" onMouseDown={(e) => e.preventDefault()} onClick={toBottom} aria-label="Go to newest message">↓</button>
            )}
          </div>
          {replyTo && (
            <div className="dm-replying">
              <span className="dm-quote">
                <b>Replying to {nameOf(replyTo)}</b>
                <span>{parseBody(replyTo.body).text}</span>
              </span>
              <button type="button" className="ghost" onMouseDown={(e) => e.preventDefault()} onClick={() => setReplyTo(null)} aria-label="Cancel reply">✕</button>
            </div>
          )}
          <form onSubmit={submit}>
            <input ref={input} value={text} maxLength={500 - prefix.length} placeholder="Write a message…" aria-label="Message"
              onChange={(e) => handleChange(e.target.value)} />
            {/* preventDefault keeps focus in the input, so the phone keyboard stays open */}
            <button type="submit" className="dm-send" disabled={busy} onMouseDown={(e) => e.preventDefault()} aria-label="Send">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
                <path d="M2 21l21-9L2 3v7l15 2-15 2z" />
              </svg>
            </button>
          </form>
        </div>
      </aside>
    </div>,
    document.body
  );
}
