/**
 * Who does a clicked "@Name" mean? `people` are the ones who can be mentioned in this chat
 * (group members, or me and the other person in a one-to-one chat); `mentionIds` are the ids the
 * message itself says it mentions (newer apps send them), used to tell two people with the same name apart.
 *
 * Returns { person } when it is one person, { all: true } for "@all", or { unknown: name } otherwise
 * (they left the group, the name was typed by hand and matches nobody, or it matches several people).
 */
export function resolveMention(mention, people = [], mentionIds = []) {
  const name = String(mention ?? '').replace(/^@/, '').trim();
  const lower = name.toLowerCase();
  if (!name) return { unknown: '' };
  if (lower === 'all') return { all: true };

  const ids = new Set(mentionIds ?? []);
  const pick = (list) => {
    if (list.length === 1) return list[0];
    const marked = list.filter((p) => ids.has(p.id));
    return marked.length === 1 ? marked[0] : null;
  };
  const norm = (s) => String(s ?? '').trim().toLowerCase();

  // 1. The whole name ("@Asha Rao").
  const whole = people.filter((p) => norm(p.name) === lower);
  if (whole.length) {
    const one = pick(whole);
    return one ? { person: one } : { unknown: name };
  }
  // 2. The first name, or the start of the name ("@Asha" for "Asha Rao").
  const start = people.filter((p) => norm(p.name).startsWith(`${lower} `) || norm(p.name).split(/\s+/)[0] === lower);
  if (start.length) {
    const one = pick(start);
    return one ? { person: one } : { unknown: name };
  }
  return { unknown: name };
}
