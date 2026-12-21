// The grid, not the label, sets the hit area. Measure only when the board
// changes. Longer notes stay available in the verdict and post-game review.
(() => {
  const grid = document.getElementById('choices');
  function fit() {
    const tiles = Array.from(grid.querySelectorAll('.tile'));
    if (!tiles.length) return;
    for (const tile of tiles) {
      tile.classList.remove('compact');
      tile.style.removeProperty('--word-size');
    }
    const style = getComputedStyle(tiles[0]);
    const base = Math.floor(parseFloat(style.fontSize));
    const x = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    const y = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const gap = parseFloat(style.rowGap);
    const boxes = tiles.map(tile => {
      const word = tile.querySelector('.word'), note = tile.querySelector('.note');
      return {
        tile, word, width: tile.clientWidth - x, height: tile.clientHeight - y,
        text: word.offsetHeight, note: note.offsetHeight
      };
    });
    for (const {tile, word, width, height, text, note} of boxes) {
      if (note && text + note + gap + 1 > height) tile.classList.add('compact');
      if (text <= height && word.scrollWidth <= width + 1) continue;
      let lo = 10, hi = base;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        tile.style.setProperty('--word-size', mid + 'px');
        if (word.scrollWidth > width + 1 || word.offsetHeight > height) hi = mid - 1;
        else lo = mid;
      }
      tile.style.setProperty('--word-size', lo + 'px');
    }
  }
  new ResizeObserver(fit).observe(grid);
  new MutationObserver(fit).observe(grid, {subtree:true, childList:true});
  document.fonts?.ready.then(fit);
})();
