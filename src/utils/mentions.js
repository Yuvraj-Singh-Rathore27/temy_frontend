// @mentions while typing: "@" opens a list of the group's members, and the
// people whose names end up in the message are sent along as ids (plus "@all").

/** Groups up to this size let anyone use "@all"; bigger ones only admins. Same rule as the server. */
export const MENTION_ALL_MAX_MEMBERS = 32;
export const ALL = 'all';

const WORD = /[\p{L}\p{N}_]/u;

/** May I use "@all" in this group? */
export function canMentionAll(memberCount, myRole) {
  return memberCount <= MENTION_ALL_MAX_MEMBERS || myRole === 'owner' || myRole === 'admin';
}

/**
 * The "@…" being typed just before the caret, or null.
 * "Hi @ha" → { start: 3, query: 'ha' }. An "@" inside a word (an email address) doesn't count.
 */
export function mentionQuery(text, caret) {
  const before = text.slice(0, caret);
  const at = before.lastIndexOf('@');
  if (at < 0) return null;
  if (at > 0 && WORD.test(before[at - 1])) return null;
  const query = before.slice(at + 1);
  if (query.length > 40 || /[\s@]/.test(query)) return null;
  return { start: at, query };
}

/** Members matching what was typed after "@": any word of the name starts with it, or the name contains it. */
export function filterMembers(members, query) {
  const q = query.trim().toLowerCase();
  if (!q) return members;
  const starts = [];
  const contains = [];
  for (const member of members) {
    const name = member.name.toLowerCase();
    if (name.split(/\s+/).some((word) => word.startsWith(q))) starts.push(member);
    else if (name.includes(q)) contains.push(member);
  }
  return [...starts, ...contains];
}

/** `text` with the "@query" at `start` replaced by "@Name ". Returns { text, caret }. */
export function insertMention(text, start, caret, name) {
  const inserted = `@${name} `;
  // A space typed right after the query is already there: don't add a second one.
  const after = text.slice(caret).replace(/^ /, '');
  return { text: text.slice(0, start) + inserted + after, caret: start + inserted.length };
}

/** Is "@<name>" at `index` of `text`, as a whole name (not the start of a longer word)? */
function mentionAt(text, index, name) {
  if (text[index] !== '@') return false;
  if (index > 0 && WORD.test(text[index - 1])) return false;
  const candidate = text.slice(index + 1, index + 1 + name.length);
  if (candidate.toLowerCase() !== name.toLowerCase()) return false;
  const next = text[index + 1 + name.length];
  return next === undefined || !WORD.test(next);
}

/**
 * Who a message mentions: { ids, all }. `members` are the group's other members ({ id, name });
 * "@all" only counts when `allowAll`. Names are matched whole and case-insensitively.
 */
export function findMentions(text, members, allowAll) {
  const ids = new Set();
  let all = false;
  if (!text?.includes('@')) return { ids: [], all };
  for (let i = text.indexOf('@'); i >= 0; i = text.indexOf('@', i + 1)) {
    if (allowAll && mentionAt(text, i, ALL)) all = true;
    // The longest name wins: "@Harsh Sharma" is Harsh Sharma, not also a member called "Harsh".
    let longest = 0;
    let found = [];
    for (const member of members) {
      if (!member.name || !mentionAt(text, i, member.name)) continue;
      if (member.name.length > longest) {
        longest = member.name.length;
        found = [member.id];
      } else if (member.name.length === longest) {
        found.push(member.id); // two members with the same name: both are meant
      }
    }
    // Typed by hand with just the first name ("@Hanu"), as the server always understood it.
    if (found.length === 0) {
      for (const member of members) {
        const first = member.name?.trim().split(/\s+/)[0];
        if (first && mentionAt(text, i, first)) found.push(member.id);
      }
    }
    for (const id of found) ids.add(id);
  }
  return { ids: [...ids], all };
}

/** Does the text contain "@all" as a whole word? */
export function mentionsAll(text) {
  if (!text?.includes('@')) return false;
  for (let i = text.indexOf('@'); i >= 0; i = text.indexOf('@', i + 1)) if (mentionAt(text, i, ALL)) return true;
  return false;
}

/** Longest name that follows the "@" at `index`, for highlighting full names ("@Asha Rao", not just "@Asha"). */
export function longestNameAt(text, index, names) {
  let best = null;
  for (const name of names) {
    if ((!best || name.length > best.length) && mentionAt(text, index, name)) best = name;
  }
  return best === null ? null : text.slice(index, index + 1 + best.length);
}
