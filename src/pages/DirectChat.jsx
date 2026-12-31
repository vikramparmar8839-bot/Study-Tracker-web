import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { listDirectMessages, sendDirectMessage } from '../lib/api';
import { supabase } from '../lib/supabaseClient';
import useChatPresence from '../hooks/useChatPresence';
import ChatMascot from './ChatMascot';
import { loadChatSound, playChatPing } from '../hooks/chatSound';
import './direct-chat.css';

const DAY = 24 * 60 * 60 * 1000;
const TYPING_MS = 2500; // "typing" stops this long after the last key
const savedCharacter = () => {
  try { return localStorage.getItem('st-chat-character') || ''; } catch { return ''; } // set on the Settings page
};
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

  useEffect(() => {
    if (!me) return undefined; // not logged in yet
    const add = (rows) => setMessages((old) => merge(old, rows));
    const channel = supabase
      .channel(`dm-${me}`)
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'direct_messages', filter: `receiver_id=eq.${me}` },
        (payload) => {
          add([payload.new]);
          if (loadChatSound()) playChatPing(); // same sound and on/off setting as group chat
        })
      .subscribe((status) => {
        // also runs after a reconnect, so missed messages are fetched
        if (status === 'SUBSCRIBED') listDirectMessages().then(add).catch(() => { });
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

  // mascot: one private room per pair of friends (both sides build the same id)
  const [typing, setTyping] = useState(false);
  const typingTimer = useRef(null);
  const room = `dm-${[me, friend.id].sort().join('-')}`;
  const inChat = useChatPresence(me, '', savedCharacter(), room, typing);
  const peek = inChat
    .filter((p) => p.key === friend.id)
    .map((p) => ({ ...p, name: friend.display_name || friend.username }));
  const friendHere = peek.length > 0;

  useEffect(() => () => clearTimeout(typingTimer.current), []);

  function handleChange(value) {
    setText(value);
    clearTimeout(typingTimer.current);
    setTyping(!!value.trim());
    typingTimer.current = setTimeout(() => setTyping(false), TYPING_MS);
  }

  const chat = messages.filter(
    (m) => (m.sender_id === friend.id || m.receiver_id === friend.id) &&
      now - new Date(m.created_at).getTime() < DAY
  );
  const lastId = chat.at(-1)?.id;

  useEffect(() => {
    input.current.focus({ preventScroll: true });
    const timer = setInterval(() => setNow(Date.now()), 60000); // drop expired messages
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    list.current.scrollTop = list.current.scrollHeight; // scrolls the chat only, not the page
    if (lastId) {
      localStorage.setItem(readKey(me, friend.id), lastId);
      window.dispatchEvent(new Event('dm-read'));
    }
  }, [lastId, me, friend.id]);

  // keep the newest message visible when the mascot pops up
  useEffect(() => {
    list.current.scrollTop = list.current.scrollHeight;
  }, [friendHere]);

  // the phone keyboard covers the page, so fit the chat into the part still visible
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return undefined;
    const fit = () => {
      panel.current.style.height = `${view.height}px`;
      panel.current.style.top = `${view.offsetTop}px`;
      list.current.scrollTop = list.current.scrollHeight;
    };
    fit();
    view.addEventListener('resize', fit);
    view.addEventListener('scroll', fit);
    return () => {
      view.removeEventListener('resize', fit);
      view.removeEventListener('scroll', fit);
    };
  }, []);

  async function submit(e) {
    e.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    setError('');
    try {
      await send(friend.id, body);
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
        onKeyDown={(e) => e.key === 'Escape' && onClose()}>
        <header>
          <button type="button" className="ghost dm-back" onClick={onClose} aria-label="Back to friends">←</button>
          <span className="dm-avatar" aria-hidden="true">
            {friend.avatar_url ? <img src={friend.avatar_url} alt="" /> : (friend.display_name || friend.username || '?').charAt(0).toUpperCase()}
          </span>
          <span className="dm-who">
            <strong>{friend.display_name}</strong>
            <small>Messages disappear after 24 hours</small>
          </span>
          <button type="button" className="ghost dm-close" onClick={onClose} aria-label="Close chat">✕</button>
        </header>

        <div className="dm-list" ref={list} aria-live="polite">
          {chat.length === 0 && <p className="dm-empty">No messages yet. Say hello 👋</p>}
          {chat.map((m) => (
            <div key={m.id} className={`dm-msg ${m.sender_id === me ? 'mine' : ''}`}>
              {m.body}
              <small>{new Date(m.created_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</small>
            </div>
          ))}
          {friendHere && <div className="dm-peek-spacer" aria-hidden="true" />}
        </div>

        {error && <p role="alert" className="st-error">{error}</p>}
        <div className="dm-compose">
          {/* zero-height anchor: the mascot sits on the top edge of the message box */}
          <div style={{ position: 'relative', height: 0 }}>
            <ChatMascot people={peek} left={16} />
          </div>
          <form onSubmit={submit}>
            <input ref={input} value={text} maxLength={500} placeholder="Write a message…" aria-label="Message"
              onChange={(e) => handleChange(e.target.value)} />
            <button type="submit" disabled={busy}>Send</button>
          </form>
        </div>
      </aside>
    </div>,
    document.body
  );
}
