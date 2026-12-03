// Chat text formatting:
//   ```code block```   `inline code`   *bold*   _italic_   ~strike~   links   @mentions
//   lines starting "1. " (numbered list), "- " (bullets) and "> " (quote)
// A message that starts with a curl command is shown as a code block even without ```.
//
// These functions only build a small tree of plain strings. The renderer (RichText.jsx)
// turns it into React elements, so user text is never interpreted as HTML.

import { longestNameAt } from './mentions.js';

const FENCE = /```([\s\S]*?)```/g;
const FENCE_LANG = /^([\w+#.-]{1,20})\n([\s\S]*)$/;
const CURL = /^\s*curl\s+(-|['"]?https?:\/\/)/i;
const INLINE_CODE = /`([^`\n]+)`/;
const LINK = /(https?:\/\/[^\s<>"]+|\bwww\.[\w-]+\.[^\s<>"]+)/i;
const MENTION = /^@[\p{L}\p{N}_]+/u;
const WORD_CHAR = /[\p{L}\p{N}_]/u;
// A style marker must sit at a word edge: "*bold*" works, "2*3*4" and "snake_case_name" stay as they are.
const EDGE = '[\\s\\p{P}\\p{S}]';
const STYLES = [
  ['b', '\\*'],
  ['i', '_'],
  ['s', '~'],
].map(([type, m]) => [type, new RegExp(`(^|${EDGE})${m}(?=\\S)([^\\n]*?\\S)${m}(?=$|${EDGE})`, 'u')]);
const TRAILING = /[.,;:!?'"*_~]$/;
const QUICK = /[`*_~@]|https?:\/\/|www\./i;

/**
 * Message body → blocks: { t: 'code', lang, v } or { t: 'text', c: inline nodes }.
 * `names`: people who can be @mentioned here, so "@Asha Rao" is highlighted whole.
 */
export function parseMessage(body, names = []) {
  if (!body) return [];
  if (!body.includes('```') && CURL.test(body)) return [{ t: 'code', lang: 'bash', v: body.trim() }];

  const blocks = [];
  let last = 0;
  for (const match of body.matchAll(FENCE)) {
    let inner = match[1];
    let lang = '';
    const withLang = FENCE_LANG.exec(inner);
    if (withLang) [, lang, inner] = withLang;
    inner = inner.replace(/^\n/, '').replace(/\n$/, '');
    if (!inner.trim()) continue; // "``````" stays as typed
    pushText(blocks, body.slice(last, match.index));
    blocks.push({ t: 'code', lang, v: inner });
    last = match.index + match[0].length;
  }
  pushText(blocks, body.slice(last));
  // Drop the line break that only separated text from a code block.
  for (let i = 0; i < blocks.length; i += 1) {
    const b = blocks[i];
    if (b.t !== 'text') continue;
    if (blocks[i - 1]?.t === 'code') b.raw = b.raw.replace(/^\n/, '');
    if (blocks[i + 1]?.t === 'code') b.raw = b.raw.replace(/\n$/, '');
  }
  return blocks.filter((b) => b.t === 'code' || b.raw).flatMap((b) => (b.t === 'code' ? [b] : lineBlocks(b.raw, names)));
}

const ORDERED = /^\s{0,3}(\d{1,3})\.\s+(.*)$/;
const BULLET = /^\s{0,3}[-*•]\s+(.*)$/;
const QUOTE = /^>\s?(.*)$/;
const ANY_LINE_MARK = /(^|\n)(\s{0,3}(\d{1,3}\.|[-*•])\s|>)/;

/**
 * Plain text → text, list and quote blocks: lines starting "1. " make a numbered list,
 * "- " / "* " / "• " a bulleted one, and "> " a quote. Everything else stays as typed.
 */
function lineBlocks(raw, names) {
  if (!ANY_LINE_MARK.test(raw)) return [{ t: 'text', c: parseInline(raw, names) }];
  const out = [];
  let plain = [];
  const flush = () => {
    if (plain.length) out.push({ t: 'text', c: parseInline(plain.join('\n'), names) });
    plain = [];
  };
  const addItem = (ordered, start, content) => {
    flush();
    const last = out.at(-1);
    if (last?.t === 'list' && last.ordered === ordered) last.items.push(parseInline(content, names));
    else out.push({ t: 'list', ordered, start, items: [parseInline(content, names)] });
  };
  for (const line of raw.split('\n')) {
    let m;
    if ((m = ORDERED.exec(line))) addItem(true, Number(m[1]), m[2]);
    else if ((m = BULLET.exec(line))) addItem(false, 1, m[1]);
    else if ((m = QUOTE.exec(line))) {
      flush();
      const last = out.at(-1);
      if (last?.t === 'quote') last.lines.push(parseInline(m[1], names));
      else out.push({ t: 'quote', lines: [parseInline(m[1], names)] });
    } else plain.push(line);
  }
  flush();
  return out;
}

function pushText(blocks, raw) {
  if (raw) blocks.push({ t: 'text', raw });
}

/** One run of text → inline nodes. */
export function parseInline(text, names = []) {
  if (!QUICK.test(text)) return [{ t: 'text', v: text }];
  return splitBy(text, INLINE_CODE, (m) => ({ t: 'code', v: m[1] }), (rest) => parseLinks(rest, names));
}

function parseLinks(text, names) {
  return splitBy(text, LINK, linkNode, (rest) => parseStyles(rest, names));
}

function parseStyles(text, names) {
  let best = null;
  for (const [type, re] of STYLES) {
    const m = re.exec(text);
    if (m && (!best || m.index < best.m.index)) best = { type, m };
  }
  if (!best) return parseMentions(text, names);
  const { type, m } = best;
  const start = m.index + m[1].length; // keep the character before the marker
  const end = m.index + m[0].length;
  return [...parseMentions(text.slice(0, start), names), { t: type, c: parseStyles(m[2], names) }, ...parseStyles(text.slice(end), names)];
}

/** "@" at a word start: a known full name ("@Asha Rao"), else the one word after it ("@Asha"). Emails stay text. */
function parseMentions(text, names = []) {
  if (!text) return [];
  if (!text.includes('@')) return [{ t: 'text', v: text }];
  const out = [];
  let plain = '';
  let i = 0;
  while (i < text.length) {
    if (text[i] === '@' && (i === 0 || !WORD_CHAR.test(text[i - 1]))) {
      const mention = longestNameAt(text, i, names) ?? MENTION.exec(text.slice(i))?.[0];
      if (mention) {
        if (plain) out.push({ t: 'text', v: plain });
        out.push({ t: 'mention', v: mention });
        plain = '';
        i += mention.length;
        continue;
      }
    }
    plain += text[i];
    i += 1;
  }
  if (plain) out.push({ t: 'text', v: plain });
  return out;
}

/** Split `text` on the first match of `re` again and again; `rest` parses the parts in between. */
function splitBy(text, re, toNode, rest) {
  const out = [];
  let remaining = text;
  for (;;) {
    const m = re.exec(remaining);
    if (!m) break;
    const node = toNode(m);
    if (!node) {
      // Not usable (e.g. an invalid link): keep it as text and move on.
      out.push(...rest(remaining.slice(0, m.index + m[0].length)));
      remaining = remaining.slice(m.index + m[0].length);
      continue;
    }
    const used = node.consumed ?? m[0].length;
    delete node.consumed;
    out.push(...rest(remaining.slice(0, m.index)), node);
    remaining = remaining.slice(m.index + used);
  }
  out.push(...rest(remaining));
  return out;
}

function linkNode(m) {
  let url = m[0];
  // Punctuation at the end of a sentence is not part of the link.
  for (;;) {
    if (TRAILING.test(url)) url = url.slice(0, -1);
    else if (url.endsWith(')') && count(url, '(') < count(url, ')')) url = url.slice(0, -1);
    else if (url.endsWith(']') && count(url, '[') < count(url, ']')) url = url.slice(0, -1);
    else break;
  }
  const href = safeHref(url);
  if (!href) return null;
  return { t: 'link', v: url, href, consumed: url.length };
}

const count = (s, ch) => s.split(ch).length - 1;

/** Only http and https links are allowed (no javascript:, data:, …). */
export function safeHref(url) {
  try {
    const parsed = new URL(/^www\./i.test(url) ? `https://${url}` : url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

/** Text without the formatting marks, for one-line previews and notifications. */
export function plainText(body) {
  if (!body || (!QUICK.test(body) && !ANY_LINE_MARK.test(body))) return body ?? '';
  const flat = (nodes) => nodes.map((n) => (n.c ? flat(n.c) : n.v)).join('');
  return parseMessage(body)
    .map((b) => {
      if (b.t === 'code') return b.v;
      if (b.t === 'list') return b.items.map((item, i) => `${b.ordered ? `${b.start + i}.` : '•'} ${flat(item)}`).join(' ');
      if (b.t === 'quote') return b.lines.map(flat).join(' ');
      return flat(b.c);
    })
    .join(' ');
}
