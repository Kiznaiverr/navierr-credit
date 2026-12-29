import { create } from 'qrcode'
import payload from '../assets/qris.json'

const matrix = create(payload, { errorCorrectionLevel: 'M' }).modules
const quiet = 4
const scale = 12

function hslToRgb(hue: number, saturation: number, lightness: number): [number, number, number] {
  const s = saturation / 100
  const l = lightness / 100
  const a = s * Math.min(l, 1 - l)
  const component = (n: number) => {
    const k = (n + hue / 30) % 12
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
  }
  return [component(0), component(8), component(4)]
}

function luminance(rgb: [number, number, number]): number {
  const linear = rgb.map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
}

export function qrisColors(color: string) {
  const hex = /^#([\da-f]{6})$/i.exec(color)
  const rgb = hex ? [0, 2, 4].map(i => parseInt(hex[1].slice(i, i + 2), 16) / 255) : [0, 0, 0]
  const max = Math.max(...rgb)
  const min = Math.min(...rgb)
  const delta = max - min
  const lightness = (max + min) / 2
  const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1))
  let hue = 0
  if (delta) {
    if (max === rgb[0]) hue = ((rgb[1] - rgb[2]) / delta) % 6
    else if (max === rgb[1]) hue = (rgb[2] - rgb[0]) / delta + 2
    else hue = (rgb[0] - rgb[1]) / delta + 4
    hue = (hue * 60 + 360) % 360
  }
  const cardSaturation = saturation < 0.1 ? 8 : 45
  const inkSaturation = saturation < 0.1 ? 8 : 55
  const background = luminance(hslToRgb(hue, cardSaturation, 94))
  const ink = (start: number, minimum: number) => {
    let l = start
    while ((background + 0.05) / (luminance(hslToRgb(hue, inkSaturation, l)) + 0.05) < minimum && l > 0) l -= 0.1
    return `hsl(${hue} ${inkSaturation}% ${l}%)`
  }
  return {
    background: `hsl(${hue} ${cardSaturation}% 94%)`, data: ink(20, 10), finder: ink(34, 6),
    pill: `hsl(${hue} ${saturation < 0.1 ? 8 : 30}% 21%)`,
    accent: `hsl(${hue} ${saturation < 0.1 ? 8 : 60}% 76%)`,
    muted: `hsl(${hue} ${saturation < 0.1 ? 8 : 18}% 75%)`,
  }
}

export function renderQris(color: string): HTMLCanvasElement {
  const colors = qrisColors(color)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = (matrix.size + quiet * 2) * scale
  const ctx = canvas.getContext('2d')!
  ctx.scale(scale, scale)
  ctx.fillStyle = colors.background
  ctx.fillRect(0, 0, matrix.size + quiet * 2, matrix.size + quiet * 2)
  ctx.translate(quiet, quiet)
  const dark = (x: number, y: number) => x >= 0 && y >= 0 && x < matrix.size && y < matrix.size && !!matrix.data[y * matrix.size + x]
  const finder = (x: number, y: number) => (x < 7 && y < 7) || (x >= matrix.size - 7 && y < 7) || (x < 7 && y >= matrix.size - 7)
  ctx.fillStyle = colors.data
  for (let y = 0; y < matrix.size; y++) {
    for (let x = 0; x < matrix.size; x++) {
      if (!dark(x, y) || finder(x, y)) continue
      ctx.beginPath()
      ctx.arc(x + 0.5, y + 0.5, 0.45, 0, Math.PI * 2)
      ctx.fill()
      if (dark(x + 1, y) && !finder(x + 1, y)) ctx.fillRect(x + 0.5, y + 0.05, 1, 0.9)
      if (dark(x, y + 1) && !finder(x, y + 1)) ctx.fillRect(x + 0.05, y + 0.5, 0.9, 1)
    }
  }
  for (const [x, y] of [[0, 0], [matrix.size - 7, 0], [0, matrix.size - 7]]) {
    ctx.fillStyle = colors.finder
    ctx.beginPath(); ctx.roundRect(x, y, 7, 7, 2); ctx.fill()
    ctx.fillStyle = colors.background
    ctx.beginPath(); ctx.roundRect(x + 1, y + 1, 5, 5, 1.2); ctx.fill()
    ctx.fillStyle = colors.data
    ctx.beginPath(); ctx.roundRect(x + 2, y + 2, 3, 3, 0.9); ctx.fill()
  }
  return canvas
}
