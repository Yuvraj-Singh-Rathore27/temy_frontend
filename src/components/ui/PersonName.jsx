import { cn } from '../../utils/misc.js';

/** "EMP1024 · Sales", "EMP1024", "Sales" or '' (both are optional at sign-up). */
export const workLabel = (user) => [user?.employeeId, user?.department].filter(Boolean).join(' · ');

/** A person's name, followed by "(employee ID · department)" only when they gave one. */
export function PersonName({ user, name = user?.name, className }) {
  const work = workLabel(user);
  return (
    <span className={cn('flex min-w-0 items-baseline gap-1', className)}>
      <span className="truncate">{name}</span>
      {work && (
        <span className="max-w-[60%] shrink-0 truncate text-xs font-normal text-ink-muted" title={work}>
          ({work})
        </span>
      )}
    </span>
  );
}
