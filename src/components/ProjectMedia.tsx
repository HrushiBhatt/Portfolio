import type { Project } from '../data/projects';
import { imgProps } from '../lib/picture';

interface ProjectMediaProps {
  project: Project;
  sizes: string;
  className?: string;
  /** Classes for the <img>, e.g. a hover zoom driven by a parent group. */
  imageClassName?: string;
}

/**
 * A project's cover in a consistent frame. Photos fill it; screenshots and diagrams
 * (`coverFit: 'contain'`) are shown whole, centred on a deep-space stage.
 */
export function ProjectMedia({ project, sizes, className = '', imageClassName = '' }: ProjectMediaProps) {
  const contained = project.coverFit === 'contain';

  return (
    <div className={`relative overflow-hidden ${contained ? 'bg-deep' : 'bg-dust'} ${className}`}>
      <img
        {...imgProps(project.cover, sizes)}
        alt=""
        loading="lazy"
        decoding="async"
        style={{ objectPosition: project.coverPosition }}
        className={`absolute ${contained ? 'inset-0 m-auto max-h-[82%] max-w-[86%] rounded-lg object-contain shadow-[0_20px_50px_-20px_rgb(0_0_0/0.6)]' : 'inset-0 h-full w-full object-cover'} ${imageClassName}`}
      />
    </div>
  );
}
