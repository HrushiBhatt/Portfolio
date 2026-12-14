import { techIcon } from '../lib/techIcons';
import { BrandIcon } from './BrandIcon';

interface TagListProps {
  items: string[];
  /** Trailing label, e.g. "+3". */
  more?: string;
  className?: string;
}

/** The tools used, each with its official logo when there is one. */
export function TagList({ items, more, className = '' }: TagListProps) {
  return (
    <ul className={`flex flex-wrap gap-1.5 ${className}`}>
      {items.map((item) => {
        const icon = techIcon(item);
        return (
          <li
            key={item}
            className="inline-flex items-center gap-1.5 rounded-md bg-ink/[0.06] px-2 py-1 font-mono text-[12.5px] leading-none text-ink-soft"
          >
            {icon && <BrandIcon icon={icon} size={12} />}
            {item}
          </li>
        );
      })}
      {more && (
        <li className="inline-flex items-center rounded-md px-2 py-1 font-mono text-[12.5px] leading-none text-ink-faint ring-1 ring-rule-strong ring-inset">
          {more}
        </li>
      )}
    </ul>
  );
}
