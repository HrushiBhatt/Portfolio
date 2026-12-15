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
          <li key={item} className="chip">
            {icon && <BrandIcon icon={icon} size={12} />}
            {item}
          </li>
        );
      })}
      {more && (
        <li className="chip text-ink-faint">
          {more}
        </li>
      )}
    </ul>
  );
}
