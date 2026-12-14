import type { IconName } from '../components/Icon';

export interface ExperienceItem {
  title: string;
  company: string;
  location: string;
  period: string;
  icon: IconName;
  /** The work: up to three short, generic bullets. No figures, product names or tools (`stack` lists those). */
  what: string[];
  /** What it achieved: one short bullet, in plain terms and without figures. */
  impact: string;
  /** What was used to do it. */
  stack: string[];
}

// Newest first. Roles whose period includes "Present" also appear under "Now" in the sidebar.
export const experience: ExperienceItem[] = [
  {
    title: 'Co-Founder',
    company: 'Cicada Sensing Inc.',
    location: 'Ames, IA',
    period: 'Dec 2026 – Present',
    icon: 'cpu',
    what: [
      'Co-founded an early-stage startup in agricultural wildfire detection',
      'Designed low-power wireless sensor hardware',
      'Developed real-time embedded firmware for the sensor network',
    ],
    impact: 'Protecting 1M+ acres farmland and $20M+ equipment.',
    stack: ['C++', 'Zephyr RTOS', 'STM32', 'LoRa', 'I2C', 'UART', 'Wireless Sensor Network'],
  },
  {
    title: 'Technical Product Manager Intern',
    company: 'Motorola Mobility LLC',
    location: 'Chicago, IL',
    period: 'May 2026 – Present',
    icon: 'layers',
    what: [
      'Built a full-stack internal application for testing devices without hardware',
      'Optimized the backend data layer for faster performance',
      'Built data models, automated pipelines, and analytics dashboards',
    ],
    impact: 'Accelerated internal visibility into monetization data.',
    stack: ['Python', 'Flask', 'React', 'TypeScript', 'PostgreSQL', 'Docker', 'GCP', 'Codex'],
  },
  {
    title: 'Technical Product Operations Intern',
    company: 'Motorola Mobility LLC',
    location: 'Chicago, IL',
    period: 'Jun 2025 – Jul 2025',
    icon: 'sliders',
    what: [
      'Improved the reliability of cross-platform data migration',
      'Automated failure tracing and regression testing with AI agents',
      'Analyzed AI feature performance through data dashboards',
    ],
    impact: 'Automated migration checks, cutting most manual regression testing.',
    stack: ['Codex', 'Copilot', 'Figma', 'Android SDK', 'ADB', 'Fastboot', 'GCP'],
  },
  {
    title: 'IT Student Technician',
    company: 'Iowa State IT Solution Center',
    location: 'Ames, IA',
    period: 'Jan 2025 – May 2026',
    icon: 'headset',
    what: [
      'Troubleshot system, network, and endpoint issues',
      'Supported students, faculty, and staff across campus',
    ],
    impact: 'Kept campus technology running reliably.',
    stack: ['Microsoft Entra', 'Cisco DNA', 'ServiceNow'],
  },
];
