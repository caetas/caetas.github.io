export type NewsItem = {
  /** Year and month, e.g. '2026-08'. Newest first. */
  date: string;
  /** May contain inline <a> links (trusted, author-written HTML). */
  html: string;
};

export const news: NewsItem[] = [
  {
    date: '2026-08',
    html: '<a href="/reveal.html">REVEAL</a> accepted at the ECCV 2026 Workshops. Code and weights released.',
  },
  {
    date: '2025-11',
    html: '<a href="/symmflow.html">Symmetrical Flow Matching</a> accepted at AAAI 2026.',
  },
  {
    date: '2025-07',
    html: '<a href="/medshift.html">MedShift</a> accepted at the ICCV 2025 Workshops.',
  },
  {
    date: '2025-07',
    html: '<a href="/medsymmflow.html">MedSymmFlow</a> accepted at the MICCAI 2025 Workshops.',
  },
  {
    date: '2025-06',
    html: '<a href="/discopatch.html">DisCoPatch</a> accepted at ICCV 2025.',
  },
  {
    date: '2025-02',
    html: '<a href="/adverx.html">AdverX-Ray</a> named runner-up for the Robert F. Wagner All-Conference Best Student Paper Award at SPIE Medical Imaging 2025.',
  },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const formatNewsDate = (date: string) => {
  const [year, month] = date.split('-');
  return month ? `${MONTHS[Number(month) - 1]} ${year}` : year;
};
