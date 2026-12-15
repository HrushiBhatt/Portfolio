import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { animate, stagger } from 'animejs';
import { Icon } from '../components/Icon';
import type { PartSpec } from '../components/Parts';
import { SocialLogo } from '../components/SocialLogo';
import { Zone } from '../components/Zone';
import { profile, socials } from '../data/profile';
import { useOnLive } from '../hooks/useOnLive';
import { coinCount } from '../lib/coins';
import { linkTarget } from '../lib/links';

const PARTS: PartSpec[] = [
  { kind: 'led', x: '8%', y: '8%', size: 34, depth: 0.5, spin: 1 },
  { kind: 'controller', x: '40%', y: '76%', size: 96, depth: -0.3, spin: -0.5, tilt: 8 },
  { kind: 'chip', x: '56%', y: '6%', size: 88, depth: 0.4, spin: 0.5 },
];

/**
 * The end of the world: "Let's talk.", the email address and profiles, then the finish flag and
 * fireworks in the landscape beyond (lib/worldScene). Reaching it shows a level-complete card with
 * the coins collected on the way.
 */
export function Contact() {
  const panelRef = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState<number | null>(null);

  useOnLive(panelRef, (el) => {
    animate(el.querySelectorAll('.social'), {
      translateY: [40, 0],
      scale: [0.6, 1],
      opacity: [0, 1],
      delay: stagger(70, { start: 150 }),
      duration: 700,
      ease: 'outBack(1.8)',
    });
    setDone(coinCount());
    window.setTimeout(() => setDone(null), 5200);
  });

  return (
    <Zone
      id="contact"
      level={5}
      title="Let’s talk."
      lede={profile.contactNote}
      parts={PARTS}
      after={
        <footer className="zone-footer shell flex flex-wrap items-center justify-between gap-4 text-[14px] text-ink-soft">
          <p>
            © {new Date().getFullYear()} {profile.name}. Built with React, Tailwind CSS and anime.js.
          </p>
          <a href="#top" className="group inline-flex items-center gap-1.5 font-semibold text-ink transition-colors duration-200 hover:text-ch1">
            Back to the start
            <Icon name="arrowUp" size={14} className="transition-[translate] duration-200 ease-out group-hover:-translate-y-0.5 world:-rotate-90" />
          </a>
        </footer>
      }
    >
      <div ref={panelRef} data-fx="swing" data-coin="contact" className="panel contact-panel">
        <p className="font-mono text-[12px] tracking-[0.08em] text-ch1">PLAYER 2, PRESS START</p>
        <a
          href={`mailto:${profile.email}`}
          className="mt-3 block text-[clamp(22px,2.2vw,32px)] font-semibold tracking-[-0.02em] break-all"
        >
          <span className="link">{profile.email}</span>
        </a>
        <ul className="mt-6 flex flex-wrap gap-2">
          {socials
            .filter((social) => social.label !== 'Email')
            .map((social) => (
              <li key={social.label} className="social">
                <a
                  href={social.href}
                  {...linkTarget(social.href)}
                  className="group inline-flex h-11 items-center gap-2.5 rounded-full bg-ink/[0.07] pr-4 pl-3 text-[15px] font-medium ring-1 ring-ink/15 transition-[background-color,translate] duration-300 ease-out hover:-translate-y-1 hover:bg-ink/[0.12]"
                >
                  <SocialLogo name={social.logo} size={18} />
                  {social.label}
                  <span className="text-ink-faint">{social.handle}</span>
                </a>
              </li>
            ))}
        </ul>
      </div>

      {done !== null &&
        createPortal(
          <div role="status" className="achievement">
            <span className="font-mono text-[12px] tracking-[0.08em] text-ch1">ACHIEVEMENT UNLOCKED</span>
            <strong className="mt-1 block text-[18px]">Level complete</strong>
            <span className="mt-0.5 block text-[14px] text-ink-soft">
              {done} coins collected. Score {String(done * 100).padStart(6, '0')}
            </span>
          </div>,
          document.body,
        )}
    </Zone>
  );
}
