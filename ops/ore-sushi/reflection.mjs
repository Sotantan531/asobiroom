// Author the softboxes, warm dark cabinetry and a row of paper lamps.
// Render all roughness levels just once, offline, instead of at each startup.
import * as T from '../../billiards/vendor/three.module.min.js'
export function bake() {
  const w = 512,
    h = 256,
    hdr = new Uint16Array(w * h * 4)
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const u = i / w,
        v = j / h,
        k = (j * w + i) * 4
      let l = v < 0.44 ? 0.07 : v < 0.55 ? 0.24 : v < 0.7 ? 0.09 : 0.31
      l *= 0.82 + 0.18 * Math.cos(72 * u)
      if (v > 0.49 && v < 0.54 && i % 128 < 89) l = 1.1
      if (v > 0.64 && v < 0.69 && i % 102 < 47) l = 3
      if (v > 0.74 && v < 0.8 && i % 80 < 13) l = 13
      if (v > 0.84 && v < 0.9 && i % 171 < 80) l = 5
      hdr[k] = T.DataUtils.toHalfFloat(l)
      hdr[k + 1] = T.DataUtils.toHalfFloat(l * (l > 2 ? 0.95 : 0.76))
      hdr[k + 2] = T.DataUtils.toHalfFloat(l * (l > 2 ? 0.9 : 0.59))
      hdr[k + 3] = T.DataUtils.toHalfFloat(1)
    }
  const map = new T.DataTexture(hdr, w, h, T.RGBAFormat, T.HalfFloatType)
  map.mapping = T.EquirectangularReflectionMapping
  map.needsUpdate = true

  const renderer = new T.WebGLRenderer()
  const pmrem = new T.PMREMGenerator(renderer)
  const target = pmrem.fromEquirectangular(map)
  const out = document.createElement('canvas')
  out.width = target.width
  out.height = target.height
  const ctx = out.getContext('2d')
  const image = ctx.createImageData(out.width, out.height)
  const raw = new Uint16Array(image.data.length)
  renderer.readRenderTargetPixels(target, 0, 0, out.width, out.height, raw)
  for (let i = 0; i < raw.length; i++) {
    const v = T.DataUtils.fromHalfFloat(raw[i])
    image.data[i] = i % 4 === 3 ? 255 : Math.round(Math.sqrt(Math.max(0, v)) * 64)
  }
  if (Math.max(...image.data.subarray(0, 65536).filter((_, i) => i % 4 === 0)) < 12)
    throw Error('empty room probe')
  ctx.putImageData(image, 0, 0)
  target.dispose()
  pmrem.dispose()
  map.dispose()
  renderer.dispose()
  return out.toDataURL()
}
