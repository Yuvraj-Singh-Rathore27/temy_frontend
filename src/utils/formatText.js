// The formatting bar in the message box: turns the selected text into *bold*, _italic_,
// ~strike~, `code`, a numbered or bulleted list, or a quote, and back again.
// Each action returns the edit to make: replace text[from..to] with `insert`, then select
// [selStart..selEnd]. The composer applies it as typing, so undo still works.

const MARKS = { bold: '*', italic: '_', strike: '~' };

/** Line-start markers that the chat shows as a list or a quote. */
export const LIST_LINE = {
  ordered: /^(\s{0,3})(\d{1,3})\.\s+/,
  bullet: /^(\s{0,3})[-*•]\s+/,
  quote: /^>\s?/,
};
const ANY_PREFIX = /^(\s{0,3}(\d{1,3})\.\s+|\s{0,3}[-*•]\s+|>\s?)/;

/** Bold / italic / strike: wrap each selected line (a style can't span lines), or unwrap if already styled. */
function wrapStyle(text, start, end, mark) {
  // Spaces at the edges stay outside the marks ("*word* ", not "*word *").
  while (start < end && /\s/.test(text[start])) start += 1;
  while (end > start && /\s/.test(text[end - 1])) end -= 1;
  if (start === end) return null;
  const selected = text.slice(start, end);
  // Already styled: marks just outside the selection, or included in it.
  if (text[start - 1] === mark && text[end] === mark) {
    return { from: start - 1, to: end + 1, insert: selected, selStart: start - 1, selEnd: end - 1 };
  }
  if (selected.length > 2 && selected.startsWith(mark) && selected.endsWith(mark)) {
    const inner = selected.slice(1, -1);
    return { from: start, to: end, insert: inner, selStart: start, selEnd: start + inner.length };
  }
  const insert = selected
    .split('\n')
    .map((line) => {
      const body = line.trim();
      if (!body) return line;
      const lead = line.match(/^\s*/)[0];
      const trail = line.match(/\s*$/)[0];
      return `${lead}${mark}${body}${mark}${trail}`;
    })
    .join('\n');
  return { from: start, to: end, insert, selStart: start, selEnd: start + insert.length };
}

/** Code: `inline` on one line, a ``` block for several lines; or remove it again. */
function wrapCode(text, start, end) {
  if (start === end) return null;
  const selected = text.slice(start, end);
  if (selected.startsWith('```') && selected.endsWith('```') && selected.length >= 6) {
    const inner = selected.slice(3, -3).replace(/^\n/, '').replace(/\n$/, '');
    return { from: start, to: end, insert: inner, selStart: start, selEnd: start + inner.length };
  }
  if (text.slice(start - 4, start) === '```\n' && text.slice(end, end + 4) === '\n```') {
    return { from: start - 4, to: end + 4, insert: selected, selStart: start - 4, selEnd: start - 4 + selected.length };
  }
  if (!selected.includes('\n')) return wrapStyle(text, start, end, '`');
  const insert = `\`\`\`\n${selected.replace(/^\n+|\n+$/g, '')}\n\`\`\``;
  return { from: start, to: end, insert, selStart: start, selEnd: start + insert.length };
}

/** Whole lines touched by the selection: [lineStart, lineEnd). */
function lineRange(text, start, end) {
  const lineStart = text.lastIndexOf('\n', start - 1) + 1;
  // A selection ending right after a line break doesn't take in the next line.
  const last = end > start && text[end - 1] === '\n' ? end - 1 : end;
  const nl = text.indexOf('\n', last);
  return [lineStart, nl === -1 ? text.length : nl];
}

/** Numbered list, bullet list or quote on every selected line; the same button again removes it. */
function prefixLines(text, start, end, kind) {
  const [from, to] = lineRange(text, start, end);
  const lines = text.slice(from, to).split('\n');
  const filled = lines.filter((l) => l.trim());
  if (filled.length === 0) {
    // Nothing selected on an empty line: start the list here.
    const insert = kind === 'ordered' ? '1. ' : kind === 'bullet' ? '- ' : '> ';
    return { from, to, insert, selStart: from + insert.length, selEnd: from + insert.length };
  }
  const already = filled.every((l) => LIST_LINE[kind].test(l));
  let n = 0;
  const insert = lines
    .map((line) => {
      if (!line.trim()) return line;
      const body = line.replace(ANY_PREFIX, '');
      if (already) return body;
      n += 1;
      return `${kind === 'ordered' ? `${n}. ` : kind === 'bullet' ? '- ' : '> '}${body}`;
    })
    .join('\n');
  return { from, to, insert, selStart: from, selEnd: from + insert.length };
}

/** The edit for a toolbar button, or null when there is nothing to do. */
export function formatEdit(text, start, end, action) {
  if (MARKS[action]) return wrapStyle(text, start, end, MARKS[action]);
  if (action === 'code') return wrapCode(text, start, end);
  if (action === 'ordered' || action === 'bullet' || action === 'quote') return prefixLines(text, start, end, action);
  return null;
}

/**
 * Shift+Enter inside a list or quote: carry it on to the next line ("2. ", "- ", "> ").
 * On an item left empty, end the list instead. Returns an edit, or null to type a plain new line.
 */
export function continueList(text, caret) {
  const lineStart = text.lastIndexOf('\n', caret - 1) + 1;
  const line = text.slice(lineStart, caret);
  const ordered = LIST_LINE.ordered.exec(line);
  const bullet = !ordered && LIST_LINE.bullet.exec(line);
  const quote = !ordered && !bullet && LIST_LINE.quote.exec(line);
  const match = ordered || bullet || quote;
  if (!match) return null;
  if (!line.slice(match[0].length).trim()) {
    // "3. " with nothing after it: the list is over, clear the marker.
    return { from: lineStart, to: caret, insert: '', selStart: lineStart, selEnd: lineStart };
  }
  const next = ordered ? `${ordered[1]}${Number(ordered[2]) + 1}. ` : bullet ? `${bullet[1]}- ` : '> ';
  const insert = `\n${next}`;
  return { from: caret, to: caret, insert, selStart: caret + insert.length, selEnd: caret + insert.length };
}
