import type { IconName } from '../components/Icon';
import iowaStateUltimate from '../assets/images/logos/iowa-state-ultimate.jpg';
import cycloneRacing from '../assets/images/logos/cyclone-racing.webp';

export interface LeadershipItem {
  title: string;
  org: string;
  period: string;
  icon: IconName;
  bullets: string[];
  /** The organisation's official logo, shown on a white tile. */
  logo: string;
}

export const leadership: LeadershipItem[] = [
  {
    title: 'Captain & Vice President',
    org: 'Iowa State Ultimate Frisbee Club',
    period: 'May 2024 - Present',
    icon: 'users',
    bullets: [
      'Direct operations and help grow the sport I love.',
      'I have played competitively for 11 years.',
    ],
    logo: iowaStateUltimate,
  },
  {
    title: 'Electrical Systems Engineer',
    org: 'Cyclone Racing Formula SAE at Iowa State',
    period: 'Aug 2023 - May 2024',
    icon: 'bolt',
    bullets: [
      'Led firmware testing for a student-designed race car.',
      'Designed PCBs and data acquisition for live telemetry.',
    ],
    logo: cycloneRacing,
  },
];
