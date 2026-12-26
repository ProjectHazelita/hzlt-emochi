import { unzlibSync, zlibSync } from './vendor/fflate.js'

/** 一帧：缩放后的 RGBA 像素和这一帧停留的毫秒数。 */
export type Frame = { rgba: Uint8Array; delay: number }

type Control = { w: number; h: number; x: number; y: number; delay: number; dispose: number; blend: number; parts: Uint8Array[] }

const u32 = (d: Uint8Array, i: number) => ((d[i]! << 24) | (d[i + 1]! << 16) | (d[i + 2]! << 8) | d[i + 3]!) >>> 0
const u16 = (d: Uint8Array, i: number) => (d[i]! << 8) | d[i + 1]!

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}

/** PNG 的逐行反滤波（类型 0–4），返回去掉滤波字节后的原始行数据。 */
function unfilter(data: Uint8Array, w: number, h: number, bpp: number): Uint8Array {
  const stride = w * bpp
  const out = new Uint8Array(stride * h)
  for (let y = 0; y < h; y++) {
    const type = data[y * (stride + 1)]!
    const src = y * (stride + 1) + 1
    const row = y * stride
    for (let x = 0; x < stride; x++) {
      const raw = data[src + x]!
      const a = x >= bpp ? out[row + x - bpp]! : 0
      const b = y > 0 ? out[row - stride + x]! : 0
      const c = x >= bpp && y > 0 ? out[row - stride + x - bpp]! : 0
      let v = raw
      if (type === 1) v = raw + a
      else if (type === 2) v = raw + b
      else if (type === 3) v = raw + ((a + b) >> 1)
      else if (type === 4) {
        const p = a + b - c
        const pa = Math.abs(p - a)
        const pb = Math.abs(p - b)
        const pc = Math.abs(p - c)
        v = raw + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)
      }
      out[row + x] = v & 0xff
    }
  }
  return out
}

/**
 * 解出 APNG 的每一帧，合成到整张画布后缩到 size×size。
 * 只支持 8 位的调色板、RGB、RGBA 三种（QQ 表情都是调色板），其他格式抛错。
 * 不给 size 就保持原尺寸，帧的宽高见 apngWidth。
 */
export function decodeApng(png: Uint8Array, size?: number): Frame[] {
  let i = 8
  let W = 0
  let H = 0
  let colorType = 0
  let palette: Uint8Array = new Uint8Array(0)
  let alpha: Uint8Array = new Uint8Array(0)
  const frames: Control[] = []
  while (i + 8 <= png.length) {
    const len = u32(png, i)
    const type = String.fromCharCode(png[i + 4]!, png[i + 5]!, png[i + 6]!, png[i + 7]!)
    const body = png.subarray(i + 8, i + 8 + len)
    if (type === 'IHDR') {
      W = u32(body, 0)
      H = u32(body, 4)
      colorType = body[9]!
      if (body[8] !== 8 || body[12] !== 0 || ![2, 3, 6].includes(colorType)) throw new Error('unsupported PNG format')
    } else if (type === 'PLTE') palette = body
    else if (type === 'tRNS') alpha = body
    else if (type === 'fcTL') {
      const num = u16(body, 20)
      const den = u16(body, 22) || 100
      frames.push({ w: u32(body, 4), h: u32(body, 8), x: u32(body, 12), y: u32(body, 16), delay: Math.max(20, (num / den) * 1000), dispose: body[24]!, blend: body[25]!, parts: [] })
    } else if (type === 'IDAT') frames.at(-1)?.parts.push(body)
    else if (type === 'fdAT') frames.at(-1)?.parts.push(body.subarray(4))
    else if (type === 'IEND') break
    i += 12 + len
  }
  if (frames.length === 0) throw new Error('not an animated PNG')
  const bpp = colorType === 3 ? 1 : colorType === 2 ? 3 : 4

  const canvas = new Uint8Array(W * H * 4)
  const out: Frame[] = []
  for (const f of frames) {
    const px = unfilter(unzlibSync(concat(f.parts)), f.w, f.h, bpp)
    const saved = f.dispose === 2 ? canvas.slice() : undefined
    for (let y = 0; y < f.h; y++) {
      for (let x = 0; x < f.w; x++) {
        const s = (y * f.w + x) * bpp
        let r: number, g: number, b: number, a: number
        if (colorType === 3) {
          const k = px[s]!
          r = palette[k * 3]!
          g = palette[k * 3 + 1]!
          b = palette[k * 3 + 2]!
          a = k < alpha.length ? alpha[k]! : 255
        } else {
          r = px[s]!
          g = px[s + 1]!
          b = px[s + 2]!
          a = colorType === 6 ? px[s + 3]! : 255
        }
        const d = ((f.y + y) * W + f.x + x) * 4
        if (f.blend === 0 || a === 255) {
          canvas[d] = r
          canvas[d + 1] = g
          canvas[d + 2] = b
          canvas[d + 3] = a
        } else if (a > 0) {
          // APNG_BLEND_OP_OVER：源图叠在已有画面上。
          const da = canvas[d + 3]! / 255
          const sa = a / 255
          const oa = sa + da * (1 - sa)
          for (let c = 0; c < 3; c++) {
            const sc = [r, g, b][c]!
            canvas[d + c] = Math.round((sc * sa + canvas[d + c]! * da * (1 - sa)) / oa)
          }
          canvas[d + 3] = Math.round(oa * 255)
        }
      }
    }
    out.push({ rgba: size === undefined ? canvas.slice() : shrink(canvas, W, H, size), delay: f.delay })
    if (f.dispose === 1) {
      for (let y = 0; y < f.h; y++) canvas.fill(0, ((f.y + y) * W + f.x) * 4, ((f.y + y) * W + f.x + f.w) * 4)
    } else if (saved) canvas.set(saved)
  }
  return out
}

