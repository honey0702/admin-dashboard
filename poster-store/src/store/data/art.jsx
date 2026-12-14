/** Original poster artwork, drawn as flat SVG on a 300×420 sheet (A-series proportion). */

const DISPLAY = 'var(--font-art, var(--studio-font-display))';
const SERIF = 'Georgia, "Times New Roman", serif';

/** Deterministic noise so star fields and streets never change between renders. */
const rnd = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

const T = ({ x = 150, y, size = 14, fill = '#161514', weight = 700, anchor = 'middle', space = 0, serif, italic, children, ...rest }) => (
  <text x={x} y={y} fontSize={size} fill={fill} fontWeight={weight} textAnchor={anchor} letterSpacing={space} fontStyle={italic ? 'italic' : undefined} style={{ fontFamily: serif ? SERIF : DISPLAY }} {...rest}>{children}</text>
);
const Bg = ({ c }) => <rect width="300" height="420" fill={c} />;
const stars = (seed, n, h = 420, fill = '#fff') => {
  const r = rnd(seed);
  return Array.from({ length: n }, (_, i) => <circle key={i} cx={r() * 300} cy={r() * h} r={r() * 1.2 + 0.3} fill={fill} opacity={0.35 + r() * 0.65} />);
};

const ART = {
  rise: () => (<>
    <Bg c="#F2E8D8" />
    <circle cx="150" cy="250" r="105" fill="#E4472F" />
    <rect y="250" width="300" height="170" fill="#F2E8D8" />
    {[258, 272, 289, 309, 332].map((y, i) => <rect key={y} x="45" y={y} width="210" height={7 - i} fill="#E4472F" />)}
    <T y={62} size={31} space={-0.5}>RISE BEFORE</T><T y={96} size={31} space={-0.5}>THE SUN</T>
    <T y={390} size={9} space={4} weight={600}>BEGIN WHILE IT IS QUIET</T>
  </>),
  percent: () => (<>
    <Bg c="#1B1A18" />
    {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={30 + i * 40} y={330 - i * 27} width="38" height={26 + i * 27} fill={i === 5 ? '#EA0044' : '#EDE6D8'} />)}
    <T x={30} y={118} size={104} fill="#EDE6D8" anchor="start" space={-5}>1%</T>
    <T x={32} y={150} size={20} fill="#EDE6D8" anchor="start">better, daily.</T>
    <T x={30} y={392} size={9} fill="#9C968E" anchor="start" space={3}>SMALL STEPS COMPOUND</T>
  </>),
  keepgoing: () => (<>
    <Bg c="#D92D20" />
    {['KEEP', 'GOING', 'KEEP', 'GOING'].map((w, i) => <T key={i} x={24} y={98 + i * 78} size={w === 'KEEP' ? 92 : 73} fill={i === 3 ? '#161514' : '#FBF3E8'} anchor="start" textLength="252" lengthAdjust="spacingAndGlyphs">{w}</T>)}
    <rect x="24" y="364" width="252" height="3" fill="#FBF3E8" />
    <T x={24} y={394} size={10} fill="#FBF3E8" anchor="start" space={3}>ESPECIALLY ON TUESDAYS</T>
  </>),
  summit: () => (<>
    <Bg c="#23305C" />
    <circle cx="226" cy="82" r="26" fill="#F2C14E" />
    <path d="M0 330 150 120 300 330Z" fill="#EDE6D8" />
    <path d="M150 120 300 330H190Z" fill="#CFC6B4" />
    <rect x="148.5" y="78" width="3" height="44" fill="#EDE6D8" /><path d="M151 78h32l-9 10 9 10h-32Z" fill="#EA0044" />
    <rect y="330" width="300" height="90" fill="#151D3D" />
    <T y={366} size={19} fill="#EDE6D8">THE SUMMIT IS</T><T y={392} size={19} fill="#EDE6D8">A DECISION</T>
  </>),
  himalaya: () => (<>
    <Bg c="#F4C9B8" />
    <circle cx="150" cy="130" r="48" fill="#FBF0E4" />
    <path d="M0 215 45 175 80 200 140 135 195 205 235 170 300 215V420H0Z" fill="#D89AA0" />
    <path d="M0 255 60 205 110 250 175 188 240 262 300 228V420H0Z" fill="#A86F8C" />
    <path d="M0 300 80 238 145 305 215 245 300 305V420H0Z" fill="#6E5078" />
    <path d="M0 340 55 300 130 355 205 310 300 358V420H0Z" fill="#3F355C" />
    <T y={388} size={17} fill="#FBF0E4" space={7}>HIMALAYA</T><T y={404} size={7} fill="#FBF0E4" space={3} weight={500}>FIRST LIGHT</T>
  </>),
  coast: () => (<>
    <Bg c="#EFE3CC" />
    <circle cx="82" cy="96" r="38" fill="#E4783C" />
    {['#9CC5B8', '#5FA39A', '#2F7F7F', '#1F5D6B', '#163F55'].map((c, i) => <path key={c} d={`M0 ${170 + i * 34}c50-26 100 20 150 0s100-26 150 0v250H0Z`} fill={c} />)}
    <path d="M0 360c80-34 190 18 300-20v80H0Z" fill="#E7D3AE" />
    <T x={276} y={62} size={22} anchor="end" fill="#163F55">KONKAN</T><T x={276} y={80} size={9} anchor="end" fill="#163F55" space={4}>TIDE LINES</T>
  </>),
  forest: () => {
    const row = (y, h, color, offset, step) => Array.from({ length: Math.ceil(340 / step) }, (_, i) => {
      const x = i * step + offset; const t = h * (i % 3 === 0 ? 1.25 : i % 2 ? 0.85 : 1);
      return <path key={`${y}-${i}`} d={`M${x} ${y - t} ${x + step * 0.7} ${y}H${x - step * 0.7}Z`} fill={color} />;
    }).concat(<rect key={`g${y}`} y={y - 1} width="300" height={420 - y + 1} fill={color} />);
    return (<>
      <Bg c="#DCE3D6" /><circle cx="214" cy="88" r="34" fill="#F8F5EA" />
      {row(240, 80, '#A9BCA6', 0, 34)}{row(290, 92, '#6F9178', 14, 42)}{row(345, 105, '#41674F', -6, 48)}{row(400, 100, '#22402F', 20, 56)}
      <T x={24} y={52} size={20} anchor="start" fill="#22402F" serif italic weight={400}>Pine mist</T>
    </>);
  },
  desert: () => (<>
    <Bg c="#E8894A" />
    <circle cx="190" cy="142" r="56" fill="#FBE3B5" />
    <path d="M0 250c70-60 140-30 190 0s90 5 110-10v180H0Z" fill="#C4562F" />
    <path d="M0 300c90-45 160 40 300-30v150H0Z" fill="#9A3B27" />
    <path d="M0 372c110-70 190 5 300 5v43H0Z" fill="#5E241E" />
    <T y={58} size={34} fill="#5E241E" space={12}>THAR</T>
  </>),
  bauhaus: () => {
    const cell = (cx, cy, kind, color, bg, i) => (
      <g key={i} transform={`translate(${cx} ${cy})`}>
        <rect width="84" height="84" fill={bg} />
        {kind === 0 && <path d="M0 84V0a84 84 0 0 1 84 84Z" fill={color} />}
        {kind === 1 && <circle cx="42" cy="42" r="42" fill={color} />}
        {kind === 2 && <path d="M0 0h84a42 42 0 0 1-84 0Zm0 42h84a42 42 0 0 1-84 0Z" fill={color} />}
        {kind === 3 && <path d="M0 0 84 84H0Z" fill={color} />}
      </g>
    );
    const K = '#1B1A18', R = '#D63B2A', Y = '#EFB53B', B = '#2552A0', C = '#EFE7D6';
    const grid = [[0, R, C], [1, K, Y], [2, C, B], [3, Y, K], [0, B, C], [1, R, C], [1, C, R], [2, K, Y], [0, C, K]];
    return (<>
      <Bg c={C} />
      {grid.map(([k, color, bg], i) => cell(24 + (i % 3) * 84, 24 + Math.floor(i / 3) * 84, k, color, bg, i))}
      <T x={24} y={322} size={30} anchor="start">bauhaus</T>
      <T x={24} y={342} size={10} anchor="start" space={3} weight={600}>STUDY No. 4 — FORM AND COLOUR</T>
      <rect x="24" y="372" width="252" height="2" fill={K} />
      <T x={24} y={396} size={9} anchor="start" weight={500}>Square, circle, triangle</T><T x={276} y={396} size={9} anchor="end" weight={500}>04 / 12</T>
    </>);
  },
  arches: () => (<>
    <Bg c="#EEE3D0" />
    {[['#B4532F', 120], ['#EEE3D0', 98], ['#D9944B', 80], ['#EEE3D0', 60], ['#7C3A2A', 44]].map(([c, r], i) => <path key={i} d={`M${150 - r} 340V${190}a${r} ${r} 0 0 1 ${r * 2} 0v150Z`} fill={c} />)}
    <circle cx="150" cy="196" r="22" fill="#E8B968" />
    <rect x="30" y="340" width="240" height="10" fill="#7C3A2A" />
    <T y={392} size={12} space={6} fill="#7C3A2A">TERRACOTTA</T>
  </>),
  blobs: () => (<>
    <Bg c="#F3ECDF" />
    <path d="M42 70c40-48 118-30 108 22s-40 40-56 86-82 30-80-18 2-60 28-90Z" fill="#2F5D50" />
    <path d="M178 46c52-18 100 30 80 78s-62 22-86 56-60-6-34-46 6-76 40-88Z" fill="#E38B6D" />
    <path d="M150 208c44-30 128-8 122 52s-58 40-70 94-90 52-100 4 4-122 48-150Z" fill="#2E3F7F" />
    <path d="M36 262c34-14 66 12 56 52s2 70-34 68-50-34-44-68 6-44 22-52Z" fill="#E5B845" />
    <circle cx="178" cy="196" r="17" fill="#161514" />
  </>),
  signal: () => (<>
    <Bg c="#E9E4DA" />
    {Array.from({ length: 11 }, (_, i) => <circle key={i} cx={128 + i * 5} cy={178 + i * 3} r={118 - i * 11} fill="none" stroke="#161514" strokeWidth="3.2" />)}
    {[150, 172, 188, 214].map((y, i) => <rect key={y} x={i % 2 ? 40 : 0} y={y} width="260" height={i === 2 ? 14 : 5} fill={i === 2 ? '#EA0044' : '#E9E4DA'} />)}
    <T x={28} y={372} size={26} anchor="start">signal/noise</T><T x={28} y={394} size={9} anchor="start" space={3}>SERIES II</T>
  </>),
  bloom: () => (<>
    <Bg c="#F5F0E6" />
    <circle cx="176" cy="138" r="52" fill="#EFC9B4" />
    <path d="M118 372c18-60 40-96 34-166-70 6-86-70-34-70-30-56 40-76 46-14 26-52 86-4 34 28 56 10 28 78-30 38 14 36-40 58-50 18-8-34 30-46 34-20M152 288c-40 2-62-22-66-48 36-2 60 16 66 48Zm-4 28c38 0 62-20 70-48-36 0-62 18-70 48Z" fill="none" stroke="#1B1A18" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    <T y={402} size={9} space={5} weight={500}>BLOOM</T>
  </>),
  moon: () => (<>
    <Bg c="#25241F" />
    <circle cx="150" cy="160" r="74" fill="#EEE7D6" />
    <circle cx="178" cy="142" r="12" fill="#DED5C0" /><circle cx="124" cy="190" r="18" fill="#DED5C0" /><circle cx="168" cy="204" r="7" fill="#DED5C0" />
    <rect x="40" y="300" width="220" height="1.5" fill="#EEE7D6" />
    <rect x="112" y="312" width="76" height="1.5" fill="#EEE7D6" opacity="0.6" /><rect x="132" y="322" width="36" height="1.5" fill="#EEE7D6" opacity="0.35" />
    <T y={388} size={12} fill="#EEE7D6" serif italic weight={400} space={1}>quiet moon</T>
  </>),
  vase: () => (<>
    <Bg c="#E6DCCB" />
    <rect y="318" width="300" height="102" fill="#C9B59A" />
    <path d="M150 232C146 170 168 120 204 82M153 190c-20-20-40-30-62-32" fill="none" stroke="#4C5B3C" strokeWidth="3" strokeLinecap="round" />
    {[[198, 92, -50], [184, 108, 30], [176, 126, -60], [166, 146, 36], [160, 168, -55], [106, 162, 15], [126, 168, -35], [95, 150, 55]].map(([x, y, a], i) => <ellipse key={i} cx={x} cy={y} rx="17" ry="7" fill="#5F7249" transform={`rotate(${a} ${x} ${y})`} />)}
    <path d="M132 232h36v22c30 14 44 40 38 68-4 18-14 30-24 38h-64c-10-8-20-20-24-38-6-28 8-54 38-68Z" fill="#A4543B" />
    <ellipse cx="150" cy="232" rx="20" ry="5" fill="#7E3D2A" />
  </>),
  horizon: () => (<>
    <Bg c="#E9DFCB" />
    <rect x="24" y="24" width="252" height="226" fill="#C9D4D2" /><circle cx="150" cy="250" r="62" fill="#E0623A" />
    <rect x="24" y="250" width="252" height="108" fill="#2E4A45" />
    <T x={24} y={394} size={14} anchor="start">Horizon</T><T x={276} y={394} size={14} anchor="end">01</T>
  </>),
  noir: () => (<>
    <Bg c="#14161C" />
    <path d="M88 244 0 420h220Z" fill="#E9C77B" opacity="0.28" />
    <rect x="40" y="178" width="260" height="92" rx="8" fill="#2B303C" />
    <path d="M40 270V220a42 42 0 0 1 42-42h18v92Z" fill="#363C4A" />
    {[118, 154, 190, 226, 262].map((x) => <rect key={x} x={x} y="196" width="24" height="30" fill="#E9C77B" />)}
    <circle cx="84" cy="244" r="11" fill="#FFF3D1" />
    {[80, 130, 200, 252].map((x) => <circle key={x} cx={x} cy="272" r="12" fill="#07080B" />)}
    <rect y="284" width="300" height="3" fill="#505666" />
    <T y={62} size={11} fill="#E9C77B" space={6} serif weight={400}>THE</T><T y={108} size={42} fill="#F1ECE0" serif weight={700}>NIGHT LOCAL</T>
    <T y={136} size={10} fill="#9AA0AE" serif italic weight={400}>Last train. First clue.</T>
    <T y={398} size={8} fill="#9AA0AE" space={4}>AN ORIGINAL POSTER</T>
  </>),
  orbit: () => (<>
    <Bg c="#101436" />
    {stars(7, 80)}
    <circle cx="150" cy="190" r="76" fill="#E7794B" />
    <path d="M80 160h140M76 188h148M84 218h132" stroke="#C65436" strokeWidth="10" />
    <ellipse cx="150" cy="192" rx="128" ry="30" fill="none" stroke="#F3D9A4" strokeWidth="7" transform="rotate(-16 150 192)" />
    <path d="M232 80l22-12-8 24-4-10Z" fill="#fff" />
    <T y={346} size={36} fill="#F6EEDC" space={-1}>THE LAST</T><T y={384} size={36} fill="#F6EEDC" space={9}>ORBIT</T>
    <T y={404} size={7} fill="#8D94C4" space={3}>SOMEONE HAS TO TURN OFF THE LIGHTS</T>
  </>),
  retro: () => (<>
    <Bg c="#2B1B45" />
    <circle cx="150" cy="196" r="100" fill="#F4A23C" />
    {[196, 214, 232, 250, 268].map((y, i) => <rect key={y} x="40" y={y} width="220" height={3 + i * 2} fill="#2B1B45" />)}
    <rect y="286" width="300" height="134" fill="#E4466B" />
    <path d="M72 300c4-52 2-94-8-132" stroke="#170E27" strokeWidth="7" fill="none" />
    <path d="M64 170c-26-18-46-8-52 12 20-12 34-10 52-12Zm0 0c-4-30-26-40-46-34 20 6 30 18 46 34Zm0 0c22-26 48-22 60-6-22-6-36-2-60 6Zm0 0c18-4 40 8 42 30-12-18-26-24-42-30Z" fill="#170E27" />
    <T y={350} size={32} fill="#FFF1D6" serif italic>Summer of ’86</T>
    <T y={392} size={9} fill="#2B1B45" space={4}>ONE LAST LONG HOLIDAY</T>
  </>),
  vinyl: () => (<>
    <Bg c="#D9A441" />
    <circle cx="150" cy="176" r="122" fill="#161514" />
    {[108, 96, 84, 72, 60].map((r) => <circle key={r} cx="150" cy="176" r={r} fill="none" stroke="#33302C" strokeWidth="1.4" />)}
    <circle cx="150" cy="176" r="42" fill="#E4472F" /><circle cx="150" cy="176" r="5" fill="#D9A441" />
    <T y={164} size={11} fill="#FBF3E8">SIDE A</T><T y={198} size={7} fill="#FBF3E8" space={2}>33⅓ RPM</T>
    <T x={28} y={354} size={40} anchor="start">side a.</T><T x={28} y={382} size={11} anchor="start" weight={600}>Play it all the way through.</T>
  </>),
  walls: () => (<>
    <Bg c="#F1ECE2" />
    {[['MAKE', 108], ['YOUR', 180], ['WALLS', 252], ['SPEAK', 324]].map(([w, y]) => <T key={w} x={26} y={y} size={76} anchor="start" textLength="236" lengthAdjust="spacingAndGlyphs">{w}</T>)}
    <rect x="262" y="308" width="16" height="16" fill="#EA0044" />
    <rect x="26" y="352" width="252" height="3" fill="#161514" />
    <T x={26} y={378} size={10} anchor="start" space={3}>OWNV!BE STUDIO</T><T x={278} y={378} size={10} anchor="end">No. 01</T>
  </>),
  chai: () => (<>
    <Bg c="#B8452F" />
    <T y={74} size={22} fill="#F8E9D2" serif italic weight={400}>but first,</T><T y={142} size={76} fill="#F8E9D2">CHAI</T>
    <path d="M124 188c-14-16 14-22 0-40m28 40c-14-16 14-22 0-40m28 40c-14-16 14-22 0-40" transform="translate(0 20)" fill="none" stroke="#F8E9D2" strokeWidth="3.5" strokeLinecap="round" opacity="0.8" />
    <path d="M92 226h116l-14 120a14 14 0 0 1-14 12h-60a14 14 0 0 1-14-12Z" fill="#F8E9D2" />
    <path d="M99 254h102l-11 92a8 8 0 0 1-8 7h-64a8 8 0 0 1-8-7Z" fill="#C98A52" />
    {[122, 150, 178].map((x) => <path key={x} d={`M${x} 262v82`} stroke="#F8E9D2" strokeWidth="2" opacity="0.45" />)}
    <T y={396} size={9} fill="#F8E9D2" space={5}>THEN EVERYTHING ELSE</T>
  </>),
  slow: () => (<>
    <Bg c="#EFE9DC" />
    {Array.from({ length: 5 }, (_, i) => (
      <T key={i} y={78 + i * 74} size={52} fill={i === 2 ? '#2F5D50' : 'none'} stroke="#2F5D50" strokeWidth={i === 2 ? 0 : 1.3} textLength="252" lengthAdjust="spacingAndGlyphs">SLOW DOWN</T>
    ))}
    <T y={402} size={10} fill="#2F5D50" serif italic weight={400}>there is time</T>
  </>),
  surat: () => (<>
    <Bg c="#F0E6D2" />
    <path d="M150 50 206 92 150 168 94 92Z" fill="#1F5D6B" />
    <path d="M94 92h112M122 92l28 76 28-76M122 92l28-42 28 42" fill="none" stroke="#F0E6D2" strokeWidth="2" />
    <rect y="246" width="300" height="9" fill="#1B1A18" />
    {[30, 110, 190, 270].map((x) => <rect key={x} x={x - 4} y="208" width="8" height="80" fill="#1B1A18" />)}
    <path d="M30 210Q70 252 110 210Q150 252 190 210Q230 252 270 210" fill="none" stroke="#EA0044" strokeWidth="3" />
    {[276, 288].map((y) => <path key={y} d={`M0 ${y}q25-8 50 0t50 0 50 0 50 0 50 0 50 0`} fill="none" stroke="#1F5D6B" strokeWidth="2.5" />)}
    <T y={358} size={70} textLength="250" lengthAdjust="spacingAndGlyphs">SURAT</T>
    <T y={390} size={9} space={6}>THE DIAMOND CITY</T>
  </>),
  rocket: () => (<>
    <Bg c="#1F3A5F" />
    {stars(23, 40, 260)}
    <path d="M150 54c40 36 48 100 30 168h-60c-18-68-10-132 30-168Z" fill="#F1ECE0" />
    <circle cx="150" cy="128" r="18" fill="#1F3A5F" /><circle cx="150" cy="128" r="11" fill="#8CC1D8" />
    <path d="M120 180l-34 54 40-10Zm60 0l34 54-40-10Z" fill="#EA0044" />
    <path d="M128 226h44l-8 38-14-14-14 30Z" fill="#F2A33C" />
    <T y={356} size={52} fill="#F1ECE0">SHIP IT.</T><T y={386} size={10} fill="#9FB4CF" space={3}>DONE TEACHES MORE THAN PERFECT</T>
  </>),
  elements: () => {
    const items = ['Id', 'Pr', 'Mk', 'Sa', 'Cu', 'Br', 'Op', 'Fi', 'Tm', 'Cx', 'Dg', 'Qa', 'Dt', 'Pl', 'Pt', 'Cf', 'Gr', 'Tr', 'Fc', 'Lr'];
    const names = ['Idea', 'Product', 'Market', 'Sales', 'Customer', 'Brand', 'Operations', 'Finance', 'Team', 'Experience', 'Design', 'Quality', 'Data', 'Plan', 'Partners', 'Cash flow', 'Growth', 'Trust', 'Focus', 'Learning'];
    const tones = ['#EFB53B', '#E4783C', '#5FA39A', '#8DA9D6'];
    return (<>
      <Bg c="#F4EFE4" />
      <T x={22} y={46} size={21} anchor="start">Elements of a Business</T>
      <rect x="22" y="58" width="256" height="2" fill="#161514" />
      {items.map((s, i) => {
        const x = 22 + (i % 4) * 65, y = 76 + Math.floor(i / 4) * 64;
        return (
          <g key={s}>
            <rect x={x} y={y} width="61" height="60" fill={tones[(i % 4 + Math.floor(i / 4)) % 4]} />
            <T x={x + 5} y={y + 12} size={7} anchor="start">{i + 1}</T>
            <T x={x + 30} y={y + 36} size={22}>{s}</T>
            <T x={x + 30} y={y + 51} size={6.5} weight={600}>{names[i]}</T>
          </g>
        );
      })}
    </>);
  },
  solar: () => (<>
    <Bg c="#0F1830" />
    {stars(41, 55)}
    <circle cx="150" cy="-62" r="112" fill="#F2B441" />
    <path d="M150 50V374" stroke="#5B6794" strokeWidth="1" strokeDasharray="2 5" />
    {[['Mercury', 4, '#B7B2A8'], ['Venus', 8, '#E5C07B'], ['Earth', 9, '#4C9BE8'], ['Mars', 6, '#D45D3C'], ['Jupiter', 24, '#D9A77A'], ['Saturn', 19, '#E2CA8F'], ['Uranus', 13, '#8FD3D6'], ['Neptune', 12, '#4F6FD1']].map(([n, r, c], i) => {
      const y = [74, 100, 128, 155, 198, 254, 303, 342][i];
      return (
        <g key={n}>
          <circle cx="150" cy={y} r={r} fill={c} />
          {n === 'Saturn' && <ellipse cx="150" cy={y} rx="34" ry="8" fill="none" stroke="#C9B37E" strokeWidth="3" transform={`rotate(-14 150 ${y})`} />}
          <T x={i % 2 ? 108 : 192} y={y + 3} size={9} fill="#E8E6DE" anchor={i % 2 ? 'end' : 'start'} weight={600}>{n}</T>
        </g>
      );
    })}
    <T y={400} size={15} fill="#F1ECE0" space={4}>THE SOLAR SYSTEM</T>
  </>),
  focus: () => (<>
    <Bg c="#EAE4D8" />
    {[112, 86, 60, 34].map((r, i) => <circle key={r} cx="150" cy="172" r={r} fill={i % 2 ? '#EAE4D8' : '#1B1A18'} />)}
    <circle cx="150" cy="172" r="10" fill="#EA0044" />
    <T y={346} size={44}>DEEP WORK</T><T y={374} size={11} weight={500}>One task. One tab. One hour.</T>
  </>),
  starmap: () => (<>
    <Bg c="#0E1224" />
    <circle cx="150" cy="168" r="122" fill="#141A33" stroke="#D9D3C3" strokeWidth="1.5" />
    <circle cx="150" cy="168" r="130" fill="none" stroke="#D9D3C3" strokeWidth="0.5" />
    {(() => {
      const r = rnd(99);
      return Array.from({ length: 130 }, (_, i) => { const a = r() * 6.283, d = Math.sqrt(r()) * 116; return <circle key={i} cx={150 + Math.cos(a) * d} cy={168 + Math.sin(a) * d} r={r() * r() * 2 + 0.4} fill="#F4F0E4" />; });
    })()}
    <path d="M92 120l32 22 40-10 30 34-22 40M120 214l34 20 44-18" fill="none" stroke="#F4F0E4" strokeWidth="0.7" opacity="0.6" />
    <T y={344} size={23} fill="#F4F0E4" serif italic weight={400}>The night we met</T>
    <T y={370} size={10} fill="#C9C4B6" space={4}>ASHA & DEV</T>
    <T y={392} size={8} fill="#8F8B82" space={2}>SURAT · 14 FEBRUARY</T>
  </>),
  citymap: () => {
    const r = rnd(17);
    const roads = Array.from({ length: 13 }, (_, i) => <path key={`h${i}`} d={`M24 ${40 + i * 21 + r() * 8}L276 ${40 + i * 21 + r() * 28 - 10}`} />)
      .concat(Array.from({ length: 12 }, (_, i) => <path key={`v${i}`} d={`M${36 + i * 21 + r() * 8} 28L${36 + i * 21 + r() * 40 - 16} 312`} />));
    return (<>
      <Bg c="#F2EDE2" />
      <g stroke="#33302B" strokeWidth="1.1" fill="none">{roads}</g>
      <path d="M24 214c50-40 80 22 126-6s60-84 126-76" fill="none" stroke="#9CC0CC" strokeWidth="17" />
      <circle cx="170" cy="152" r="9" fill="#EA0044" stroke="#F2EDE2" strokeWidth="3" />
      <rect y="0" width="300" height="24" fill="#F2EDE2" /><rect y="312" width="300" height="108" fill="#F2EDE2" /><rect width="24" height="420" fill="#F2EDE2" /><rect x="276" width="24" height="420" fill="#F2EDE2" />
      <T y={358} size={34} space={7}>SURAT</T><rect x="112" y="370" width="76" height="1.5" fill="#161514" /><T y={390} size={9} space={3} weight={500}>HOME, SINCE ALWAYS</T>
    </>);
  },
  dateprint: () => (<>
    <Bg c="#E7D8CE" />
    <rect x="18" y="18" width="264" height="384" fill="none" stroke="#5A2E2A" strokeWidth="1" />
    <T y={74} size={10} fill="#5A2E2A" space={5}>THE DAY IT BEGAN</T>
    <T y={178} size={104} fill="#5A2E2A" serif weight={400}>21</T><T y={268} size={104} fill="#5A2E2A" serif weight={400}>11</T>
    <rect x="130" y="196" width="40" height="1.5" fill="#5A2E2A" />
    <T y={330} size={20} fill="#5A2E2A" serif italic weight={400}>Meera & Kabir</T><T y={368} size={9} fill="#5A2E2A" space={4}>FOREVER STARTS HERE</T>
  </>),
  photo: () => (<>
    <Bg c="#F7F4EE" />
    <rect x="26" y="28" width="248" height="304" fill="#A9C6D6" />
    <circle cx="206" cy="104" r="28" fill="#F6E4B0" />
    <path d="M26 258c60-70 110-50 150-14s70 12 98-6v94H26Z" fill="#6E8C6A" />
    <path d="M26 296c80-46 160 14 248-20v56H26Z" fill="#415A44" />
    <circle cx="116" cy="256" r="7" fill="#161514" /><path d="M108 290l8-27 8 27Z" fill="#161514" />
    <circle cx="136" cy="262" r="5.5" fill="#EA0044" /><path d="M130 290l6-22 6 22Z" fill="#EA0044" />
    <T y={372} size={20} serif italic weight={400}>Your moment here</T><T y={394} size={8} space={4} weight={600}>YOUR PHOTO · YOUR CAPTION</T>
  </>),
};

export const ART_KEYS = Object.keys(ART);

export function Artwork({ art, title }) {
  const Draw = ART[art] || ART.horizon;
  return (
    <svg viewBox="0 0 300 420" preserveAspectRatio="xMidYMid slice" role="img" aria-label={title} focusable="false">
      <Draw />
    </svg>
  );
}
