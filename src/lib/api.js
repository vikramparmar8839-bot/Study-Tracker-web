import { supabase } from './supabaseClient';

export const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';

const unwrap = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};

/* ---------------- study sessions ---------------- */

export const SESSION_SAVED_EVENT = 'studytrack-session-saved';
const PENDING_KEY = 'studytrack-pending-sessions';

/** Save a finished Focus session. Server recomputes duration and rejects cheating. */
export async function saveSession({ id, startedAt, endedAt, subject = null, groupId = null }) {
  const { data, error } = await supabase
    .from('study_sessions')
    .insert({
      ...(id ? { id } : {}),
      started_at: new Date(startedAt).toISOString(),
      ended_at: new Date(endedAt).toISOString(),
      subject: subject || null,
      group_id: groupId,
    })
    .select()
    .single();
  if (error) {
    if (error.code === '23505') return null; // the server already saved this run (same id): nothing to do
    throw new Error(error.message);
  }
  return data;
}

/* ---- offline-safe saving for the Pomodoro timer ---- */

const readPending = () => {
  try { return JSON.parse(localStorage.getItem(PENDING_KEY)) || []; } catch { return []; }
};
const writePending = (list) => {
  try { localStorage.setItem(PENDING_KEY, JSON.stringify(list)); } catch { /* storage unavailable */ }
};

async function trySend(entry) {
  const { error } = await supabase.from('study_sessions').insert({
    id: entry.id,
    started_at: new Date(entry.startedAt).toISOString(),
    ended_at: new Date(entry.endedAt).toISOString(),
    subject: entry.subject || null,
  });
  if (!error) return 'saved';
  if (error.code === '23505') return 'saved';       // already stored earlier (retry after a lost response)
  if (error.code) return 'rejected';                // server said no (validation/RLS): retrying will not help
  return 'retry';                                   // network problem: try again later
}

/**
 * Call when a Focus session finishes. Safe to call when logged out or offline:
 * the session is kept on the device and sent on the next login / page load.
 */
export async function saveFocusSession({ subject = '', seconds, id = null }) {
  if (!seconds || seconds < 60) return;
  const endedAt = Date.now();
  const entry = {
    id: id || crypto.randomUUID(),
    startedAt: endedAt - seconds * 1000,
    endedAt,
    subject,
  };

  const { data } = await supabase.auth.getSession();
  if (!data.session) {                              // not logged in yet: keep it for later
    writePending([...readPending(), entry]);
    return;
  }
  const result = await trySend(entry);
  if (result === 'retry') writePending([...readPending(), entry]);
  if (result === 'saved') window.dispatchEvent(new Event(SESSION_SAVED_EVENT));
}

/** Send any sessions that could not be saved earlier. Called automatically after login. */
export async function flushPendingSessions() {
  const pending = readPending();
  if (!pending.length) return;
  const { data } = await supabase.auth.getSession();
  if (!data.session) return;

  const keep = [];
  let savedAny = false;
  for (const entry of pending) {
    const result = await trySend(entry);
    if (result === 'retry') keep.push(entry);
    if (result === 'saved') savedAny = true;
  }
  writePending(keep);
  if (savedAny) window.dispatchEvent(new Event(SESSION_SAVED_EVENT));
}

/** Numbers for the dashboard: today, this week, streak, plus this week's seconds per day and per subject. */
export async function getMyStats() {
  const rows = await supabase.rpc('my_stats', { p_tz: TZ }).then(unwrap);
  const r = rows?.[0] ?? {};
  return {
    todaySec: Number(r.today_sec ?? 0),
    weekSec: Number(r.week_sec ?? 0),
    streak: r.streak ?? 0,
    // undefined (not {}) when the server function hasn't been updated yet,
    // so the dashboard falls back to this device's own log
    daySec: r.day_sec ?? undefined,         // { "YYYY-MM-DD": seconds }
    subjectSec: r.subject_sec ?? undefined, // { "Subject name": seconds }
  };
}

/**
 * One month of study for the Calendar page (month is 1-12).
 * Returns { "YYYY-MM-DD": { sec, subjects: { "Subject": seconds } } } for days that have study.
 */
export async function getMonthStats(year, month) {
  const rows = await supabase.rpc('my_month', { p_year: year, p_month: month, p_tz: TZ }).then(unwrap);
  const days = {};
  for (const r of rows ?? []) {
    days[r.study_date] = { sec: Number(r.total_sec ?? 0), subjects: r.subject_sec ?? {} };
  }
  return days;
}

/* ---------------- leaderboards ---------------- */

export const friendsLeaderboard = (period = 'week') =>
  supabase.rpc('friends_leaderboard', { p_period: period, p_tz: TZ }).then(unwrap);

export const groupLeaderboard = (groupId, period = 'week') =>
  supabase.rpc('group_leaderboard', { p_group: groupId, p_period: period, p_tz: TZ }).then(unwrap);

/** Last week's totals for me and my friends: [{ user_id, total_sec, same_point_sec }] */
export const friendsLastWeek = () =>
  supabase.rpc('friends_last_week', { p_tz: TZ }).then(unwrap);

/* ---------------- friends ---------------- */

export const sendFriendRequest = (username) =>
  supabase.rpc('send_friend_request', { p_username: username }).then(unwrap);

export const respondToRequest = (id, accept) =>
  supabase.rpc('respond_friend_request', { p_id: id, p_accept: accept }).then(unwrap);

export const removeFriendship = (id) =>
  supabase.from('friendships').delete().eq('id', id).then(unwrap);

