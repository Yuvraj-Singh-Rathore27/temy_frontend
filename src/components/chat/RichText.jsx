import { createContext, useContext, useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { parseMessage } from '../../utils/richText.js';
import { cn } from '../../utils/misc.js';

/** Names that can be @mentioned in the open chat (group members and "all"), so full names are highlighted. */
export const MentionNames = createContext([]);

/**
 * What a click on an @mention does: (name, mentionIds) => void, where mentionIds are the ids the
 * message says it mentions. Not provided (search results, previews…): mentions stay plain text.
 */
export const MentionClick = createContext(null);
const MessageMentionIds = createContext(undefined);

/**
 * Message text with chat formatting: links, ```code blocks```, `inline code`,
 * *bold*, _italic_, ~strike~, @mentions, numbered/bulleted lists and quotes.
 * Built from plain strings only, never HTML.
 */
export function RichText({ text, mine, className, mentionIds }) {
  const names = useContext(MentionNames);
  const blocks = useMemo(() => parseMessage(text, names), [text, names]);
  return (
    <MessageMentionIds.Provider value={mentionIds}>
      <RichBlocks blocks={blocks} mine={mine} className={className} />
    </MessageMentionIds.Provider>
  );
}

function RichBlocks({ blocks, mine, className }) {
  return (
    <div className={className}>
      {blocks.map((block, i) => {
        if (block.t === 'code') return <CodeBlock key={i} lang={block.lang} code={block.v} />;
        if (block.t === 'list') {
          const List = block.ordered ? 'ol' : 'ul';
          return (
            <List
              key={i}
              start={block.ordered && block.start !== 1 ? block.start : undefined}
              className={cn('my-0.5 space-y-0.5 pl-5 whitespace-normal', block.ordered ? 'list-decimal' : 'list-disc', mine ? 'marker:text-white/80' : 'marker:text-ink-muted')}
            >
              {block.items.map((item, j) => (
                <li key={j} className="pl-0.5 whitespace-pre-wrap">
                  <Inline nodes={item} mine={mine} />
                </li>
              ))}
            </List>
          );
        }
        if (block.t === 'quote') {
          return (
            <span key={i} className={cn('my-0.5 block border-l-[3px] pl-2', mine ? 'border-white/60 text-white/90' : 'border-brand-400 text-ink-muted')}>
              {block.lines.map((line, j) => (
                <span key={j} className="block">
                  <Inline nodes={line} mine={mine} />
                </span>
              ))}
            </span>
          );
        }
        return (
          <span key={i} className="block">
            <Inline nodes={block.c} mine={mine} />
          </span>
        );
      })}
    </div>
  );
}

function Inline({ nodes, mine }) {
  return nodes.map((node, i) => {
    switch (node.t) {
      case 'link':
        return (
          <a
            key={i}
            href={node.href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className={cn('underline underline-offset-2 break-all', mine ? 'text-white decoration-white/60' : 'text-brand-700 decoration-brand-700/40')}
          >
            {node.v}
          </a>
        );
      case 'mention':
        return <Mention key={i} name={node.v} mine={mine} />;
      case 'code':
        return (
          <code key={i} className={cn('rounded px-1 py-px font-mono text-[0.85em]', mine ? 'bg-black/20' : 'bg-ink/10')}>
            {node.v}
          </code>
        );
      case 'b':
        return (
          <strong key={i} className="font-semibold">
            <Inline nodes={node.c} mine={mine} />
          </strong>
        );
      case 'i':
        return (
          <em key={i}>
            <Inline nodes={node.c} mine={mine} />
          </em>
        );
      case 's':
        return (
          <s key={i}>
            <Inline nodes={node.c} mine={mine} />
          </s>
        );
      default:
        return node.v;
    }
  });
}

/** "@Name": plain highlighted text, or a button that opens that person's profile when the chat allows it. */
function Mention({ name, mine }) {
  const onClick = useContext(MentionClick);
  const ids = useContext(MessageMentionIds);
  const look = cn('font-semibold', mine ? 'text-white underline decoration-white/50' : 'text-brand-700');
  if (!onClick) return <span className={look}>{name}</span>;
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation(); // not a click on the bubble
        onClick(name, ids);
      }}
      title={`See ${name.slice(1)}`}
      className={cn(look, 'cursor-pointer rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current')}
    >
      {name}
    </button>
  );
}

/** A dark code box with a Copy button; long lines scroll sideways so commands stay exact. */
function CodeBlock({ lang, code }) {
  const [state, setState] = useState('idle');
  const onCopy = async (event) => {
    event.stopPropagation();
    setState((await copyText(code)) ? 'copied' : 'failed');
    setTimeout(() => setState('idle'), 1500);
  };
  return (
    <div className="my-1 max-w-full overflow-hidden rounded-lg bg-slate-900 text-slate-100 ring-1 ring-black/10 dark:ring-white/10">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 py-1 pr-1 pl-3 text-2xs text-slate-400">
        <span className="font-mono">{lang || 'code'}</span>
        <button
          type="button"
          onClick={onCopy}
          aria-label="Copy code"
          className="flex items-center gap-1 rounded px-1.5 py-0.5 font-medium hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/50 focus-visible:outline-none"
        >
          {state === 'copied' ? <Check className="size-3.5 text-emerald-400" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
          {state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy failed' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto px-3 py-2 font-mono text-[13px] leading-relaxed whitespace-pre">
        <code>{code}</code>
      </pre>
    </div>
  );
}

/** Clipboard API where allowed (HTTPS / localhost), otherwise the older copy command (plain HTTP on a LAN). */
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  }
}
