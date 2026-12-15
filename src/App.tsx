import { Nav } from './components/Nav';
import { World } from './components/World';
import { About } from './sections/About';
import { Contact } from './sections/Contact';
import { Experience } from './sections/Experience';
import { Hero } from './sections/Hero';
import { Leadership } from './sections/Leadership';
import { Projects } from './sections/Projects';

/**
 * One side-scrolling world (components/World): the title screen, then a zone per section, each with
 * its own sky, played left to right by scrolling. The nav is the HUD.
 */
export function App() {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Nav />
      <World>
        <Hero />
        <Experience />
        <Projects />
        <About />
        <Leadership />
        <Contact />
      </World>
    </>
  );
}