export async function listFriendships(myId) {
  const rows = await supabase
    .from('friendships')
    .select(`id, status, created_at, requester_id, receiver_id,
             requester:profiles!friendships_requester_id_fkey(id, username, display_name, avatar_url),
             receiver:profiles!friendships_receiver_id_fkey(id, username, display_name, avatar_url)`)
    .then(unwrap);

  return {
    friends: rows
      .filter((r) => r.status === 'accepted')
      .map((r) => ({ friendshipId: r.id, ...(r.requester_id === myId ? r.receiver : r.requester) })),
    incoming: rows.filter((r) => r.status === 'pending' && r.receiver_id === myId)
      .map((r) => ({ requestId: r.id, ...r.requester })),
    outgoing: rows.filter((r) => r.status === 'pending' && r.requester_id === myId)
      .map((r) => ({ requestId: r.id, ...r.receiver })),
  };
}

/* ---------------- groups ---------------- */

export const createGroup = (name) => supabase.rpc('create_group', { p_name: name }).then(unwrap);
export const joinGroup = (code) => supabase.rpc('join_group', { p_code: code }).then(unwrap);

export const listMyGroups = () =>
  supabase.from('groups').select('id, name, invite_code, owner_id, created_at').order('created_at').then(unwrap);

export const leaveGroup = (groupId, myId) =>
  supabase.from('group_members').delete().eq('group_id', groupId).eq('user_id', myId).then(unwrap);

/* ---------------- shared group timer ---------------- */

export const getGroupTimer = (groupId) =>
  supabase.from('group_timers').select('*').eq('group_id', groupId).maybeSingle().then(unwrap);

export const timerStart = (groupId, mode, durationSec) =>
  supabase.rpc('group_timer_start', { p_group: groupId, p_mode: mode, p_duration_sec: durationSec }).then(unwrap);
export const timerPause = (groupId) => supabase.rpc('group_timer_pause', { p_group: groupId }).then(unwrap);
export const timerResume = (groupId) => supabase.rpc('group_timer_resume', { p_group: groupId }).then(unwrap);
export const timerStop = (groupId) => supabase.rpc('group_timer_stop', { p_group: groupId }).then(unwrap);

export const getServerOffsetMs = async () => {
  const t0 = Date.now();
  const serverIso = await supabase.rpc('server_now').then(unwrap);
  const t1 = Date.now();
  return new Date(serverIso).getTime() - (t0 + t1) / 2; // add to Date.now() to get server time
};
// Paste at the bottom of src/lib/api.js (replaces the "shared group timer" block once you remove the old UI)

/* ---------------- per-member live status ---------------- */

export const memberStatusSet = (groupId, state, paused, remainingSec, totalSec, runId = null, creditGroup = null, subject = null) =>
  supabase
    .rpc('member_status_set', {
      p_group: groupId,
      p_state: state,
      p_paused: paused,
      p_remaining_sec: remainingSec,
      p_total_sec: totalSec,
      p_run_id: runId,
      p_credit_group: creditGroup,
      p_subject: subject || null,
    })
    .then(unwrap);

export const memberStatusTouch = (groupId) =>
  supabase.rpc('member_status_touch', { p_group: groupId }).then(unwrap);

export const listMemberStatuses = (groupId) =>
  supabase.from('group_member_status').select('*').eq('group_id', groupId).then(unwrap);
// Paste at the bottom of src/lib/api.js

/* ---------------- group chat ---------------- */

export const sendGroupMessage = (groupId, body) =>
  supabase.rpc('chat_send', { p_group: groupId, p_body: body }).then(unwrap);

/** newest 50 messages, returned oldest -> newest */
export const listGroupMessages = (groupId, limit = 50) =>
  supabase
    .from('group_messages')
    .select('id, group_id, user_id, sender_name, body, created_at')
    .eq('group_id', groupId)
    .order('created_at', { ascending: false })
    .limit(limit)
    .then(unwrap)
    .then((rows) => rows.reverse());
// Paste at the bottom of src/lib/api.js (below the group chat functions)

/** time of the newest message in a group (or null) */
export const newestMessageAt = (groupId) =>
  supabase
    .from('group_messages')
    .select('created_at')
    .eq('group_id', groupId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
    .then(unwrap)
    .then((row) => row?.created_at ?? null);

/** how many messages from OTHER people arrived after `sinceIso` */
export const countUnreadMessages = (groupId, sinceIso, myId) =>
  supabase
    .from('group_messages')
    .select('id', { count: 'exact', head: true })
    .eq('group_id', groupId)
    .neq('user_id', myId)
    .gt('created_at', sinceIso)
    .then(({ count, error }) => {
      if (error) throw new Error(error.message);
      return count ?? 0;
    });

/* ---------------- weekly recap ---------------- */

export async function getWeeklyRecap() {
  const rows = await supabase.rpc('weekly_recap', { p_tz: TZ }).then(unwrap);
  const r = rows?.[0] ?? {};
  return {
    totalSec: Number(r.total_sec ?? 0),
    prevSec: Number(r.prev_sec ?? 0),
    daySec: r.day_sec ?? {},
    subjectSec: r.subject_sec ?? {},
  };
}

/* ---------------- private chat ---------------- */

const DM_COLS = 'id, sender_id, receiver_id, body, created_at';

/** my private messages from the last 24 hours (the database hides older ones) */
export const listDirectMessages = () =>
  supabase.from('direct_messages').select(DM_COLS)
    .order('id', { ascending: false }).limit(500).then(unwrap);

export const sendDirectMessage = (receiverId, body) =>
  supabase.from('direct_messages').insert({ receiver_id: receiverId, body })
    .select(DM_COLS).single().then(unwrap);
