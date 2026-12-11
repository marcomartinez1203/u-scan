import { TukiMascot } from '../../components/common/TukiMascot';
export function TrailLandscape() {
  return (
    <div
      className="landscape"
      role="img"
      aria-label="Tuki te saluda junto al sendero de estaciones"
    >
      <svg viewBox="0 0 540 320" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <defs>
          <linearGradient id="sky" x2=".8" y2="1">
            <stop stopColor="#e9f4d9" />
            <stop offset="1" stopColor="#f6f5d5" />
          </linearGradient>
          <g id="pine">
            <path d="M0 0-11 21h5l-11 15h34L6 21h5Z" fill="#509275" />
            <path d="M0 14v30" stroke="#38735b" strokeWidth="3" strokeLinecap="round" />
          </g>
          <g id="grass" fill="none" stroke="#6d9a67" strokeWidth="2.4" strokeLinecap="round">
            <path d="m0 0-3-4m5 4 2-7m1 7 4-3" />
          </g>
        </defs>
        <path fill="url(#sky)" d="M0 0h540v320H0z" />
        <circle cx="398" cy="79" r="37" fill="#f9d780" />
        <circle cx="398" cy="79" r="47" fill="none" stroke="#efd493" strokeDasharray="2 8" />
        <g fill="#fffdf0">
          <path d="M94 69q1-10 11-10 6-16 20-5 12-2 14 9 10 0 12 7H94Z" />
          <path d="M433 46q3-8 11-7 6-12 17-5 9-2 12 7 10-1 12 6Z" />
        </g>
        <path
          d="M0 187Q75 125 141 148T264 139Q318 98 364 120t85 18q52-25 91-45v227H0Z"
          fill="#bfd69e"
        />
        <path d="M0 194q75-48 138-21t142 9q84-50 145-35t115-9v182H0Z" fill="#a6c990" />
        <path d="M0 218q80-24 159-19t134 11q72 4 143-31t104-27v168H0Z" fill="#81b68b" />
        <path d="M0 235q76 11 138-10t118-5q123 37 284-26v126H0Z" fill="#bbd99d" />
        <path d="M0 294q66-34 141-26t131-5q116-18 268 20v37H0Z" fill="#96c392" />
        <path
          d="M173 326q10-39 62-62 34-18 66-28 34-14 9-21-19-6-4-12 18-7 56-13-35 10-44 15-6 4 9 8 41 15-5 34-98 37-93 79Z"
          fill="#f4e7b9"
        />
        <path
          d="M201 318q14-37 93-65t20-46"
          fill="none"
          stroke="#b59b68"
          strokeWidth="2"
          strokeDasharray="5 7"
          strokeLinecap="round"
        />
        <g>
          <use href="#pine" transform="translate(47 149) scale(.63)" />
          <use href="#pine" transform="translate(67 139) scale(.9)" />
          <use href="#pine" transform="translate(486 111) scale(.95)" />
          <use href="#pine" transform="translate(504 124) scale(.7)" />
          <use href="#pine" transform="translate(121 197) scale(.5)" />
        </g>
        <path d="M371 190v-32" fill="none" stroke="#316d50" strokeWidth="3" />
        <path d="M372 157q10-6 20 0l-3 9q-8-4-17 0Z" fill="#448564" />
        <g>
          <use href="#grass" x="90" y="248" />
          <use href="#grass" x="430" y="238" />
          <use href="#grass" x="339" y="291" />
          <use href="#grass" x="165" y="224" />
          <use href="#grass" x="484" y="302" />
        </g>
      </svg>
      <div className="landscape-tuki">
        <TukiMascot decorative />
      </div>
      <span className="tuki-label">
        Tuki <span>· Tu guía</span>
      </span>
    </div>
  );
}
