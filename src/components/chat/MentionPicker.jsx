import { useEffect, useRef } from 'react';
import { Users } from 'lucide-react';
import { cn } from '../../utils/misc.js';
import { ALL } from '../../utils/mentions.js';
import { Avatar } from '../ui/Avatar.jsx';

/**
 * The list that opens above the message box after "@": "all" first when allowed,
 * then the matching members. Keyboard handling stays in the composer (focus never leaves the box);
 * `active` is the highlighted row and `onPick(option)` chooses one.
 * Options: { id: 'all' } or a member { id, name, avatarUrl }.
 */
export function MentionPicker({ options, active, onPick, onHover }) {
  const listRef = useRef(null);

  // Keep the highlighted row in view while moving with the arrow keys.
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  return (
    <div
      ref={listRef}
      id="mention-list"
      role="listbox"
      aria-label="Mention someone"
      // Phones: the whole row. Wider screens: a compact card.
      className="scrollbar-thin absolute right-0 bottom-full left-0 z-30 mb-2 max-h-72 overflow-y-auto rounded-card border border-line bg-surface py-1 shadow-pop sm:right-auto sm:w-[26rem]"
    >
      {options.map((option, index) => {
        const all = option.id === ALL;
        return (
          <button
            key={option.id}
            id={`mention-option-${index}`}
            type="button"
            role="option"
            aria-selected={index === active}
            data-index={index}
            // Keep focus (and the caret) in the message box.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onPick(option)}
            onMouseMove={() => onHover(index)}
            className={cn('flex w-full items-center gap-3 px-3 py-2 text-left transition-colors', index === active ? 'bg-surface-muted' : 'hover:bg-surface-muted')}
          >
            {all ? (
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-ink-muted" aria-hidden>
                <Users className="size-5" />
              </span>
            ) : (
              <Avatar user={option} size="md" />
            )}
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-ink">{all ? 'all' : option.name}</span>
              {all && <span className="block truncate text-xs text-ink-muted">Mention all members in this chat</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
