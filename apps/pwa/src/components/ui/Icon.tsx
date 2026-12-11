import type { ReactNode } from 'react';

const shapes = {
  home: (
    <>
      <path d="m3 10 9-7 9 7v10H15v-6H9v6H3z" />
    </>
  ),
  route: (
    <>
      <circle cx="5" cy="18" r="2.3" />
      <circle cx="19" cy="6" r="2.3" />
      <path d="M7 18h7a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h7" />
    </>
  ),
  access: (
    <>
      <circle cx="12" cy="4.5" r="2" />
      <path d="m3.5 8 8.5 2 8.5-2M12 10v5m0 0-4 6m4-6 4 6" />
    </>
  ),
  visual: (
    <>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  auditory: (
    <>
      <path d="M6 10a6.5 6.5 0 1 1 11 4.6c-1.6 1.4-2.4 2-2.9 4A3.6 3.6 0 0 1 7 18" />
      <path d="M9 10a3.2 3.2 0 0 1 6.4 0c0 2.4-2.4 2.7-2.4 5" />
    </>
  ),
  cognitive: (
    <>
      <path d="M12 5c-1.6-3.4-6.7-2.4-6.7 1.4C2 7 1.7 11.6 4 13.4c-1.2 3 1.2 5.5 3.4 5.1 1 3.6 4.6 2.8 4.6.2V5Zm0 0c1.6-3.4 6.7-2.4 6.7 1.4C22 7 22.3 11.6 20 13.4c1.2 3-1.2 5.5-3.4 5.1-1 3.6-4.6 2.8-4.6.2" />
      <path d="M8 8c-.2 1.4.5 2.4 1.6 2.8m6.8 2.4c-1 .3-1.7 1.4-1.5 2.6" />
    </>
  ),
  technological: (
    <>
      <rect x="2.5" y="4.5" width="19" height="13.5" rx="2.4" />
      <path d="M8 21h8m-4-3v3m-2.5-13 5 3-5 3z" />
    </>
  ),
  arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
  chevron: <path d="m9 6 6 6-6 6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m16 8-2.5 5.5L8 16l2.5-5.5z" />
    </>
  ),
  check: <path d="m4 12 5 5L20 6" />,
  list: (
    <>
      <path d="M9 6h12M9 12h12M9 18h12m-18-12h1m-1 6h1m-1 6h1" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5m0-9v.2" />
    </>
  ),
  school: (
    <>
      <path d="m2 9 10-5 10 5-10 5-10-5Zm4 2v6q6 5 12 0v-6m4-2v7" />
    </>
  ),
} satisfies Record<string, ReactNode>;
export function Icon({ name }: { name: keyof typeof shapes }) {
  return (
    <svg
      className="icon"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {shapes[name]}
    </svg>
  );
}
