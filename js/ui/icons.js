const stroke = `fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"`;

function icon(body) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
}

export const toolIcons = {
  select: icon(`<path fill="currentColor" d="M6 3.2 18.2 12.4l-6 .8 3.2 6.6-2.3 1.1-3.3-6.7L6.2 17z"/>`),
  hand: icon(`<path ${stroke} d="M8.6 12.2V7.1a1.15 1.15 0 0 1 2.3 0v5.1M11 11.4V5.4a1.15 1.15 0 0 1 2.3 0v6M13.4 11.6V6.4a1.15 1.15 0 0 1 2.3 0V12M15.8 12.4V8.6a1.15 1.15 0 0 1 2.3 0v5.6c0 2.8-1.8 5-5 5h-2c-2.4 0-4.1-1.2-4.9-3.1L5.2 13.4a1.25 1.25 0 0 1 2-1.6l1.4 1.6"/>`),
  rect: icon(`<rect x="4.5" y="6.5" width="15" height="11" ${stroke}/>`),
  roundRect: icon(`<rect x="4.5" y="6.5" width="15" height="11" rx="3.2" ${stroke}/>`),
  ellipse: icon(`<ellipse cx="12" cy="12" rx="7.5" ry="5.2" ${stroke}/>`),
  diamond: icon(`<path ${stroke} d="M12 3.8 20.2 12 12 20.2 3.8 12Z"/>`),
  cylinder: icon(`<ellipse cx="12" cy="7.2" rx="6.6" ry="2.5" ${stroke}/><path ${stroke} d="M5.4 7.2v9.2c0 1.4 3 2.6 6.6 2.6s6.6-1.2 6.6-2.6V7.2"/>`),
  text: icon(`<text x="12" y="17.5" text-anchor="middle" font-size="17" font-family="Georgia, 'Times New Roman', serif" font-weight="700" fill="currentColor">A</text>`),
  arrow: icon(`<path ${stroke} d="M4.5 17.5 17.2 6.2M17.2 6.2H11.6M17.2 6.2v5.6"/>`),
  stroke: icon(`<path ${stroke} d="M3.8 16.2c1.8-3.6 2.8-3.4 4-.6s1.8 2.6 3.4-.2 2.2-3.4 3.6-.8 1.8 2.4 3.2.4 1.6 1.6 2.2.2"/>`),
  eraser: icon(`<path ${stroke} d="m9.2 18.6 8.6.1M4.6 13.4 11.4 6.6a1.8 1.8 0 0 1 2.5 0l3.2 3.2a1.8 1.8 0 0 1 0 2.5l-6.2 6.2H7.4L4.6 15.5a1.4 1.4 0 0 1 0-2.1Z"/>`),
};
