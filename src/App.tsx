import { Nav } from './components/Nav';
import { Transit } from './components/Transit';
import { useActiveSection } from './hooks/useActiveSection';
import { useReveal } from './hooks/useReveal';
import { SECTIONS } from './lib/sections';
import { About } from './sections/About';
import { Contact } from './sections/Contact';
import { Experience } from './sections/Experience';
import { Hero } from './sections/Hero';
import { Leadership } from './sections/Leadership';
import { Projects } from './sections/Projects';

const SECTION_IDS = SECTIONS.map((section) => section.id);

/**
 * An oscilloscope screen in the hero, the work, and a quieter scope to close. Between sections, a
 * pixel-art level (Transit) plays as you scroll into the next one.
 */
export function App() {
  useReveal();
  const active = useActiveSection(SECTION_IDS);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Nav active={active} />
      <main id="main">
        <Hero />
        <Transit level={1} label="EXPERIENCE" />
        <Experience />
        <Transit level={2} label="PROJECTS" />
        <Projects />
        <Transit level={3} label="ABOUT" />
        <About />
        <Transit level={4} label="LEADERSHIP" />
        <Leadership />
        <Transit level={5} label="CONTACT" />
        <Contact />
      </main>
    </>
  );
}
