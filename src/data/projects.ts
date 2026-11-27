export type ProjectLink = {
  label: string;
  href: string;
};

export type Project = {
  title: string;
  summary: string;
  image: string;
  imageAlt: string;
  links: ProjectLink[];
  tags: string[];
};

export const projects: Project[] = [
  {
    title: 'GenerativeZoo',
    summary:
      'Unified repository of generative models for computer vision, providing reproducible baselines and tooling for the research community.',
    image: '/images/logo_tasti_light.png',
    imageAlt: 'GenerativeZoo logomark',
    links: [
      { label: 'Project Page', href: '/generativezoo.html' },
      { label: 'GitHub', href: 'https://github.com/caetas/GenerativeZoo' },
    ],
    tags: ['Generative AI', 'Open Source', 'Computer Vision'],
  },
  {
    title: 'RARE Challenge',
    summary:
      'MICCAI challenge on detecting early-stage cancer in patients with Barrett’s Esophagus. Co-organized in 2025 (RARE25) and 2026 (RARE26), which drew over 30 participating teams.',
    image: '/images/rare.jpeg',
    imageAlt: 'RARE Logo',
    links: [
      { label: 'RARE26', href: 'https://rare26.grand-challenge.org/' },
      { label: 'RARE25', href: 'https://rare25.grand-challenge.org/' },
    ],
    tags: ['Medical Imaging', 'Cancer Detection', 'Challenge'],
  },
];
