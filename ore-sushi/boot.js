import { DefaultLoadingManager as loading } from '../billiards/vendor/three.module.min.js'
const assets = new Promise((resolve, reject) => {
  loading.onProgress = (_, count, total) => {
    document.querySelector('#loading progress').value = count / total
  }
  loading.onLoad = resolve
  loading.onError = (url) => {
    if (!/\/(dining|indirect)\.webp$/.test(url)) reject(new Error('Asset unavailable: ' + url))
  }
})
try {
  loading.itemStart('init')
  const game = await import('./main.js')
  loading.itemEnd('init')
  await assets
  game.ready()
} catch (error) {
  console.error(error)
  document.querySelector('#loading').hidden = false
  document.querySelector('#loading progress').hidden = true
  document.querySelector('#loading p').textContent =
    '読み込めませんでした。WebGL 2 対応のブラウザで再読み込みしてください。'
  const retry = document.createElement('button')
  retry.textContent = '再読み込み'
  retry.onclick = () => location.reload()
  document.querySelector('#loading').append(retry)
}
