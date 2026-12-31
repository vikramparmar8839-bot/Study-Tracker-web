import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabaseClient';

/* Who has THIS group's chat open right now? Each group has its own channel.
   Uses a Supabase Realtime presence channel: while <GroupChat> is mounted (and the browser tab
   is visible) this person is "in the chat". Closing the chat, switching page, closing the tab or
   losing connection removes them automatically.
   Returns [{ key: userId, name, character, typing }] for the OTHER people who are in the chat.
   `typing` is optional (the private chat uses it). `groupId` can be any room id. */
const CHANNEL = 'st-group-chat-presence';
const NOBODY = [];

export default function useChatPresence(userId, name, character = '', groupId, typing = false) {
  // remember which group the list belongs to, so one group's people never show in another
  const [room, setRoom] = useState({ groupId: null, people: NOBODY });
  const channelRef = useRef(null);
  const readyRef = useRef(false);
  const nameRef = useRef(name);
  nameRef.current = name;
  const characterRef = useRef(character);
  characterRef.current = character;
  const typingRef = useRef(typing);
  typingRef.current = typing;

  useEffect(() => {
    if (!userId || !groupId) return undefined;

    const channel = supabase.channel(`${CHANNEL}:${groupId}`, { config: { presence: { key: userId } } });
    channelRef.current = channel;

    const join = () => channel.track({
      name: nameRef.current, character: characterRef.current, typing: typingRef.current, at: Date.now(),
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        setRoom({
          groupId,
          people: Object.entries(state)
            .filter(([key]) => key !== userId)
            .map(([key, metas]) => ({
              key,
              name: metas?.[0]?.name || 'Someone',
              character: metas?.[0]?.character || '',
              typing: !!metas?.some((m) => m.typing),
            })),
        });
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
  }, [userId, groupId]);

  // my name, chosen character or typing state can change: refresh what others see
  useEffect(() => {
    if (readyRef.current && channelRef.current && !document.hidden) {
      channelRef.current.track({ name, character, typing, at: Date.now() });
    }
  }, [name, character, typing]);

  return room.groupId === groupId ? room.people : NOBODY;
}
