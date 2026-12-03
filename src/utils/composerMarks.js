// Live formatting preview for the message box (drawn by ComposerHighlight.jsx behind the textarea).
//
// markSegments(text) cuts the text into pieces WITHOUT adding or removing a single character:
// joining the pieces' text gives back exactly `text`. That is what keeps the preview lined up
// with the real textarea (and its caret). Marks ("*", "_", "~", "`", "```", "1. ", "- ", "> ")
// are kept as pieces of type "mark"; the text they style carries the style names.
//
// The rules are the same as richText.js (what the bubble shows after sending), so the preview
// matches the sent message. richText.js itself is not changed.

const FENCE = /```([\s\S]*?)```/g;
const FENCE_LANG = /^[\w+#.-]{1,20}\n/;
const INLINE_CODE = /`([^`\n]+)`/;
const LINK = /(https?:\/\/[^\s<>"]+|\bwww\.[\w-]+\.[^\s<>"]+)/i;
const EDGE = '[\\s\\p{P}\\p{S}]';
const STYLES = [
  ['b', '\\*'],
  ['i', '_'],
  ['s', '~'],
].map(([type, m]) => [type, new RegExp(`(^|${EDGE})${m}(?=\\S)([^\\n]*?\\S)${m}(?=$|${EDGE})`, 'u')]);
const TRAILING = /[.,;:!?'"*_~]$/;
const LINE_MARK = /^(\s{0,3}\d{1,3}\.\s+|\s{0,3}[-*•]\s+|>\s?)/;

/** Is there anything in `text` the preview would style? Plain text keeps the textarea as it always was. */
export const hasMarks = (text) => Boolean(text) && (/[`*_~]/.test(text) || /(^|\n)(\s{0,3}(\d{1,3}\.|[-*•])\s|>)/.test(text));

/**
 * Text → [{ text, mark?: true, styles: string[] }]. Styles: 'b' bold, 'i' italic, 's' strike, 'code'.
 * Concatenating every piece's `text` always gives back the input exactly.
 */
export function markSegments(text) {
  const out = [];
  if (!text) return out;
  let last = 0;
  for (const match of text.matchAll(FENCE)) {
    const inner = match[1];
    const lang = FENCE_LANG.exec(inner)?.[0] ?? '';
    const code = inner.slice(lang.length);
    if (!code.replace(/^\n/, '').replace(/\n$/, '').trim()) continue; // "``````" stays as typed
    lines(text.slice(last, match.index), out);
    push(out, '```' + lang, [], true);
    push(out, code, ['code']);
    push(out, '```', [], true);
    last = match.index + match[0].length;
  }
  lines(text.slice(last), out);
  return out;
}

function push(out, text, styles, mark = false) {
  if (!text) return;
  const prev = out.at(-1);
  // Join neighbours that look the same, so the preview has fewer elements.
  if (prev && Boolean(prev.mark) === mark && prev.styles.join() === styles.join()) prev.text += text;
  else out.push(mark ? { text, mark: true, styles } : { text, styles });
}

/** Line by line: a list or quote mark at the start, then the inline formatting. */
function lines(text, out) {
  text.split('\n').forEach((line, i) => {
    if (i > 0) push(out, '\n', []);
    const lineMark = LINE_MARK.exec(line)?.[0] ?? '';
    push(out, lineMark, [], true);
    inlineCode(line.slice(lineMark.length), [], out);
  });
}

function inlineCode(text, styles, out) {
  let rest = text;
  for (let m = INLINE_CODE.exec(rest); m; m = INLINE_CODE.exec(rest)) {
    links(rest.slice(0, m.index), styles, out);
    push(out, '`', styles, true);
    push(out, m[1], [...styles, 'code']);
    push(out, '`', styles, true);
    rest = rest.slice(m.index + m[0].length);
  }
  links(rest, styles, out);
}

/** Links are shown exactly as typed: an "_" inside a URL is not italics. */
function links(text, styles, out) {
  let rest = text;
  for (let m = LINK.exec(rest); m; m = LINK.exec(rest)) {
    const url = trimUrl(m[0]);
    if (!safeUrl(url)) {
      // Not a usable link: style it like normal text, then go on after it (as richText.js does).
      inlineStyles(rest.slice(0, m.index + m[0].length), styles, out);
      rest = rest.slice(m.index + m[0].length);
      continue;
    }
    inlineStyles(rest.slice(0, m.index), styles, out);
    push(out, url, styles);
    rest = rest.slice(m.index + url.length);
  }
  inlineStyles(rest, styles, out);
}

function inlineStyles(text, styles, out) {
  if (!text) return;
  let best = null;
  for (const [type, re] of STYLES) {
    const m = re.exec(text);
    if (m && (!best || m.index < best.m.index)) best = { type, m };
  }
  if (!best) {
    push(out, text, styles);
    return;
  }
  const { type, m } = best;
  const start = m.index + m[1].length; // the character before the marker stays plain
  const marker = text[start];
  push(out, text.slice(0, start), styles);
  push(out, marker, styles, true);
  inlineStyles(m[2], [...styles, type], out);
  push(out, marker, styles, true);
  inlineStyles(text.slice(m.index + m[0].length), styles, out);
}

const count = (s, ch) => s.split(ch).length - 1;

function trimUrl(url) {
  let u = url;
  for (;;) {
    if (TRAILING.test(u)) u = u.slice(0, -1);
    else if (u.endsWith(')') && count(u, '(') < count(u, ')')) u = u.slice(0, -1);
    else if (u.endsWith(']') && count(u, '[') < count(u, ']')) u = u.slice(0, -1);
    else return u;
  }
}

function safeUrl(url) {
  try {
    const parsed = new URL(/^www\./i.test(url) ? `https://${url}` : url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
