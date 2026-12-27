// All labels, including previous local records, are plain text.
export const $ = (selector) => document.querySelector(selector)
export function label(node, tag, text, cls) {
  const el = document.createElement(tag)
  if (text != null) el.textContent = text
  if (cls) el.className = cls
  node.append(el)
  return el
}
export function command(node, text, click, cls) {
  const el = label(node, 'button', text, cls)
  el.type = 'button'
  el.onclick = click
  return el
}
export function choice(node, desc, entries, value, select) {
  const el = label(node, 'select')
  el.setAttribute('aria-label', desc)
  for (const [key, text] of entries) el.add(new Option(text, String(key)))
  el.value = String(value)
  el.onchange = () => select(el.value)
  return el
}
export function metric(node, k, v) {
  const block = label(node, 'div')
  label(block, 'small', k)
  label(block, 'b', v)
}
export function cap(seconds) {
  return (seconds / 1000).toFixed(2) + '秒'
}
export function keymap(node, groups) {
  const row = label(node, 'div', null, 'kana-map')
  for (const { kana, buttons } of groups) {
    const col = label(row, 'div')
    label(col, 'b', kana)
    const sequence = label(col, 'span')
    for (const key of buttons) label(sequence, 'kbd', key)
  }
  return row
}
