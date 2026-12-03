import { cn } from '../../utils/misc.js';

/** "EMP1024 · Sales", "EMP1024", "Sales" or '' (both are optional at sign-up). */
export const workLabel = (user) => [user?.employeeId, user?.department].filter(Boolean).join(' · ');

/**
 * A person's name, followed by "(employee ID · department)" only when they gave one.
 * The whole name is always shown: when the row is too narrow, "(…)" moves to the next line
 * instead of cutting the name short.
 */
export function PersonName({ user, name = user?.name, className }) {
  const work = workLabel(user);
  return (
    <span className={cn('flex min-w-0 flex-1 flex-wrap items-baseline gap-x-1', className)}>
      <span className="min-w-0 break-words">{name}</span>
      {work && (
        <span className="min-w-0 text-xs font-normal break-words text-ink-muted" title={work}>
          ({work})
        </span>
      )}
    </span>
  );
}
