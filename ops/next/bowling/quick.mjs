// Hand-drawn one-colour sporting marks, readable down to 24px.
const icons = {
  hundred: ['100ピン', '<circle r="7" cx="12" cy="21"/><path d="M12 18h.1M9 19h.1M11 21h.1M21 24c1-7 9-8 7-18M17 16c5-4 5-7 4-11M9 10c6 1 6-4 6-6"/><path d="m25 7 3-3 2 4M18 7l3-4 2 4"/>'],
  split: ['スプリット', '<path d="M8 27c-6 0-6-5-4-10 2-4 2-7 1-10-1-5 7-5 6 0-1 3-1 6 1 10 2 5 2 10-4 10ZM24 27c-6 0-6-5-4-10 2-4 2-7 1-10-1-5 7-5 6 0-1 3-1 6 1 10 2 5 2 10-4 10ZM6 11h4M22 11h4"/>'],
  trick: ['トリック', '<circle r="4" cx="23" cy="26"/><path d="M7 25c14-9-6-15 9-20h8l-4 4m4-4-4-3M17 19l2-8h4l2 8zm-1 0h10M17 16h7"/>'],
  tour: ['ツアー', '<path d="M8 4h16c0 10-2 15-8 15S8 14 8 4ZM7 7H3c0 5 3 8 7 8m15-8h4c0 5-3 8-7 8m-6 4v7m-7 2h14m-11-3h8"/><path d="m16 8 1 2 2 .3-1.5 1.6.3 2-1.8-1-1.8 1 .3-2-1.5-1.6 2-.3Z"/>'],
};
export const quick = '<div id="clubQuick" role="group" aria-label="クラブ競技を選ぶ">'+
  Object.entries(icons).map(([id,[label,art]])=>'<button type="button" data-club="'+id+'" aria-pressed="false">'+
    '<svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" '+
    'stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">'+art+'</svg>'+label+'</button>').join('')+
  '</div>';
