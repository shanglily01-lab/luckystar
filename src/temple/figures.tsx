import type { ReactNode } from 'react';

export function Statue({ id }: { id: string }) {
  return (
    <svg className="statue" viewBox="0 0 220 300" role="img" aria-label={id}>
      <ellipse cx="110" cy="274" rx="78" ry="14" fill="#cbb892" />
      <path d="M28 248h164l-14 18H42z" fill="#8a8172" />
      <path d="M46 230h128l-10 18H56z" fill="#ded4c2" />
      {bodies[id] ?? bodies.sakyamuni}
    </svg>
  );
}

function halo(fill: string) {
  return <path d="M110 28c46 8 62 48 62 86 0 28-14 52-28 64H76c-14-12-28-36-28-64 0-38 16-78 62-86z" fill={fill} opacity="0.45" />;
}

const bodies: Record<string, ReactNode> = {
  gate: (
    <>
      <path d="M18 118 L110 42 L202 118 V132 H18z" fill="#4d5966" />
      <path d="M30 132h160v92H30z" fill="#8d3a32" />
      <rect x="96" y="150" width="28" height="74" fill="#241c14" />
      <path d="M70 248h80" stroke="#e6d3a1" strokeWidth="4" />
    </>
  ),
  office: (
    <>
      <path d="M36 96h148v120H36z" fill="#f3ead8" />
      <path d="M36 96h148L110 62z" fill="#8d3a32" />
      <rect x="92" y="150" width="36" height="66" fill="#6e2420" />
    </>
  ),
  library: (
    <>
      <path d="M24 120 L110 58 L196 120 V134 H24z" fill="#3e4a56" />
      <path d="M40 134h140v100H40z" fill="#d9c7a2" />
      <rect x="58" y="154" width="18" height="64" fill="#8d3a32" />
      <rect x="86" y="154" width="18" height="64" fill="#8d3a32" />
      <rect x="114" y="154" width="18" height="64" fill="#8d3a32" />
      <rect x="142" y="154" width="18" height="64" fill="#8d3a32" />
    </>
  ),
  maitreya: (
    <>
      {halo('#e7c56a')}
      <circle cx="110" cy="74" r="30" fill="#f3c7a4" />
      <path d="M88 62c8 10 36 10 44 0" stroke="#1c1712" strokeWidth="3" fill="none" />
      <path d="M96 70c2 4 6 4 8 0M122 70c2 4 6 4 8 0" stroke="#241c14" strokeWidth="2" fill="none" />
      <path d="M96 92c8 10 20 10 28 0" stroke="#8d3a32" strokeWidth="2" fill="none" />
      <path d="M74 112c12 28 60 28 72 0 6 22-8 48-36 54-28-6-42-32-36-54z" fill="#f6d7b0" />
      <ellipse cx="110" cy="150" rx="16" ry="12" fill="#e7b898" />
      <path d="M68 158c-6 46 16 70 42 72 26-2 48-26 42-72-18 14-66 14-84 0z" fill="#c4552a" />
      <ellipse cx="58" cy="188" rx="18" ry="14" fill="#8d3a32" />
      <path d="M48 180c8 4 16 2 18-6" stroke="#e6d3a1" strokeWidth="2" fill="none" />
    </>
  ),
  weituo: (
    <>
      {halo('#d7c08a')}
      <circle cx="110" cy="74" r="22" fill="#f0c7a6" />
      <path d="M86 66h48l-6 16H92z" fill="#c6a15a" />
      <path d="M78 108h64l8 78H70z" fill="#b42318" />
      <path d="M96 108h28v78H96z" fill="#e6d3a1" />
      <rect x="148" y="120" width="8" height="70" fill="#c6a15a" />
      <path d="M140 112h24l-4 16h-16z" fill="#e6d3a1" />
    </>
  ),
  sakyamuni: (
    <>
      {halo('#f0d78a')}
      <path d="M78 214c8 16 56 22 64 0 4 10-20 22-32 22s-36-12-32-22z" fill="#f4e7bf" />
      <path d="M70 206c10 8 80 8 90 0-8 14-28 22-45 22s-37-8-45-22z" fill="#c6a15a" />
      <circle cx="110" cy="78" r="24" fill="#f0c9a4" />
      <path d="M92 58c6-14 30-14 36 0-8-6-28-6-36 0z" fill="#1c1712" />
      <circle cx="110" cy="52" r="7" fill="#f6e7b4" />
      <circle cx="110" cy="78" r="1.6" fill="#fff8ea" />
      <path d="M82 108c2 48 14 72 28 80 14-8 26-32 28-80-14 12-42 12-56 0z" fill="#e6c36a" />
      <path d="M96 118c6 8 22 8 28 0" stroke="#b8893d" strokeWidth="2" fill="none" />
      <path d="M98 132h24c0 16-6 26-12 30-6-4-12-14-12-30z" fill="#f6e7b4" />
      <path d="M132 118c14-18 26-8 22 10-2 8-8 10-12 6" fill="#f0c9a4" />
      <ellipse cx="148" cy="112" rx="7" ry="8" fill="#f6d7c4" />
      <path d="M86 168c12 10 36 12 48 0" stroke="#a67c2d" strokeWidth="2" fill="none" />
    </>
  ),
  guanyin: (
    <>
      {halo('#f7f1e4')}
      <path d="M86 52c8-18 40-18 48 0 6 8-2 16-10 14-6-8-22-8-28 0-8 2-16-6-10-14z" fill="#1c1712" />
      <circle cx="110" cy="78" r="22" fill="#f6d7c4" />
      <path d="M100 74h6M116 74h6" stroke="#241c14" strokeWidth="1.5" />
      <path d="M70 116c14 78 66 78 80 0-20 16-60 16-80 0z" fill="#f7f4ee" />
      <path d="M86 150c12 36 36 40 48 8" stroke="#c6a15a" strokeWidth="3" fill="none" />
      <path d="M150 132c18 8 8 40-6 58" stroke="#6f8f62" strokeWidth="3" fill="none" />
      <path d="M142 188c10 6 22 4 24-6 2 12-8 22-18 20-8-2-12-8-6-14z" fill="#d5e4ee" stroke="#c6a15a" />
      <path d="M78 196c16 18 48 18 64 0" stroke="#e6d3a1" strokeWidth="3" fill="none" />
    </>
  ),
  wenshu: (
    <>
      {halo('#d5e6ea')}
      <circle cx="110" cy="78" r="24" fill="#f3d0b4" />
      <path d="M92 58l8 14M110 52l2 18M128 58l-8 14" stroke="#1c1712" strokeWidth="3" />
      <path d="M76 116c14 64 54 64 68 0-16 16-52 16-68 0z" fill="#e6c98a" />
      <rect x="146" y="96" width="6" height="78" fill="#c6a15a" />
      <path d="M138 96h22l-4 14h-14z" fill="#e8eef2" />
      <ellipse cx="70" cy="214" rx="18" ry="10" fill="#7f9a9a" />
    </>
  ),
  wenchang: (
    <>
      <circle cx="110" cy="78" r="22" fill="#f0c7a6" />
      <path d="M86 62h48l-8 18H94z" fill="#1c1712" />
      <path d="M78 112h64l10 86H68z" fill="#8d3a32" />
      <path d="M98 112h24v86H98z" fill="#e6d3a1" />
      <rect x="100" y="132" width="20" height="28" fill="#f6f0e4" stroke="#241c14" />
    </>
  ),
  yaoshi: (
    <>
      {halo('#9ec0e0')}
      <circle cx="110" cy="76" r="24" fill="#7ea0c8" />
      <circle cx="110" cy="58" r="7" fill="#d5e4f2" />
      <path d="M80 110c8 62 52 70 60 78 8-8 52-16 60-78-18 16-102 16-120 0z" fill="#1f4f86" />
      <ellipse cx="92" cy="156" rx="12" ry="8" fill="#e6d3a1" />
      <path d="M132 128c14 6 16 16 8 22" stroke="#d5e4f2" strokeWidth="6" fill="none" />
    </>
  ),
  dizang: (
    <>
      {halo('#f0d2a4')}
      <path d="M90 58c14 10 26 10 40 0v12c-14 8-26 8-40 0z" fill="#241c14" />
      <circle cx="110" cy="76" r="22" fill="#f0c7a6" />
      <path d="M74 112c14 72 58 76 72 80 8-8 6-80-2-98-22 14-48 16-70 18z" fill="#c4552a" />
      <path d="M96 128c8 40 28 48 28 48" stroke="#8d3a32" strokeWidth="2" fill="none" />
      <rect x="48" y="124" width="5" height="90" fill="#c6a15a" />
      <circle cx="50" cy="116" r="8" fill="#f6f0e4" stroke="#c6a15a" />
      <circle cx="162" cy="156" r="9" fill="#f3d48a" stroke="#8d3a32" />
      <path d="M154 156h16M162 148v16" stroke="#8d3a32" strokeWidth="1.5" />
    </>
  ),
  zhaogongming: (
    <>
      <path d="M78 58h64l-10 18H88z" fill="#c6a15a" />
      <circle cx="110" cy="78" r="22" fill="#241c14" />
      <path d="M98 86c6 6 18 6 24 0" stroke="#e6d3a1" strokeWidth="2" fill="none" />
      <path d="M70 112h80l14 96H56z" fill="#8a7044" />
      <path d="M96 112h28v96H96z" fill="#f3d48a" />
      <path d="M78 140h64M78 168h64" stroke="#c6a15a" strokeWidth="3" />
      <path d="M156 118c20 6 24 34 6 42" stroke="#1c1712" strokeWidth="5" fill="none" />
      <circle cx="168" cy="164" r="5" fill="#1c1712" />
    </>
  ),
  bigan: (
    <>
      <circle cx="110" cy="76" r="22" fill="#f6d7c4" />
      <path d="M90 64h40v8H90z" fill="#1c1712" />
      <path d="M78 112h64l8 90H70z" fill="#243044" />
      <path d="M100 112h20v90h-20z" fill="#e6d3a1" />
      <path d="M96 86c8 10 20 10 28 0" stroke="#8d3a32" strokeWidth="2" fill="none" />
    </>
  ),
  pool: (
    <>
      <ellipse cx="110" cy="168" rx="78" ry="28" fill="#1f4f6e" />
      <ellipse cx="110" cy="160" rx="78" ry="28" fill="#2f6f92" />
      <path d="M70 120c20 16 60 16 80 0" stroke="#8d3a32" strokeWidth="3" fill="none" />
      <path d="M78 108c8 20 8 20 0 28M110 96c8 24 8 24 0 32M142 108c8 20 8 20 0 28" stroke="#8d3a32" strokeWidth="2" />
    </>
  ),
};