/** 按面积平均缩小，先乘上透明度再平均，避免透明边缘发黑。 */
function shrink(src: Uint8Array, W: number, H: number, size: number): Uint8Array {
  const out = new Uint8Array(size * size * 4)
  for (let oy = 0; oy < size; oy++) {
    const y0 = Math.floor((oy * H) / size)
    const y1 = Math.max(y0 + 1, Math.floor(((oy + 1) * H) / size))
    for (let ox = 0; ox < size; ox++) {
      const x0 = Math.floor((ox * W) / size)
      const x1 = Math.max(x0 + 1, Math.floor(((ox + 1) * W) / size))
      let r = 0, g = 0, b = 0, a = 0, n = 0
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const s = (y * W + x) * 4
          const al = src[s + 3]!
          r += src[s]! * al
          g += src[s + 1]! * al
          b += src[s + 2]! * al
          a += al
          n++
        }
      }
      const d = (oy * size + ox) * 4
      if (a > 0) {
        out[d] = Math.round(r / a)
        out[d + 1] = Math.round(g / a)
        out[d + 2] = Math.round(b / a)
      }
      out[d + 3] = Math.round(a / n)
    }
  }
  return out
}

const CRC = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff
  for (const b of bytes) c = CRC[(c ^ b) & 0xff]! ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type: string, body: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + body.length)
  const view = new DataView(out.buffer)
  view.setUint32(0, body.length)
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i)
  out.set(body, 8)
  view.setUint32(8 + body.length, crc32(out.subarray(4, 8 + body.length)))
  return out
}

/** 把 RGBA 像素编码成一张普通 PNG（不滤波，zlib 压缩）。 */
export function encodePng(rgba: Uint8Array, width: number, height: number): Uint8Array {
  const raw = new Uint8Array((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) raw.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), y * (width * 4 + 1) + 1)
  const header = new Uint8Array(13)
  const view = new DataView(header.buffer)
  view.setUint32(0, width)
  view.setUint32(4, height)
  header.set([8, 6, 0, 0, 0], 8)
  return concat([
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', zlibSync(raw)),
    chunk('IEND', new Uint8Array(0)),
  ])
}

/** 帧太多时均匀抽帧，被跳过的帧时长并进保留的帧，总时长不变。 */
export function thin(frames: Frame[], max: number): Frame[] {
  if (frames.length <= max) return frames
  const out: Frame[] = []
  for (let k = 0; k < max; k++) {
    const from = Math.floor((k * frames.length) / max)
    const to = Math.floor(((k + 1) * frames.length) / max)
    const delay = frames.slice(from, to).reduce((n, f) => n + f.delay, 0)
    out.push({ rgba: frames[from]!.rgba, delay })
  }
  return out
}

/** 所有帧竖着排成一列的雪碧图 PNG。 */
export function strip(frames: Frame[], size: number): Uint8Array {
  const rgba = new Uint8Array(size * size * 4 * frames.length)
  frames.forEach((f, i) => rgba.set(f.rgba, i * size * size * 4))
  return encodePng(rgba, size, size * frames.length)
}

/** APNG 画布的宽度（QQ 表情都是正方形）。 */
export function apngWidth(png: Uint8Array): number {
  return u32(png, 16)
}

/**
 * 原尺寸的帧按最近邻缩到 size，竖排成一列，存成调色板 PNG。
 * 最近邻不产生新颜色，原图是调色板格式，所以通常不超过 256 色，体积约为 RGBA 的四分之一。
 * 超过 256 色时返回 undefined，调用方改用 RGBA 的 strip。
 */
export function indexedStrip(frames: Frame[], width: number, size: number): Uint8Array | undefined {
  const colors = new Map<number, number>()
  const palette: number[] = []
  const H = size * frames.length
  const raw = new Uint8Array((size + 1) * H)
  for (let i = 0; i < frames.length; i++) {
    const rgba = frames[i]!.rgba
    for (let y = 0; y < size; y++) {
      const sy = Math.floor(((y + 0.5) * width) / size)
      for (let x = 0; x < size; x++) {
        const s = (sy * width + Math.floor(((x + 0.5) * width) / size)) * 4
        const a = rgba[s + 3]!
        const key = a === 0 ? 0 : ((rgba[s]! << 24) | (rgba[s + 1]! << 16) | (rgba[s + 2]! << 8) | a) >>> 0
        let k = colors.get(key)
        if (k === undefined) {
          k = colors.size
          if (k > 255) return undefined
          colors.set(key, k)
          palette.push(a === 0 ? 0 : key)
        }
        raw[(i * size + y) * (size + 1) + 1 + x] = k
      }
    }
  }
  const plte = new Uint8Array(palette.length * 3)
  const trns = new Uint8Array(palette.length)
  palette.forEach((c, k) => {
    plte[k * 3] = c >>> 24
    plte[k * 3 + 1] = (c >>> 16) & 255
    plte[k * 3 + 2] = (c >>> 8) & 255
    trns[k] = c & 255
  })
  const header = new Uint8Array(13)
  const view = new DataView(header.buffer)
  view.setUint32(0, size)
  view.setUint32(4, H)
  header.set([8, 3, 0, 0, 0], 8)
  return concat([
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('PLTE', plte),
    chunk('tRNS', trns),
    chunk('IDAT', zlibSync(raw, { level: 9 })),
    chunk('IEND', new Uint8Array(0)),
  ])
}
