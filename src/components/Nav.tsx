import { useEffect, useState } from 'react';
import { profile } from '../data/profile';
import { SECTIONS } from '../lib/sections';

/**
 * The bar across the top: clear over the hero, a blurred dark glass once the page moves. On small screens
 * the links fold into a menu.
 */
export function Nav({ active }: { active: string | null }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 text-ink transition-[background-color,box-shadow] duration-300 ease-out ${
        scrolled || open ? 'bg-space/70 shadow-[0_1px_0_rgb(238_241_247/0.08)] backdrop-blur-md' : ''
      }`}
    >
      <nav aria-label="Main" className="shell flex h-16 items-center justify-between gap-6">
        <a href="#top" className="text-[17px] font-bold tracking-[-0.01em]" onClick={() => setOpen(false)}>
          {profile.name}
        </a>

        <ul className="hidden items-center gap-1 md:flex">
          {SECTIONS.map((section) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                aria-current={active === section.id ? 'true' : undefined}
                className="relative rounded-full px-3.5 py-2 text-[15px] font-medium opacity-75 transition-opacity duration-200 hover:opacity-100 aria-[current=true]:opacity-100"
              >
                {section.label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-3.5 bottom-1 h-[2px] origin-left rounded-full bg-ch1 transition-[scale] duration-300 ease-out ${
                    active === section.id ? 'scale-x-100' : 'scale-x-0'
                  }`}
                />
              </a>
            </li>
          ))}
        </ul>

        <button
          type="button"
          className="inline-flex h-10 items-center gap-2 rounded-full px-3 text-[15px] font-semibold ring-1 ring-current/20 md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? 'Close' : 'Menu'}
        </button>
      </nav>

      {open && (
        <ul id="mobile-menu" className="shell grid gap-1 pb-5 md:hidden">
          {SECTIONS.map((section) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                onClick={() => setOpen(false)}
                className="display block py-1.5 text-[34px] leading-tight"
              >
                {section.label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </header>
  );
}
