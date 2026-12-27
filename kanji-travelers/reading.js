// The answer is mirrored in the stage. The lower output is the sole live
// region, so screen readers announce a keystroke only once.
export function createReading(row, manual) {
  let animations = []
  let edge = 0.4
  function stop() {
    for (const { animation } of animations) animation.cancel()
    animations = []
  }
  function animate(node, frames, duration, t) {
    const animation = node.animate(frames, { duration, easing: 'cubic-bezier(.18,.72,.27,1)' })
    if (manual) {
      animation.pause()
      animation.currentTime = 0
    }
    animations.push({ animation, t, duration })
  }
  function move(bottom) {
    edge = bottom
    if (row.childElementCount) row.style.transform = 'translate3d(-50%,' + (edge + 0.018) * 100 + 'cqh,0)'
  }
  function set(input, pending, t, origin, instant) {
    const text = input + pending
    if (row.textContent === text && !row.hidden) return
    const children = row.children
    const from = !instant && text ? Array.from(children, (n) => n.getBoundingClientRect()) : []
    const previous = row.textContent
    stop()
    row.hidden = false
    while (children.length > text.length) row.lastChild.remove()
    if (!text) return
    for (let i = 0; i < text.length; i++) {
      if (!children[i]) row.append(document.createElement('span'))
      const node = children[i]
      node.classList.toggle('pending', i >= input.length)
      if (node.textContent !== text[i]) node.textContent = text[i]
    }
    row.style.fontSize = 'min(7.2cqh,8.6cqw,' + 79 / text.length + 'cqw)'
    move(edge)
    if (instant) return
    // Snapshot all settled positions in one layout pass. Retarget from the
    // actual on-screen position even when typing faster than the animation.
    const cells = Array.from(children, (n) => n.getBoundingClientRect())
    const source = origin?.getBoundingClientRect()
    const stage = row.parentElement.getBoundingClientRect()
    cells.forEach((cell, i) => {
      const node = children[i]
      const x = cell.x + cell.width / 2,
        y = cell.y + cell.height / 2
      const start = from[i]
      if (start && previous[i] === text[i]) {
        const dx = start.x + start.width / 2 - x,
          dy = start.y + start.height / 2 - y
        animate(
          node,
          [
            { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + start.height / cell.height + ')' },
            { transform: 'none' },
          ],
          125,
          t,
        )
      } else {
        // Enter from the pressed key's direction, staying within the viewport
        // in portrait and in the side-by-side desktop layout.
        const dx = source && !start ? source.x + source.width / 2 - x : 0
        const dy = source && !start ? source.y + source.height / 2 - y : cell.height * (start ? 0.35 : 3.3)
        const travel = Math.min(
          1,
          (stage.height * 0.46) / Math.hypot(dx, dy),
          (stage.bottom - y - cell.height / 2) / Math.max(1, dy),
          (stage.right - x - cell.width / 2) / Math.max(1, dx),
          (x - stage.left - cell.width / 2) / Math.max(1, -dx),
        )
        animate(
          node,
          [
            { transform: 'translate(' + dx * travel + 'px,' + dy * travel + 'px) scale(.64)', opacity: 0.54 },
            { transform: 'translateY(-.045em) scale(1.16)', opacity: 1, color: '#9effff', offset: 0.78 },
            { transform: 'none', opacity: 1, color: '#fff' },
          ],
          start ? 125 : 185,
          t,
        )
      }
    })
  }
  return {
    set,
    update(bottom, time) {
      move(bottom)
      if (manual)
        for (const { animation, t, duration } of animations)
          animation.currentTime = Math.min(duration, time - t)
    },
    pause(flag, gentle) {
      if (gentle) stop()
      if (!manual)
        for (const { animation } of animations)
          if (animation.playState !== 'finished') flag ? animation.pause() : animation.play()
    },
    // An immediate GO uses the completed formation, with one shared launch time.
    launch() {
      stop()
      const cells = Array.from(row.children, (n) => n.getBoundingClientRect())
      row.hidden = true
      return cells
    },
    clear() {
      stop()
      row.replaceChildren()
      row.hidden = false
    },
  }
}
