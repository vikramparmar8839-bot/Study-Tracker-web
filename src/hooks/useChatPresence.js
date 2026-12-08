import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabaseClient';

/* Who has the group chat open right now?
   Uses a Supabase Realtime presence channel: while <GroupChat> is mounted (and the browser tab
   is visible) this person is "in the chat". Closing the chat, switching page, closing the tab or
   losing connection removes them automatically.
   Returns [{ key: userId, name }] for the OTHER people who are in the chat. */
const CHANNEL = 'st-group-chat-presence';

export default function useChatPresence(userId, name) {
  const [people, setPeople] = useState([]);
  const channelRef = useRef(null);
  const readyRef = useRef(false);
  const nameRef = useRef(name);
  nameRef.current = name;

  useEffect(() => {
    if (!userId) return undefined;

    const channel = supabase.channel(CHANNEL, { config: { presence: { key: userId } } });
    channelRef.current = channel;

    const join = () => channel.track({ name: nameRef.current, at: Date.now() });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        setPeople(
          Object.entries(state)
            .filter(([key]) => key !== userId)
            .map(([key, metas]) => ({ key, name: metas?.[0]?.name || 'Someone' })),
        );
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          readyRef.current = true;
          if (!document.hidden) join();
        }
      });

    // if the tab is hidden / minimised they are not really "in" the chat
    const onVisibility = () => {
      if (!readyRef.current) return;
      if (document.hidden) channel.untrack();
      else join();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      readyRef.current = false;
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [userId]);

  // my display name can change after the first messages load: refresh what others see
  useEffect(() => {
    if (readyRef.current && channelRef.current && !document.hidden) {
      channelRef.current.track({ name, at: Date.now() });
    }
  }, [name]);

  return people;
}
