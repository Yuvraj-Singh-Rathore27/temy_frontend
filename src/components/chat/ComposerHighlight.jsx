import { Fragment, useLayoutEffect, useRef } from 'react';
import { markSegments } from '../../utils/composerMarks.js';

/** Textarea styles the preview copies, so every character sits exactly where the textarea draws it. */
const COPIED = [
  'boxSizing',
  'fontFamily',
  'fontSize',
  'fontWeight',
  'fontStyle',
  'fontStretch',
  'fontVariant',
  'fontFeatureSettings',
  'fontKerning',
  'lineHeight',
  'letterSpacing',
  'wordSpacing',
  'textIndent',
  'textTransform',
  'textAlign',
  'tabSize',
  'direction',
  'whiteSpace',
  'overflowWrap',
  'wordBreak',
  'paddingTop',
  'paddingBottom',
  'paddingLeft',
  'borderTopWidth',
  'borderRightWidth',
  'borderBottomWidth',
  'borderLeftWidth',
];

const CLASS = { b: 'cm-b', i: 'cm-i', s: 'cm-s', code: 'cm-code' };
const classOf = (seg) => (seg.mark ? 'cm-mark' : seg.styles.map((s) => CLASS[s]).join(' '));

/**
 * Live formatting preview drawn over the message textarea (which keeps doing all the work:
 * typing, caret, selection, paste, undo). It only paints: it takes no clicks and is hidden
 * from screen readers. The textarea's own text is made transparent while this is shown.
 *
 * Nothing here changes a character's width, so the caret stays in line: bold is a thin
 * outline, code a tint, marks a lighter colour, and italics are slanted with a transform.
 */
export function ComposerHighlight({ text, textareaRef }) {
  const layerRef = useRef(null);

  // Copy the textarea's box and text styles, follow its size and scroll.
  useLayoutEffect(() => {
    const area = textareaRef.current;
    const layer = layerRef.current;
    if (!area || !layer) return undefined;
    const sync = () => {
      const cs = getComputedStyle(area);
      for (const prop of COPIED) layer.style[prop] = cs[prop];
      // A scrollbar takes room from the text in the textarea: take the same room here.
      const borders = parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
      const scrollbar = Math.max(0, area.offsetWidth - area.clientWidth - borders);
      layer.style.paddingRight = `${parseFloat(cs.paddingRight) + scrollbar}px`;
      layer.scrollTop = area.scrollTop;
    };
    sync();
    const onScroll = () => {
      layer.scrollTop = area.scrollTop;
    };
    area.addEventListener('scroll', onScroll, { passive: true });
    const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(sync) : null;
    resize?.observe(area);
    return () => {
      area.removeEventListener('scroll', onScroll);
      resize?.disconnect();
    };
  }, [textareaRef]);

  // New text can change the height, the scrollbar and the scroll position.
  useLayoutEffect(() => {
    const area = textareaRef.current;
    const layer = layerRef.current;
    if (!area || !layer) return;
    const cs = getComputedStyle(area);
    const borders = parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
    const scrollbar = Math.max(0, area.offsetWidth - area.clientWidth - borders);
    layer.style.paddingRight = `${parseFloat(cs.paddingRight) + scrollbar}px`;
    layer.scrollTop = area.scrollTop;
  });

  return (
    <div ref={layerRef} aria-hidden className="composer-preview" data-testid="composer-preview">
      {renderWords(markSegments(text))}
      {/* A textarea shows an empty last line after a final line break; so must this. */}
      {text.endsWith('\n') && '​'}
    </div>
  );
}

/**
 * Pieces → elements. Spaces and line breaks are where lines may wrap, exactly as in the
 * textarea. A word that holds slanted (italic) letters is kept in one unbreakable span,
 * because a slanted piece is its own little box and would otherwise allow a wrap inside the word.
 */
function renderWords(segments) {
  const out = [];
  let word = []; // pieces of the current run of non-space characters
  let key = 0;
  const flushWord = () => {
    if (!word.length) return;
    const pieces = word.map((seg) => piece(seg, key++));
    out.push(
      word.some((seg) => !seg.mark && seg.styles.includes('i')) ? (
        <span key={key++} className="cm-word">
          {pieces}
        </span>
      ) : (
        <Fragment key={key++}>{pieces}</Fragment>
      ),
    );
    word = [];
  };
  for (const seg of segments) {
    for (const part of seg.text.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s/.test(part)) {
        flushWord();
        out.push(piece({ ...seg, text: part }, key++, true));
      } else {
        word.push({ ...seg, text: part });
      }
    }
  }
  flushWord();
  return out;
}

function piece(seg, key, space = false) {
  // Spaces are never slanted (a slanted box would stop the line from wrapping there).
  const cls = space ? classOf(seg).replace('cm-i', '').trim() : classOf(seg);
  return cls ? (
    <span key={key} className={cls}>
      {seg.text}
    </span>
  ) : (
    <Fragment key={key}>{seg.text}</Fragment>
  );
}
