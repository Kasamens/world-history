// One small picture for each stop on the timeline, on a 24 by 24 grid. Lines take the text colour.
const S = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"', F = 'fill="currentColor"';
const I = {
  globe: `<g ${S}><circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c-5.500 5-5.500 12 0 17M12 3.500c5.500 5 5.500 12 0 17"/></g>`,
  'out-of-africa': `<g ${F}><path d="M8.300 11.500c0-2.300 1.700-3.700 3.700-3.700 2.300 0 3.900 1.500 3.900 3.900 0 2.500-1.500 3.200-1.500 5.200 0 2.200-.7 4.100-2.600 4.100s-2.500-1.700-2.300-3.900c.2-2.300-1.200-3.300-1.200-5.600z"/><circle cx="7.700" cy="6.600" r="1.900"/><circle cx="11" cy="4.700" r="1.300"/><circle cx="13.700" cy="4.700" r="1.150"/><circle cx="16" cy="5.900" r="1"/><circle cx="17.600" cy="7.800" r=".9"/></g>`,
  'first-farmers': `<g ${F}><ellipse cx="12" cy="4.500" rx="1.700" ry="2.600"/><ellipse cx="8.800" cy="8" rx="1.600" ry="2.700" transform="rotate(-32 8.800 8)"/><ellipse cx="15.200" cy="8" rx="1.600" ry="2.700" transform="rotate(32 15.200 8)"/><ellipse cx="8.800" cy="12.400" rx="1.600" ry="2.700" transform="rotate(-32 8.800 12.400)"/><ellipse cx="15.200" cy="12.400" rx="1.600" ry="2.700" transform="rotate(32 15.200 12.400)"/></g><path d="M12 8v13" ${S}/>`,
  'great-pyramid': `<path d="M12 4l9.500 15h-19z" ${S}/><path d="M12 4l9.500 15H14z" ${F}/>`,
  aqueduct: `<path d="M2.500 5h19v3h-19zM3.500 9h17v11h-3.200v-4.500a2 2 0 0 0-4 0V20h-2.600v-4.500a2 2 0 0 0-4 0V20H3.500z" ${F}/>`,
  'canal-lock': `<path d="M12 2.500l5 4.300H7zM12 7.500l6.500 4.500h-13zM12 12.500l8 5H4zM9 18.300h6V21H9z" ${F}/>`,
  wayfinders: `<path d="M12 2.500l1.700 4.300 4.600.3-3.600 2.900 1.200 4.500L12 12l-3.900 2.500 1.200-4.500-3.600-2.900 4.600-.3z" ${F}/><path d="M2.500 18.500c2.400-2 4.700-2 7.100 0s4.700 2 7.100 0 3.200-1.600 4.800-1" ${S}/>`,
  'salt-for-gold': `<path d="M2.600 6.400c1.600-1.100 3.300-.6 3.600 1.200l.5 2.900c.9-.6 1.300-1.900 2.200-3.100.8-1 2-.9 2.700.2.500.8.8 1.700 1.500 1.700s1-.9 1.600-1.900c.8-1.200 2.200-1.200 2.900.1.900 1.700 2.900 3.100 2.900 6V20h-1.800l-.5-5h-1.300l-.4 5h-1.800l-.3-5.400h-4L10 20H8.200l-.6-5.600c-1.700-.7-2.600-2-2.900-3.900l-.3-2.100-1.600-.1z" ${F}/>`,
  'printing-press': `<path d="M4 3.500h16v17H4zM8.300 16.800h2.200l.6-1.900h2.900l.6 1.900h2.200L13.700 7.200h-2.300zM11.700 13l.9-2.900.9 2.900z" fill-rule="evenodd" ${F}/>`,
  khipu: `<path d="M3 5c5 2 13 2 18 0M6 6v13M10 6.600V21M14 6.600V19M18 6v12" ${S}/><g ${F}><circle cx="6" cy="11" r="1.900"/><circle cx="10" cy="14" r="1.900"/><circle cx="14" cy="10.500" r="1.900"/><circle cx="14" cy="15.500" r="1.900"/><circle cx="18" cy="12.500" r="1.900"/></g>`,
  'two-worlds': `<path d="M3 15.500h18l-2.700 5H6zM11 3h1.500v11.500H11zM13.300 4.500c4 1.300 5.600 4.500 5.200 8.500h-5.200zM10.200 6.500c-3 1-4.700 3.300-4.700 6.500h4.700z" ${F}/>`,
  steam: `<path d="M4 5h6v4h5V5.500h-1V4h5v1.500h-1V9c1.700.5 2.500 1.700 2.500 3.500v3.700H3V5.600zM5.500 6.800v3h3v-3z" fill-rule="evenodd" ${F}/><circle cx="7" cy="18" r="2.600" ${F}/><circle cx="13" cy="18.600" r="2" ${F}/><circle cx="18" cy="18.600" r="2" ${F}/>`,
  codebreakers: `<g ${S} stroke-width="2.200"><circle cx="7.500" cy="8.500" r="4"/><path d="M10.500 11.500L20 21M16 17l2.500-2.500M13.300 14.300l2-2"/></g>`,
  'moon-landing': `<path d="M14.500 3a9.300 9.300 0 1 0 6.300 13.800A8 8 0 0 1 14.500 3z" ${F}/>`,
  'last-case': `<g ${S} stroke-width="2"><path d="M14 3.500l6.500 6.500M17 6.700l-3 3M9.500 8.500l6 6-6.500 6.500H3v-6z"/><path d="M8.500 13.500l-2 2" /></g>`,
};
export const icon = id => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[id]}</svg>`;
