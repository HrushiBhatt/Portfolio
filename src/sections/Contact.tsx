import { Icon } from '../components/Icon';
import { SocialLogo } from '../components/SocialLogo';
import { Scope } from '../components/Scope';
import { sendScopePulse } from '../lib/scopeRenderer';
import { profile, socials } from '../data/profile';
import { linkTarget } from '../lib/links';

/** The close: a quieter scope, whose line sends a pulse when an email or profile link is pointed at. Ends with the footer. */
export function Contact() {
  return (
    <section
      id="contact"
      aria-labelledby="contact-title"
      className="relative isolate flex min-h-[max(760px,100svh)] flex-col overflow-hidden text-ink"
    >
      <div aria-hidden="true" className="scope-glow absolute inset-0 -z-10" />
      <Scope variant="quiet" className="absolute inset-0 -z-10" />

      <div className="shell pt-[clamp(112px,15vh,170px)]">
        <h2 id="contact-title" data-reveal className="display text-[clamp(72px,12vw,184px)] leading-[0.84] tracking-[-0.012em]">
          Let&rsquo;s talk.
        </h2>
        <p data-reveal className="mt-6 max-w-[38ch] text-[clamp(18px,1.6vw,22px)] leading-[1.45] text-ink-soft">
          {profile.contactNote}
        </p>

        <a
          data-reveal
          href={`mailto:${profile.email}`}
          onPointerEnter={sendScopePulse}
          className="mt-8 inline-flex items-center gap-3 text-[clamp(22px,2.8vw,38px)] font-semibold tracking-[-0.02em]"
        >
          <span className="link">{profile.email}</span>
        </a>

        <ul data-reveal className="mt-10 flex max-w-[720px] flex-wrap gap-2">
          {socials
            .filter((social) => social.label !== 'Email')
            .map((social) => (
              <li key={social.label}>
                <a
                  href={social.href}
                  onPointerEnter={sendScopePulse}
                  {...linkTarget(social.href)}
                  className="group inline-flex h-11 items-center gap-2.5 rounded-full bg-panel/80 pr-4 pl-3 text-[15px] font-medium ring-1 ring-ink/15 transition-[background-color,translate] duration-300 ease-out hover:-translate-y-0.5 hover:bg-panel"
                >
                  <SocialLogo name={social.logo} size={18} />
                  {social.label}
                  <span className="text-ink-faint">{social.handle}</span>
                </a>
              </li>
            ))}
        </ul>
      </div>

      <footer className="shell mt-auto flex flex-wrap items-center justify-between gap-4 pt-24 pb-7 text-[14px] text-ink-soft">
        <p>
          © {new Date().getFullYear()} {profile.name}. Built with React, Tailwind CSS and anime.js.
        </p>
        <a href="#top" className="group inline-flex items-center gap-1.5 font-semibold text-ink transition-colors duration-200 hover:text-ch1">
          Back to top
          <Icon name="arrowUp" size={14} className="transition-[translate] duration-200 ease-out group-hover:-translate-y-0.5" />
        </a>
      </footer>
    </section>
  );
}
