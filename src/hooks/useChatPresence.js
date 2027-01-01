import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabaseClient';

/* Who has THIS chat open right now? Each room has its own channel.
   Presence is only used for "in the chat / left": Supabase allows very few presence updates per
   client (5 per 30 s by default) and closes the channel above that. Typing changes often,
   so it goes over Broadcast instead.
   Returns [{ key: userId, name, character, typing }] for the OTHER people who are in the chat.
   `typing` is optional (the private chat uses it). `groupId` can be any room id. */
const CHANNEL = 'st-group-chat-presence';
const NOBODY = [];
const HIDE_DELAY_MS = 5000; // a quick app switch shouldn't count as leaving
const RETRY_MS = 3000;

export default function useChatPresence(userId, name, character = '', groupId, typing = false) {
  // remember which group the list belongs to, so one group's people never show in another
  const [room, setRoom] = useState({ groupId: null, people: NOBODY });
  const [typers, setTypers] = useState({});
  const [attempt, setAttempt] = useState(0); // bump to rebuild a closed channel
  const channelRef = useRef(null);
  const readyRef = useRef(false);
  const trackedRef = useRef(false);
  const meRef = useRef({});
  meRef.current = { name, character };
  const typingRef = useRef(typing);
  typingRef.current = typing;

  const sendTyping = (channel, value) =>
    channel.send({ type: 'broadcast', event: 'typing', payload: { key: userId, typing: value } });

  useEffect(() => {
    if (!userId || !groupId) return undefined;

    let alive = true;
    let hideTimer;
    let retryTimer;
    const channel = supabase.channel(`${CHANNEL}:${groupId}`, { config: { presence: { key: userId } } });
    channelRef.current = channel;

    const join = () => {
      trackedRef.current = true;
      channel.track({ ...meRef.current, at: Date.now() });
    };

    channel
      .on('presence', { event: 'sync' }, () => {
        setRoom({
          groupId,
          people: Object.entries(channel.presenceState())
            .filter(([key]) => key !== userId)
            .map(([key, metas]) => ({
              key,
              name: metas?.[0]?.name || 'Someone',
              character: metas?.[0]?.character || '',
            })),
        });
      })
      .on('presence', { event: 'join' }, ({ key }) => {
        // tell newcomers that I'm in the middle of typing
        if (key !== userId && typingRef.current && !document.hidden) sendTyping(channel, true);
      })
      .on('presence', { event: 'leave' }, ({ key, currentPresences }) => {
        // they're fully gone: forget their typing state
        if (!currentPresences.length) setTypers((old) => ({ ...old, [key]: false }));
      })
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        setTypers((old) => ({ ...old, [payload.key]: payload.typing }));
      })
      .subscribe((status) => {
        if (!alive) return;
        readyRef.current = status === 'SUBSCRIBED';
        if (status === 'SUBSCRIBED') {
          trackedRef.current = false; // a rejoined channel has forgotten us
          if (!document.hidden) join();
        } else if (status === 'CLOSED') {
          // closed by the server: it won't rejoin by itself
          retryTimer = setTimeout(() => setAttempt((n) => n + 1), RETRY_MS);
        }
      });

    // if the tab stays hidden they are not really "in" the chat
    const onVisibility = () => {
      clearTimeout(hideTimer);
      if (!readyRef.current) return;
      if (!document.hidden) {
        if (!trackedRef.current) join();
        if (typingRef.current) sendTyping(channel, true);
        return;
      }
      sendTyping(channel, false);
      hideTimer = setTimeout(() => {
        trackedRef.current = false;
        channel.untrack();
      }, HIDE_DELAY_MS);
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      alive = false;
      clearTimeout(hideTimer);
      clearTimeout(retryTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      readyRef.current = false;
      channelRef.current = null;
      setTypers({});
      supabase.removeChannel(channel);
    };
  }, [userId, groupId, attempt]);

  // my name or chosen character changed: refresh what others see
  useEffect(() => {
    if (readyRef.current && trackedRef.current) {
      channelRef.current.track({ name, character, at: Date.now() });
    }
  }, [name, character]);

  useEffect(() => {
    if (readyRef.current && !document.hidden) sendTyping(channelRef.current, typing);
  }, [typing]);

  // same array until something changes, like before
  const people = useMemo(
    () => room.people.map((p) => ({ ...p, typing: !!typers[p.key] })),
    [room.people, typers],
  );
  return room.groupId === groupId ? people : NOBODY;
}
