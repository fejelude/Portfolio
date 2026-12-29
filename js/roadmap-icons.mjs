// Shared 24-unit stroke drawings for the path, chapter jumps and fallback emblems.
const paths = {
  game:'M8 6h8q4 0 5 5l1 6c.4 3-3 4-5 1l-2-3H9l-2 3c-2 3-5.4 2-5-1l1-6q1-5 5-5ZM6 11h4m-2-2v4m7-1h.2m2.5-2.5h.2',
  code:'m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  box:'m12 2 9 5v10l-9 5-9-5V7zm0 10L3 7m9 5 9-5m-9 5v10M7.5 4.5l9 5V14',
  rocket:'M7 13C9 6 14 2 22 2c0 8-4 13-11 15ZM8 10 4 11l-2 4 6-1m6 2-1 4-4 2 1-6m-4 1-3 4 4-2M17.5 8a1.5 1.5 0 1 0-3 0 1.5 1.5 0 1 0 3 0',
  people:'M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM2 20a8 6 0 0 1 16 0M17 5a3.5 3.5 0 0 1 0 7m1 2q4 1 4 6',
  web:'M2 4h20v14H2zm0 4h20M8 21h8m-4-3v3M5 6h.2m2.3 0h.2',
  bot:'M5 7h14q2 0 2 2v9q0 2-2 2H5q-2 0-2-2V9q0-2 2-2ZM12 7V3m-1 0h2M8 12v2m8-2v2m-6 2q2 1 4 0M1 12v3m22-3v3',
  knight:'M5 22h15l-1-3H6ZM7 19q1-5 6-8L6 14l-3-3 6-7V2l4 2q8 2 5 15M9 8h.2',
  unity:'m12 2 8 5v10l-8 5-8-5V7zm0 10L4 7m8 5 8-5m-8 5v10M9 4l3 3 3-3M4 14l4 1v4m8 0v-4l4-1',
  unreal:'M2 12a10 10 0 1 0 20 0 10 10 0 0 0-20 0ZM6 9l3-2v8q3 4 6 0V8m3 7h-3',
  pen:'m3 21 4-14 8-3 5 5-3 8zm0 0 8-8m2-1a1.5 1.5 0 1 0-3 0 1.5 1.5 0 1 0 3 0M13 5l6 6',
  chart:'M3 20V4m0 16h18M6 15l5-6 4 3 6-8m-5 0h5v5',
  flame:'M13 2c1 7-8 7-5 12q-3-1-3-4c-6 16 21 16 14-3q0 4-3 4c2-5-3-9-3-9ZM12 14q-6 7 0 8 5-1 0-8Z',
  star:'m12 2 3 6.5 7 1-5 5 1.2 7-6.2-3.4-6.2 3.4L7 14.5l-5-5 7-1Z',
  chip:'M5 5h14v14H5zM9 9h6v6H9zm0-7v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
  cup:'M6 3h12v5q0 7-6 7T6 8zM6 5H2q0 6 5 6m11-6h4q0 6-5 6m-5 4v5m-5 1h10',
  movie:'M3 10h18v11H3zm0 0L2 5l18-3 1 5Zm6-1L6 5m9 3-3-4m-2 10 5 2-5 2z',
  aperture:'M2 12a10 10 0 1 0 20 0 10 10 0 0 0-20 0ZM7 4l7 1 5 10-7 6L4 11l5-6m-1 9 3-5h6m-2 6H9',
  motion:'m12 4 9 8-9 8-8-8Zm0 5 3 3-3 3-3-3ZM2 7h3M2 17h3',
  cursor:'M4 3l16 8-7 2-2 7ZM14 14l6 7',
  globe:'M2 12a10 10 0 1 0 20 0 10 10 0 0 0-20 0ZM2 12h20M12 2q-9 10 0 20 9-10 0-20Z',
  studio:'M2 21h20M4 21V5l10-3v19m0-11h6v11M8 8h2m-2 4h2m-2 4h2',
  case:'M2 7h20v14H2zM8 7V3h8v4M2 12q10 4 20 0m-10-1v4',
  coin:'M2 12a10 10 0 1 0 20 0 10 10 0 0 0-20 0ZM16 8q-8-3-8 1c0 4 8 2 8 6q0 4-8 1m4-11v14',
  gem:'M2 9l5-6h10l5 6-10 12ZM2 9h20M12 21 8 9l4-6 4 6Z',
  sun:'M7 12a5 5 0 1 0 10 0 5 5 0 0 0-10 0ZM2 12h2m16 0h2M12 2v2m0 16v2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  plane:'m3 4 2-1 10 5 5-5q3-2 2 2l-5 6 4 10-2 1-6-8-5 4v3l-2 1-1-4-4-1 1-2h4l5-5Z',
  car:'m4 10 2-5h12l2 5 2 2v6H2v-6zm0 0h16M5 14h2m10 0h2M5 18v2m14-2v2',
  heart:'M12 21 3 12C-2 5 7 0 12 7c5-7 14-2 9 5Z',
  home:'M2 11 12 2l10 9m-17-2v12h5v-7h4v7h5V9',
  check:'M4 12l5 5L20 6',
  pulse:'M12 2a10 10 0 1 0 10 10M12 7v5l4 2M16 3l1 .5M20 6l1 1',
  next:'M4 12h16m-7-7 7 7-7 7',
  list:'M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1',
  map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zm7-3v17m6-14v17'
};

export function icon(name) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',paths[name==='window'?'web':name]);
  svg.append(path);
  return svg;
}