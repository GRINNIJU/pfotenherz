// Selbst gezeichnete Tierfiguren und Zubehör als SVG.
'use strict';

const SPECIES = {
  drache: { name: 'Drache', body: '#5cc98a', light: '#d9f6e2', dark: '#2f8a5b' },
  fohlen: { name: 'Fohlen', body: '#c98b5a', light: '#f3dcc4', dark: '#6b4128' },
  katze:  { name: 'Katze',  body: '#9aa3c7', light: '#eef0fa', dark: '#555d85' },
  hund:   { name: 'Hund',   body: '#e3b266', light: '#fbeed3', dark: '#8a5a24' },
  fuchs:  { name: 'Fuchs',  body: '#f08a4b', light: '#fff1e2', dark: '#9c4316' },
};

function petSvg(kind, mood = 'normal', weight = 100) {
  const happy = mood === 'happy';
  const thin = 0.4 + 0.6 * weight / 100;
  const c = SPECIES[kind];
  const s = 0.92;
  const ears = {
    drache: `<path d="M62 62 L52 22 L84 50Z M138 62 L148 22 L116 50Z" fill="${c.dark}"/>`,
    fohlen: `<path d="M64 66 Q50 20 72 18 Q86 34 88 52Z M136 66 Q150 20 128 18 Q114 34 112 52Z" fill="${c.body}"/>`,
    katze:  `<path d="M54 76 L56 24 L94 50Z M146 76 L144 24 L106 50Z" fill="${c.body}"/><path d="M62 60 L63 38 L80 50Z M138 60 L137 38 L120 50Z" fill="#f4a9bd"/>`,
    hund:   `<ellipse cx="52" cy="84" rx="18" ry="38" transform="rotate(22 52 84)" fill="${c.dark}"/><ellipse cx="148" cy="84" rx="18" ry="38" transform="rotate(-22 148 84)" fill="${c.dark}"/>`,
    fuchs:  `<path d="M52 78 L48 16 L98 50Z M148 78 L152 16 L102 50Z" fill="${c.body}"/><path d="M48 16 L52 38 L68 30Z M152 16 L148 38 L132 30Z" fill="${c.dark}"/>`,
  }[kind];
  const back = {
    drache: `<path d="M62 130 Q8 92 18 146 Q34 136 40 156 Q52 144 68 162Z M138 130 Q192 92 182 146 Q166 136 160 156 Q148 144 132 162Z" fill="${c.dark}"/>`,
    fohlen: `<path d="M138 166 Q186 150 172 196 Q160 178 136 184Z" fill="${c.dark}"/>`,
    katze:  `<path d="M135 178 Q184 180 174 130" stroke="${c.body}" stroke-width="16" fill="none" stroke-linecap="round"/>`,
    hund:   `<path d="M136 170 Q172 164 176 138" stroke="${c.body}" stroke-width="15" fill="none" stroke-linecap="round"/>`,
    fuchs:  `<path d="M132 180 Q194 188 178 122 Q170 150 134 154Z" fill="${c.body}"/><path d="M178 122 Q188 144 182 160 Q170 148 170 140Z" fill="#fff"/>`,
  }[kind];
  const face = {
    drache: `<circle cx="91" cy="111" r="3" fill="${c.dark}"/><circle cx="109" cy="111" r="3" fill="${c.dark}"/>`,
    fohlen: `<path d="M100 36 Q76 46 84 70 Q96 56 100 62 Q112 46 122 58 Q122 38 100 36Z" fill="${c.dark}"/><circle cx="91" cy="115" r="3" fill="${c.dark}"/><circle cx="109" cy="115" r="3" fill="${c.dark}"/>`,
    katze:  `<path d="M95 108 h10 l-5 6Z" fill="#e0708f"/><path d="M70 112 L42 106 M70 120 L44 124 M130 112 L158 106 M130 120 L156 124" stroke="${c.dark}" stroke-width="2"/>`,
    hund:   `<ellipse cx="100" cy="109" rx="9" ry="7" fill="#3a2a1c"/>`,
    fuchs:  `<ellipse cx="100" cy="109" rx="7" ry="5" fill="#3a2a1c"/>`,
  }[kind];
  const mouth = happy
    ? `<path d="M84 122 Q100 148 116 122Z" fill="#7a2d3c"/>`
    : `<path d="M87 ${mood === 'sad' || mood === 'sick' ? 132 : 123} Q100 ${mood === 'sad' || mood === 'sick' ? 120 : 134} 113 ${mood === 'sad' || mood === 'sick' ? 132 : 123}" stroke="#4a2b30" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
  const eyes = happy
    ? `<path d="M68 94 q10 -14 20 0 M112 94 q10 -14 20 0" stroke="#2b2b3d" stroke-width="5" fill="none" stroke-linecap="round"/>`
    : mood === 'sick'
    ? `<path d="M68 92 h20 M112 92 h20" stroke="#2b2b3d" stroke-width="5" stroke-linecap="round"/>`
    : `<circle cx="78" cy="92" r="9" fill="#2b2b3d"/><circle cx="122" cy="92" r="9" fill="#2b2b3d"/><circle cx="81" cy="89" r="3" fill="#fff"/><circle cx="125" cy="89" r="3" fill="#fff"/>`;
  const extra = mood === 'sick'
    ? `<g transform="rotate(35 128 126)"><rect x="112" y="122" width="46" height="8" rx="4" fill="#fff" stroke="#999"/><circle cx="158" cy="126" r="7" fill="#e5484d"/></g><path d="M150 58 q10 16 0 20 q-10 -4 0 -20Z" fill="#7cc4ff"/>`
    : mood === 'sad' ? `<path d="M66 102 q8 13 0 17 q-8 -4 0 -17Z" fill="#7cc4ff"/>`
    : happy ? `<g font-size="22" fill="#ff5f8f"><text x="18" y="56">♥</text><text x="166" y="44">♥</text></g>` : '';
  return `<svg viewBox="0 -12 200 222" role="img" aria-label="${c.name}">
  <ellipse cx="100" cy="200" rx="${62 * s * thin}" ry="8" fill="rgba(0,0,0,.12)"/>
  <g ${mood === 'sick' ? 'style="filter:saturate(.45)"' : ''} transform="translate(100 200) scale(${s}) translate(-100 -200)">
    ${back}
    <ellipse cx="100" cy="164" rx="${46 * thin}" ry="36" fill="${c.body}"/>
    <ellipse cx="100" cy="171" rx="${27 * thin}" ry="25" fill="${c.light}"/>
    <ellipse cx="76" cy="196" rx="17" ry="9" fill="${c.dark}"/><ellipse cx="124" cy="196" rx="17" ry="9" fill="${c.dark}"/>
    ${ears}
    <circle cx="100" cy="94" r="56" fill="${c.body}"/>
    <ellipse cx="100" cy="118" rx="34" ry="25" fill="${c.light}"/>
    ${eyes}${face}${mouth}
    ${extra}
  </g>
</svg>`;
}
