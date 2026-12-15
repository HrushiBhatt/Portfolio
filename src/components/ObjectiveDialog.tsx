import { useEffect, useRef, useState } from 'react';
import { profile } from '../data/profile';
import { Icon } from './Icon';

interface ObjectiveDialogProps {
  /** Which statement is open (an index into profile.objective), or null when closed. */
  index: number | null;
  onSelect: (index: number) => void;
  onClose: () => void;
}

const parts = profile.objective;

/**
 * The career objective, one statement at a time, opened from the buttons on the profile card.
 * A native <dialog>, like the project details: focus trapping, Esc to close and focus return come for free;
 * `.modal` (global.css) fades it in and out.
 */
export function ObjectiveDialog({ index, onSelect, onClose }: ObjectiveDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  // Keeps the last statement on screen while the dialog fades out
  const [shownIndex, setShownIndex] = useState(index);
  if (index !== null && index !== shownIndex) setShownIndex(index);
  const open = index !== null;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  const part = shownIndex === null ? null : parts[shownIndex];
  const next = shownIndex === null ? 0 : (shownIndex + 1) % parts.length;

  return (
    <dialog
      ref={ref}
      aria-labelledby="objective-dialog-title"
      onClose={onClose}
      // A click on the dialog element itself (not its content) is a click on the backdrop
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      className="modal m-auto max-h-[calc(100dvh-32px)] w-[min(680px,calc(100vw-24px))] max-w-none overflow-y-auto overscroll-contain pixel-dialog p-0 text-ink"
    >
      {part && shownIndex !== null && (
        <article>
          {/* Top bar: where you are, and a switch between the two statements */}
          <div className="flex items-center justify-between gap-4 bg-[#0c0a16] py-2.5 pr-2.5 pl-[clamp(16px,3.4vw,32px)] shadow-[inset_0_-3px_0_#2a2148]">
            <p className="font-mono text-[12px] text-ch1">Career objective</p>
            <div className="flex items-center gap-3">
              <div role="tablist" aria-label="Career objective" className="flex gap-1.5">
                {parts.map((p, i) => (
                  <button
                    key={p.label}
                    type="button"
                    role="tab"
                    aria-selected={i === shownIndex}
                    onClick={() => onSelect(i)}
                    className={`btn btn-sm ${i === shownIndex ? '' : 'btn-dark'}`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => ref.current?.close()}
                aria-label="Close career objective"
                className="btn btn-dark btn-icon shrink-0"
              >
                <Icon name="close" size={16} />
              </button>
            </div>
          </div>

          {/* Keyed on the statement, so switching replays the rise (global.css) */}
          <div key={shownIndex} className="rise px-[clamp(16px,3.4vw,32px)] pt-8 pb-9">
            <h2 id="objective-dialog-title" className="display text-[clamp(40px,6vw,60px)] leading-[0.92]">
              {part.label}
            </h2>
            <p className="mt-3 text-[18px] font-semibold text-ch2">{part.teaser}</p>
            <p className="mt-6 pt-6 text-[19px] leading-[1.6] text-ink-soft shadow-[inset_0_3px_0_#2a2148]">{part.text}</p>

            <div className="mt-8 flex justify-end">
              <button
                type="button"
                onClick={() => onSelect(next)}
                className="group btn btn-sm"
              >
                Read {parts[next].label.toLowerCase()}
                <span className="transition-transform duration-300 ease-out group-hover:translate-x-0.5">
                  <Icon name="arrowRight" size={14} />
                </span>
              </button>
            </div>
          </div>
        </article>
      )}
    </dialog>
  );
}
