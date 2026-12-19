// איורי פרקים — קו נקי, כחול-לילה + טורקיז, רקע "בועה" רך. אחידים בסגנון, חדים בהדפסה.
const S = { fill: "none", stroke: "var(--ill-ink, #0b1f33)", strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const A = "var(--ill-accent, #0b7f78)";
const A2 = "var(--ill-accent-2, #9be7d8)";

function Frame({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <svg viewBox="0 0 160 120" className="ill" role="img" aria-label={label}>
      <path d="M22 70c-6-30 18-56 52-58 30-2 62 10 70 40 8 32-16 56-52 58-36 2-64-12-70-40z" fill="var(--ill-blob, rgba(11,127,120,.09))" />
      <g {...S}>{children}</g>
    </svg>
  );
}

export const ILL: Record<string, (p: { label?: string }) => React.ReactElement> = {
  overview: ({ label = "תמונת מצב" }) => (
    <Frame label={label}>
      <rect x="34" y="26" width="92" height="66" rx="8" fill="#fff" />
      <path d="M46 78 L62 60 L76 68 L94 44 L112 52" stroke={A} strokeWidth="3" />
      <circle cx="94" cy="44" r="4" fill={A} stroke="none" />
      <path d="M46 40h22M46 48h14" />
      <circle cx="116" cy="88" r="16" fill={A2} />
      <path d="M108 88l6 6 10-12" />
    </Frame>
  ),
  price: ({ label = "מחיר ושוק" }) => (
    <Frame label={label}>
      <rect x="30" y="72" width="14" height="22" rx="2" fill={A2} /><rect x="52" y="58" width="14" height="36" rx="2" fill={A2} /><rect x="74" y="44" width="14" height="50" rx="2" fill={A} stroke="none" /><rect x="74" y="44" width="14" height="50" rx="2" />
      <path d="M26 96h76" />
      <ellipse cx="118" cy="82" rx="18" ry="6" fill="#fff" /><path d="M100 82v8c0 3 8 6 18 6s18-3 18-6v-8" fill="#fff" />
      <ellipse cx="118" cy="70" rx="18" ry="6" fill={A2} /><path d="M100 70v8c0 3 8 6 18 6s18-3 18-6v-8" />
      <text x="118" y="74" textAnchor="middle" fontSize="10" fontWeight="800" fill="var(--ill-ink, #0b1f33)" stroke="none">₪</text>
      <path d="M96 30l10 6 10-14" stroke={A} strokeWidth="3" />
    </Frame>
  ),
  planning: ({ label = "תכנון ובנייה" }) => (
    <Frame label={label}>
      <path d="M40 96V30h4v66M44 34h68M108 34v14" />
      <path d="M44 34l20-12 0 12M64 22l48 12" />
      <rect x="102" y="48" width="12" height="9" fill={A} stroke="none" />
      <rect x="70" y="62" width="26" height="34" fill="#fff" /><rect x="98" y="72" width="30" height="24" fill={A2} />
      <path d="M76 70h4M86 70h4M76 80h4M86 80h4M104 80h4M114 80h4" />
      <path d="M26 96h112" />
    </Frame>
  ),
  neighborhood: ({ label = "חיים בשכונה" }) => (
    <Frame label={label}>
      <path d="M30 84l30-10 34 10 36-10v20l-36 10-34-10-30 10z" fill="#fff" />
      <path d="M60 74v20M94 84v20" />
      <path d="M86 32c-11 0-18 8-18 17 0 13 18 27 18 27s18-14 18-27c0-9-7-17-18-17z" fill={A} stroke="none" />
      <circle cx="86" cy="49" r="6" fill="#fff" stroke="none" />
      <circle cx="44" cy="54" r="9" fill={A2} /><path d="M44 63v10" />
      <circle cx="124" cy="52" r="7" fill={A2} /><path d="M124 59v9" />
    </Frame>
  ),
  environment: ({ label = "סביבה ובריאות" }) => (
    <Frame label={label}>
      <path d="M58 96c-2-34 18-58 54-62-2 34-20 56-54 62z" fill={A2} />
      <path d="M58 96c10-18 24-32 40-44" />
      <path d="M118 96V54M110 96l8-42 8 42M112 74h12" />
      <path d="M106 46a14 14 0 0 1 24 0M100 40a22 22 0 0 1 36 0" stroke={A} />
      <path d="M26 96h112" />
    </Frame>
  ),
  security: ({ label = "ביטחון ומיגון" }) => (
    <Frame label={label}>
      <path d="M80 22l34 12v24c0 22-16 36-34 42-18-6-34-20-34-42V34z" fill="#fff" />
      <path d="M80 32l24 9v17c0 15-11 25-24 30z" fill={A} stroke="none" />
      <path d="M68 60l9 9 17-19" stroke="var(--ill-ink, #0b1f33)" />
      <circle cx="124" cy="86" r="12" fill={A2} /><path d="M124 80v7l4 3" />
    </Frame>
  ),
  legal: ({ label = "משפט ורישום" }) => (
    <Frame label={label}>
      <rect x="40" y="24" width="56" height="72" rx="6" fill="#fff" />
      <path d="M52 40h32M52 50h32M52 60h22" />
      <circle cx="80" cy="80" r="9" fill={A} stroke="none" /><path d="M75 88l-3 10 8-4 8 4-3-10" />
      <path d="M118 34v54M104 88h28M100 46h36" />
      <path d="M100 46l-8 18h16zM136 46l-8 18h16z" fill={A2} />
    </Frame>
  ),
  investment: ({ label = "השקעה ועתיד" }) => (
    <Frame label={label}>
      <path d="M30 92h100" />
      <path d="M36 84l24-20 18 10 36-36" stroke={A} strokeWidth="3.4" />
      <path d="M100 38h14v14" stroke={A} strokeWidth="3.4" />
      <rect x="40" y="70" width="16" height="22" fill={A2} /><rect x="64" y="62" width="16" height="30" fill="#fff" /><rect x="88" y="52" width="16" height="40" fill={A2} />
    </Frame>
  ),
  house: ({ label = "הבית עצמו" }) => (
    <Frame label={label}>
      <path d="M34 60l36-30 36 30v36H34z" fill="#fff" />
      <rect x="62" y="70" width="16" height="26" fill={A2} />
      <rect x="44" y="64" width="12" height="12" /><rect x="84" y="64" width="12" height="12" />
      <circle cx="114" cy="74" r="16" fill="rgba(255,255,255,.7)" stroke={A} strokeWidth="3" /><path d="M126 86l12 12" stroke={A} strokeWidth="4" />
    </Frame>
  ),
  costs: ({ label = "עלות ומשכנתא" }) => (
    <Frame label={label}>
      <rect x="40" y="24" width="50" height="72" rx="8" fill="#fff" />
      <rect x="48" y="32" width="34" height="14" rx="3" fill={A2} />
      {[0, 1, 2].map((r) => [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={48 + c * 12} y={54 + r * 12} width="8" height="8" rx="2" fill={r === 2 && c === 2 ? A : "none"} />))}
      <path d="M102 60h34v32h-34z" fill={A2} /><path d="M102 60l17-14 17 14" /><path d="M114 92V78h10v14" />
    </Frame>
  ),
  action: ({ label = "תוכנית פעולה" }) => (
    <Frame label={label}>
      <rect x="44" y="22" width="60" height="76" rx="7" fill="#fff" />
      <rect x="62" y="18" width="24" height="10" rx="3" fill={A2} />
      {[40, 56, 72].map((y, i) => <g key={y}><rect x="54" y={y - 6} width="10" height="10" rx="2" fill={i < 2 ? A : "none"} stroke={i < 2 ? "none" : undefined} />{i < 2 && <path d={`M56 ${y - 1}l3 3 5-6`} stroke="#fff" />}<path d={`M70 ${y}h24`} /></g>)}
      <circle cx="122" cy="80" r="11" fill={A2} /><path d="M122 91v12M118 99h8M118 104h6" />
    </Frame>
  ),
};
