import { icon } from './art';

// Individual baseline offsets, bevels and a compass in place of the O.
export function logo() {
  const row = (text: string, widths: number[], base: number, y: number, gradient: string) => {
    const sum = widths.reduce((a, b) => a + b, 0);
    let x = 400 - sum / 2;
    const letters = Array.from(text, (letter, i) => {
      const px = x + widths[i] * 0.5;
      const u = (px - 400) / (sum * 0.5);
      x += widths[i];
      return { px, py: y + u * u * 27, tilt: u * 9, letter };
    });
    const layers = [
      ['#04192f', '#041932', 39, 15],
      ['#ffc02b', '#ffd143', 28, 12],
      ['#612308', '#642605', 19, 13],
      ['#002a45', '#062342', 16, 4],
      ['#fff9bc', '#fffbd9', 8, -1],
      ['url(#' + gradient + ')', '#ffe067', 0, 0],
    ];
    return layers
      .map(
        ([fill, edge, size, drop], j) =>
          '<g fill="' +
          fill +
          '" stroke-linejoin="round" stroke="' +
          edge +
          '" stroke-width="' +
          size +
          '" transform="translate(0 ' +
          drop +
          ')">' +
          letters
            .map(({ px, py, tilt, letter }) =>
              letter === 'O'
                ? j === 5
                  ? '<use width="153" height="153" href="#i-compass" x="' +
                    (px - 76) +
                    '" y="' +
                    (py - 133) +
                    '" transform="rotate(12 ' +
                    px +
                    ' ' +
                    (py - 62) +
                    ')"/>'
                  : ''
                : '<text x="0" y="0" transform="translate(' +
                  px +
                  ' ' +
                  py +
                  ') rotate(' +
                  tilt +
                  ')" font-size="' +
                  base +
                  '" text-anchor="middle">' +
                  letter +
                  '</text>',
            )
            .join('') +
          '</g>',
      )
      .join('');
  };
  return (
    '<h1 class="islandLogo" aria-label="ASOBI ISLAND　冒険島すごろく"><svg viewBox="0 0 800 399" role="img" aria-hidden="true">' +
    '<defs><linearGradient x2="0" y2="100%" id="solar"><stop stop-color="#fffdc2"/><stop offset=".23" stop-color="#fff76a"/><stop offset=".56" stop-color="#ffd319"/><stop offset=".61" stop-color="#ffb315"/><stop offset="1" stop-color="#ff7612"/></linearGradient><linearGradient x2="0" y2="100%" id="tide"><stop stop-color="#ddffff"/><stop offset=".17" stop-color="#86fff6"/><stop offset=".56" stop-color="#10e5de"/><stop offset=".6" stop-color="#01c0e6"/><stop offset="1" stop-color="#1b77dd"/></linearGradient></defs>' +
    '<use href="#i-plant" width="175" height="175" x="15" y="58" transform="rotate(-31 102 145)"/><use href="#i-plant" width="175" height="175" x="609" y="42" transform="rotate(36 687 125)"/>' +
    row('ASOBI', [139, 118, 127, 150, 65], 187, 144, 'solar') +
    row('ISLAND', [55, 110, 102, 131, 139, 131], 164, 271, 'tide') +
    '<g transform="rotate(-3 400 340)"><path d="M94 321 219 314 581 303 716 294 678 332 717 374 570 369 203 392 90 392 127 353Z" fill="#ad1223" stroke="#072340" stroke-linejoin="round" stroke-width="9"/>' +
    '<path d="M163 311 Q410 278 637 311L626 377Q396 355 174 377Z" fill="url(#g-red)" stroke="#072340" stroke-width="13" stroke-linejoin="round"/>' +
    '<path d="M164 311 Q412 278 637 311L626 377Q396 355 174 377Z" fill="none" stroke="#ffd659" stroke-width="5"/>' +
    '<text x="401" y="353" text-anchor="middle" fill="#fff7d7" stroke="#7d190b" stroke-width="6" paint-order="stroke" font-size="49" letter-spacing="3">冒険島すごろく</text></g>' +
    '<use href="#i-flower" x="88" y="293" width="92" height="92"/><use href="#i-star" x="641" y="253" width="86" height="86"/>' +
    '</svg>' +
    icon('star', 'twinkle') +
    '</h1>'
  );
}
