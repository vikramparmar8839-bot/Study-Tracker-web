import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { listFriendships, sendFriendRequest, respondToRequest, removeFriendship } from '../lib/api';
import { supabase } from '../lib/supabaseClient';
import './social.css';
import './friends.css';
import DirectChat, { hasUnread } from './DirectChat';

// photo if they have one, otherwise the first letter of their name
function Person({ p, note }) {
  return (
    <span className="fr-person">
      <span className="fr-avatar" aria-hidden="true">
        {p.avatar_url ? <img src={p.avatar_url} alt="" /> : (p.display_name || p.username || '?').charAt(0).toUpperCase()}
      </span>
      <span>
        <strong>{p.display_name}</strong> <small>@{p.username}{note}</small>
      </span>
    </span>
  );
}

export default function Friends({ dm }) {
  const { user } = useAuth();
  const [data, setData] = useState({ friends: [], incoming: [], outgoing: [] });
  const [suggestions, setSuggestions] = useState([]);
  const [chatWith, setChatWith] = useState(null);
  const [confirmId, setConfirmId] = useState(null); // friendship waiting for a "yes, remove"
  const { messages, send } = dm; // loaded in App, so the tab can show a dot
  const [username, setUsername] = useState('');
  const [msg, setMsg] = useState({ type: '', text: '' });

  const refresh = useCallback(async () => {
    setData(await listFriendships(user.id));
    // if this fails, the rest of the page still works and the section stays hidden
    const { data: rows } = await supabase.rpc('friend_suggestions');
    setSuggestions(rows ?? []);
  }, [user.id]);
  useEffect(() => { refresh().catch((e) => setMsg({ type: 'error', text: e.message })); }, [refresh]);

  const run = async (fn, okText) => {
    try { await fn(); setMsg({ type: 'ok', text: okText }); await refresh(); }
    catch (e) { setMsg({ type: 'error', text: e.message }); }
  };

  return (
    <section className={`st-page fr-layout ${chatWith ? 'chatting' : ''}`}>
      <div className="page-header">
        <div>
          <h1>Friends</h1>
          <p>Add friends by username to compare study time.</p>
        </div>
      </div>

      <div className="fr-main">
      <form className="st-inline glass" onSubmit={(e) => {
        e.preventDefault();
        if (!username.trim()) return;
        run(() => sendFriendRequest(username.replace(/^@/, '')), 'Request sent').then(() => setUsername(''));
      }}>
        <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Friend's username" />
        <button type="submit">Send request</button>
      </form>
      {msg.text && <p className={msg.type === 'error' ? 'st-error' : 'st-ok'}>{msg.text}</p>}

      {data.incoming.length > 0 && (
        <>
          <h2>Requests</h2>
          <ul className="st-list">
            {data.incoming.map((p) => (
              <li key={p.requestId} className="glass">
                <Person p={p} />
                <span className="fr-actions">
                  <button onClick={() => run(() => respondToRequest(p.requestId, true), 'Friend added')}>Accept</button>
                  <button className="ghost" onClick={() => run(() => respondToRequest(p.requestId, false), 'Request declined')}>Decline</button>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2>Your friends ({data.friends.length})</h2>
      <ul className="st-list">
        {data.friends.map((f) => {
          const unread = hasUnread(messages, user.id, f.id);
          const asking = confirmId === f.friendshipId;
          return (
            <li key={f.friendshipId} className="glass fr-row">
              {/* tap the friend to chat */}
              <button type="button" className="fr-open" onClick={() => setChatWith(f)}>
                <Person p={f} />
                <span className={unread ? 'fr-hint new' : 'fr-hint'}>{unread ? 'New message' : 'Chat ›'}</span>
              </button>
              <button type="button" className="fr-more" aria-label={`Options for ${f.display_name}`} aria-expanded={asking}
                onClick={() => setConfirmId(asking ? null : f.friendshipId)}>⋯</button>
              {asking && (
                <div className="fr-confirm">
                  <span>Remove {f.display_name} from friends?</span>
                  <button type="button" className="ghost" onClick={() => setConfirmId(null)}>Keep</button>
                  <button type="button" className="fr-danger" onClick={() => {
                    setConfirmId(null);
                    run(() => removeFriendship(f.friendshipId), 'Friend removed');
                  }}>Remove</button>
                </div>
              )}
            </li>
          );
        })}
        {data.friends.length === 0 && <li className="st-muted">No friends yet.</li>}
      </ul>

      {suggestions.length > 0 && (
        <>
          <h2>Suggested</h2>
          <ul className="st-list">
            {suggestions.map((p) => (
              <li key={p.user_id} className="glass">
                <Person p={p} note={` · Also in ${p.group_name}`} />
                <button onClick={() => run(() => sendFriendRequest(p.username), 'Request sent')}>Add</button>
              </li>
            ))}
          </ul>
        </>
      )}

      {data.outgoing.length > 0 && (
        <>
          <h2>Sent requests</h2>
          <ul className="st-list">
            {data.outgoing.map((p) => (
              <li key={p.requestId} className="glass">
                <Person p={p} note=" · pending" />
                <button className="ghost" onClick={() => run(() => removeFriendship(p.requestId), 'Request cancelled')}>Cancel</button>
              </li>
            ))}
          </ul>
        </>
      )}
      </div>
      {chatWith && (
        <DirectChat key={chatWith.id} me={user.id} friend={chatWith} messages={messages} send={send} onClose={() => setChatWith(null)} />
      )}
    </section>
  );
}
