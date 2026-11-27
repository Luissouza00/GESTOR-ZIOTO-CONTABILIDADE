const paths = {
  logo: '<path d="M12 4.5A3.5 3.5 0 0 0 5.2 6a3.7 3.7 0 0 0-1 6.5A3.8 3.8 0 0 0 6 19a3.5 3.5 0 0 0 6 .5 3.5 3.5 0 0 0 6-.5 3.8 3.8 0 0 0 1.8-6.5 3.7 3.7 0 0 0-1-6.5A3.5 3.5 0 0 0 12 4.5ZM12 4.5v15M5.2 6c.1 2 1.3 3.2 3.2 3.4M18.8 6c-.1 2-1.3 3.2-3.2 3.4M4.2 12.5c1.6-.5 3 .2 3.7 1.6m11.9-1.6c-1.6-.5-3 .2-3.7 1.6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', search: '<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/>',
  chat: '<path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.8-3A7.5 7.5 0 1 1 20 11.5Z"/><path d="M9 11h7m-7 3h4"/>',
  news: '<rect x="4" y="4" width="15" height="16" rx="2"/><path d="M8 8h7m-7 4h7m-7 4h4m7-8h2v10a2 2 0 0 1-2 2"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.2"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.2"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.2"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.2"/>',
  down: '<path d="m6 9 6 6 6-6"/>', right: '<path d="m9 6 6 6-6 6"/>', arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>', up: '<path d="M12 19V5m-6 6 6-6 6 6"/>',
  book: '<path d="M12 6v14M3 5c3.5-1.5 6.5-1 9 1 2.5-2 5.5-2.5 9-1v13c-3.5-1.5-6.5-1-9 1-2.5-2-5.5-2.5-9-1Z"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Zm6-3v15m6-12v15"/>',
  id: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.6"/><path d="M6 15a2.6 2.6 0 0 1 5 0m3-5h4m-4 4h4"/>',
  percent: '<path d="m6 18 12-12"/><circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5Zm9 9-9 5-9-5m18 4-9 5-9-5"/>',
  heart: '<path d="M20.5 8.5c0 5-8.5 10-8.5 10s-8.5-5-8.5-10A4.5 4.5 0 0 1 12 6.5a4.5 4.5 0 0 1 8.5 2Z"/>',
  signature: '<path d="M5 4h10l4 4v12H5Zm10 0v5h4M8 15l2 2 4-4m-6-3h4"/>',
  clip: '<path d="m8 13 6-6a2 2 0 0 1 3 3l-7.5 7.5a3.5 3.5 0 0 1-5-5L13 4a5 5 0 0 1 7 7l-8 8"/>',
  lock: '<rect x="6" y="10" width="12" height="10" rx="2"/><path d="M9 10V7a3 3 0 0 1 6 0v3m-3 4v2"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.4"/><path d="m3 17 5-5 4 4 3-3 6 5"/>',
  spark: '<path d="M12 2 14.4 9.6 22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4Z"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>',
  upload: '<path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/>', download: '<path d="M12 4v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  file: '<path d="M5 3h10l4 4v14H5Zm10 0v5h4M8 12h8m-8 4h8"/>',
  pin: '<path d="m15 3 6 6-2 2-2-1-3 3v3l-2 2-6-6 2-2h3l3-3-1-2ZM9 15l-5 5"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
};

export function icon(name, size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ''}</svg>`;
}
