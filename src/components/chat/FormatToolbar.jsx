import { Bold, Code, Italic, List, ListOrdered, Quote, Strikethrough } from 'lucide-react';

const BUTTONS = [
  { action: 'bold', label: 'Bold', icon: Bold, keys: 'Ctrl+B' },
  { action: 'italic', label: 'Italic', icon: Italic, keys: 'Ctrl+I' },
  { action: 'strike', label: 'Strikethrough', icon: Strikethrough },
  { action: 'code', label: 'Code', icon: Code },
  { action: 'ordered', label: 'Numbered list', icon: ListOrdered },
  { action: 'bullet', label: 'Bulleted list', icon: List },
  { action: 'quote', label: 'Quote', icon: Quote },
];

/**
 * The small bar above the message box while text is selected: bold, italic, strike, code,
 * numbered list, bullets and quote. Buttons never take focus, so the selection stays put.
 */
export function FormatToolbar({ onFormat }) {
  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      className="absolute bottom-full left-0 z-30 mb-2 flex items-center gap-0.5 rounded-pill border border-line bg-surface p-1 shadow-pop"
    >
      {BUTTONS.map(({ action, label, icon: Icon, keys }) => (
        <button
          key={action}
          type="button"
          aria-label={label}
          title={keys ? `${label} (${keys})` : label}
          // Keep focus (and the selection) in the message box.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onFormat(action)}
          className="flex size-8 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:shadow-focus focus-visible:outline-none"
        >
          <Icon className="size-4" strokeWidth={2.25} aria-hidden />
        </button>
      ))}
    </div>
  );
}
