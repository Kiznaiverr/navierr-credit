import { layout } from '../layout'
import { qrisColors, renderQris } from './qris'
import type { Profile, Release } from '../types'

export interface RenderAssets {
  logo: CanvasImageSource
  mangaDex: CanvasImageSource
  cover: CanvasImageSource | null
  art: CanvasImageSource | null
}

type Box = { x: number; y: number; width: number; height: number }

function coverImage(ctx: CanvasRenderingContext2D, image: CanvasImageSource, box: Box, zoom = 1, x = 0, y = 0) {
  const size = image as { width: number; height: number }
  const scale = Math.max(box.width / size.width, box.height / size.height) * zoom
  const width = size.width * scale
  const height = size.height * scale
  ctx.drawImage(image, box.x + (box.width - width) / 2 + x, box.y + (box.height - height) / 2 + y, width, height)
}

function wrapTitle(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.match(/\S+/gu) ?? []) {
    const joined = line ? `${line} ${word}` : word
    if (ctx.measureText(joined).width <= width) {
      line = joined
      continue
    }
    if (line) lines.push(line)
    line = ''
    for (const character of word) {
      if (line && ctx.measureText(line + character).width > width) {
        lines.push(line)
        line = ''
      }
      line += character
    }
  }
  if (line) lines.push(line)
  return lines
}

function fitTitle(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  let lines: string[] = []
  for (let size = layout.typography.title; size >= 10; size--) {
    ctx.font = `600 ${size}px Fredoka`
    lines = wrapTitle(ctx, text, width)
    if (lines.length <= 3 && lines.every(line => ctx.measureText(line).width <= width)) return lines
  }
  lines = lines.slice(0, 3)
  const last = Array.from(lines[2] ?? '')
  while (last.length && ctx.measureText(`${last.join('')}…`).width > width) last.pop()
  lines[2] = `${last.join('').trimEnd()}…`
  return lines
}

function adaptiveTextColor(ctx: CanvasRenderingContext2D, x: number, baseline: number, width: number, height: number): { fill: string; outline: string; shadow: string } {
  const sample = document.createElement('canvas')
  sample.width = 32; sample.height = 8
  const s = sample.getContext('2d', { willReadFrequently: true })!
  const scale = layout.canvas.width / layout.canvas.designWidth
  s.drawImage(ctx.canvas, x * scale, (baseline - height) * scale, Math.max(width * scale, 1), height * scale, 0, 0, sample.width, sample.height)
  const pixels = s.getImageData(0, 0, sample.width, sample.height).data
  let luminance = 0
  for (let i = 0; i < pixels.length; i += 4) {
    const linear = [pixels[i], pixels[i + 1], pixels[i + 2]].map(value => {
      const c = value / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    luminance += 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
  }
  luminance /= pixels.length / 4
  return luminance > 0.179
    ? { fill: '#111111', outline: 'rgba(255,255,255,0.95)', shadow: 'rgba(255,255,255,0.6)' }
    : { fill: '#ffffff', outline: 'rgba(0,0,0,0.95)', shadow: 'rgba(0,0,0,0.65)' }
}

const paletteCache = new WeakMap<object, string[]>()

export function artworkPalette(image: CanvasImageSource | null): string[] {
  if (!image) return [layout.colors.background]
  const cached = paletteCache.get(image)
  if (cached) return cached
  try {
    const sample = document.createElement('canvas')
    sample.width = 64; sample.height = 64
    const context = sample.getContext('2d', { willReadFrequently: true })
    if (!context) return [layout.colors.background]
    context.drawImage(image, 0, 0, 64, 64)
    const pixels = context.getImageData(0, 0, 64, 64).data
    const bins = new Map<string, { count: number; r: number; g: number; b: number }>()
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] < 128) continue
      const key = [pixels[i], pixels[i + 1], pixels[i + 2]].map(v => Math.floor(v / 48)).join(',')
      const bin = bins.get(key) ?? { count: 0, r: 0, g: 0, b: 0 }
      bin.count++; bin.r += pixels[i]; bin.g += pixels[i + 1]; bin.b += pixels[i + 2]
      bins.set(key, bin)
    }
    const chosen: number[][] = []
    for (const bin of [...bins.values()].sort((a, b) => b.count - a.count)) {
      const rgb = [bin.r, bin.g, bin.b].map(v => Math.round(v / bin.count))
      if (chosen.every(other => Math.hypot(...rgb.map((v, i) => v - other[i])) >= 55)) chosen.push(rgb)
      if (chosen.length === 6) break
    }
    const colors = chosen.map(rgb => `#${rgb.map(v => v.toString(16).padStart(2, '0')).join('')}`)
    if (!colors.length) colors.push(layout.colors.background)
    paletteCache.set(image, colors)
    return colors
  } catch { return [layout.colors.background] }
}

function panelColor(color: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return layout.colors.background
  const channels = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16))
  const factor = Math.min(1, 48 / Math.max(...channels, 1))
  return `rgb(${channels.map(value => Math.round(value * factor)).join(', ')})`
}

export function render(ctx: CanvasRenderingContext2D, profile: Profile, release: Release, assets: RenderAssets) {
  const { canvas, colors, typography: t } = layout
  ctx.save()
  ctx.scale(canvas.width / canvas.designWidth, canvas.width / canvas.designWidth)
  ctx.fillStyle = colors.background
  ctx.fillRect(0, 0, canvas.designWidth, canvas.designHeight)
  const artWidth = layout.artPanel.width
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, artWidth, canvas.designHeight)
  ctx.clip()
  if (assets.art) {
    const box = { x: 0, y: 0, width: artWidth, height: canvas.designHeight }
    coverImage(ctx, assets.art, box, release.artPosition.zoom, release.artPosition.x, release.artPosition.y)
  }
  const bottomShade = ctx.createLinearGradient(0, 315, 0, canvas.designHeight)
  bottomShade.addColorStop(0, 'rgba(8, 12, 18, 0)')
  bottomShade.addColorStop(1, 'rgba(8, 12, 18, 0.75)')
  ctx.fillStyle = bottomShade
  ctx.fillRect(0, 315, artWidth, canvas.designHeight - 315)
  ctx.restore()

  const panelPath = (offset: number) => {
    ctx.beginPath()
    ctx.moveTo(artWidth - 25 + offset, 0)
    ctx.bezierCurveTo(artWidth - 85 + offset, 95, artWidth - 85 + offset, 145, artWidth - 35 + offset, 222)
    ctx.bezierCurveTo(artWidth + 10 + offset, 295, artWidth - 25 + offset, 330, artWidth - 55 + offset, 390)
    ctx.bezierCurveTo(artWidth - 75 + offset, 430, artWidth - 65 + offset, 465, artWidth - 45 + offset, canvas.designHeight)
    ctx.lineTo(canvas.designWidth, canvas.designHeight)
    ctx.lineTo(canvas.designWidth, 0)
    ctx.closePath()
  }
  const base = panelColor(release.paletteColor ?? artworkPalette(assets.art)[0])
  ctx.save()
  panelPath(-14)
  ctx.fillStyle = base
  ctx.fill()
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)'
  ctx.fill()
  panelPath(0)
  ctx.fillStyle = base
  ctx.fill()
  ctx.clip()

  // Translucent layers retain the sampled artwork hue while keeping text contrast high.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)'
  ctx.beginPath()
  ctx.moveTo(610, 0)
  ctx.bezierCurveTo(540, 90, 800, 145, 800, 255)
  ctx.lineTo(800, 0)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)'
  ctx.beginPath()
  ctx.moveTo(800, 210)
  ctx.bezierCurveTo(700, 250, 720, 330, 555, 390)
  ctx.bezierCurveTo(515, 415, 555, 470, 590, canvas.designHeight)
  ctx.lineTo(800, canvas.designHeight)
  ctx.closePath()
  ctx.fill()

  const motifs = [
    { x: 544, y: 71, size: 7, angle: 0.45 },
    { x: 551, y: 101, size: 10, angle: 0.15 },
    { x: 539, y: 145, size: 5, angle: 0.8 },
    { x: 550, y: 222, size: 8, angle: 0.35 },
    { x: 540, y: 257, size: 5, angle: 1.2 },
    { x: 551, y: 325, size: 9, angle: 0.5 },
    { x: 538, y: 369, size: 6, angle: 0.8 },
    { x: 551, y: 414, size: 5, angle: 0.2 },
    { x: 782, y: 38, size: 9, angle: 0.3 },
    { x: 780, y: 67, size: 5, angle: 0.8 },
    { x: 785, y: 137, size: 7, angle: 0.4 },
    { x: 780, y: 190, size: 10, angle: 0.2 },
    { x: 785, y: 231, size: 5, angle: 1.1 },
    { x: 782, y: 305, size: 8, angle: 0.6 },
    { x: 784, y: 354, size: 5, angle: 1.3 },
    { x: 781, y: 423, size: 9, angle: 0.3 },
    { x: 785, y: 465, size: 6, angle: 0.7 },
  ]
  motifs.forEach(({ x, y, size, angle }, i) => {
    ctx.save()
    ctx.translate(x, y); ctx.rotate(angle)
    ctx.strokeStyle = i % 4 === 1 ? 'rgba(255, 255, 255, 0.65)' : 'rgba(255, 255, 255, 0.43)'
    ctx.lineWidth = i % 4 === 1 ? 1.35 : 1.1
    if (i % 4 === 1) { ctx.shadowColor = 'rgba(255, 255, 255, 0.35)'; ctx.shadowBlur = 4 }
    ctx.beginPath()
    if (i % 3 === 0) {
      ctx.moveTo(-size, 0); ctx.quadraticCurveTo(0, -size * 0.7, size, 0); ctx.quadraticCurveTo(0, size * 0.7, -size, 0)
    } else if (i % 3 === 1) {
      ctx.moveTo(0, -size); ctx.quadraticCurveTo(size * 0.15, -size * 0.15, size, 0); ctx.quadraticCurveTo(size * 0.15, size * 0.15, 0, size); ctx.quadraticCurveTo(-size * 0.15, size * 0.15, -size, 0); ctx.quadraticCurveTo(-size * 0.15, -size * 0.15, 0, -size)
    } else ctx.arc(0, 0, size * 0.65, 0, Math.PI * 2)
    ctx.stroke(); ctx.restore()
  })
  ctx.restore()

  const cover = layout.cover
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(cover.x, cover.y, cover.width, cover.height, cover.radius)
  ctx.clip()
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(cover.x, cover.y, cover.width, cover.height)
  if (assets.cover) coverImage(ctx, assets.cover, cover, release.coverPosition.zoom, release.coverPosition.x, release.coverPosition.y)
  else {
    ctx.fillStyle = '#34475B'
    ctx.textAlign = 'center'
    ctx.font = `${t.title}px Nunito`
    ctx.fillText('Cover', cover.x + cover.width / 2, cover.y + cover.height / 2)
  }
  ctx.restore()
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(cover.x, cover.y, cover.width, cover.height, cover.radius)
  ctx.stroke()

  const card = layout.titleCard
  ctx.save()
  ctx.textAlign = 'left'
  const titleLines = fitTitle(ctx, release.title, card.width)
  const titleFont = ctx.font
  const titleSize = Number.parseFloat(titleFont.match(/(\d+(?:\.\d+)?)px/)?.[1] ?? '19')
  const lines = titleLines.map(line => ({ text: line, y: 0, font: titleFont, height: titleSize }))
  if (release.author?.trim()) lines.push({ text: `Story & art: ${release.author.trim()}`, y: 0, font: '400 12px Fredoka', height: 12 })
  lines.push({ text: `Chapter ${release.chapter}`, y: 0, font: `400 ${t.chapter}px Fredoka`, height: t.chapter })
  lines.push({ text: 'Baca official-nya kalau sudah rilis!', y: 0, font: '400 10px Fredoka', height: 10 })
  let baseline = cover.y + cover.height - 2
  for (let i = lines.length - 1; i >= 0; i--) {
    lines[i].y = baseline
    if (i > 0) baseline -= lines[i].height + 4
  }
  const styled = lines.map(line => {
    ctx.font = line.font
    return { ...line, color: adaptiveTextColor(ctx, card.x, line.y, Math.min(ctx.measureText(line.text).width, card.width), line.height) }
  })
  for (const line of styled) {
    ctx.font = line.font
    ctx.lineJoin = 'round'; ctx.lineWidth = 2.5
    ctx.strokeStyle = line.color.outline; ctx.fillStyle = line.color.fill
    ctx.shadowColor = line.color.shadow; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1
    ctx.strokeText(line.text, card.x, line.y, card.width)
    ctx.shadowColor = 'transparent'; ctx.fillText(line.text, card.x, line.y, card.width)
  }
  ctx.restore()

  const themeColor = release.paletteColor ?? artworkPalette(assets.art)[0]
  const theme = qrisColors(themeColor)
  const center = 666
  const left = center - 98
  const staff = profile.staff.slice(0, 4)
  const cardHeight = staff.length <= 1 ? 58 : staff.length === 2 ? 114 : 16 + 20 * staff.length
  let y = (450 - (52 + 16 + 18 + cardHeight + 16 + 32 + 8 + 32 + 20 + 92)) / 2
  const box = (x: number, top: number, width: number, height: number, radius: number, color: string) => {
    ctx.fillStyle = color
    ctx.beginPath(); ctx.roundRect(x, top, width, height, radius); ctx.fill()
  }
  const text = (value: string, x: number, baseline: number, size: number, color: string, weight = 400, align: CanvasTextAlign = 'center', maxWidth = 180, family = 'Fredoka', spacing = 0) => {
    ctx.letterSpacing = `${spacing}px`
    do { ctx.font = `${weight} ${size}px "${family}"`; if (ctx.measureText(value).width <= maxWidth || size <= 6) break; size -= 0.5 } while (true)
    ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(value, x, baseline)
    ctx.letterSpacing = '0px'
  }
  const tinted = (image: CanvasImageSource, color: string, x: number, top: number, size: number) => {
    const offscreen = document.createElement('canvas')
    offscreen.width = offscreen.height = 128
    const c = offscreen.getContext('2d')!
    const source = image as { width: number; height: number }
    const factor = 128 / Math.max(source.width, source.height)
    c.drawImage(image, (128 - source.width * factor) / 2, (128 - source.height * factor) / 2, source.width * factor, source.height * factor)
    c.globalCompositeOperation = 'source-in'; c.fillStyle = color; c.fillRect(0, 0, 128, 128)
    ctx.drawImage(offscreen, x, top, size, size)
  }
  text('Navierr', center, y + 40, 48, theme.background, 400, 'center', 196, 'Dancing Script'); y += 52
  text('sometimes even reality is a lie', center, y + 11, 11, theme.accent); y += 34
  box(left, y, 196, cardHeight, 12, theme.background)
  staff.forEach((entry, index) => {
    if (staff.length <= 2) {
      const top = y + index * 56
      text(entry.role.toLocaleUpperCase(), center, top + 18, 10, theme.finder, 600, 'center', 180, 'Fredoka', 0.8)
      text(entry.name, center, top + 38, 19, theme.data, 600)
    } else text(`${entry.role}: ${entry.name}`, center, y + 22 + index * 20, 12, theme.data, 500)
  })
  y += cardHeight + 16
  for (const kind of ['manga', 'web']) {
    box(left, y, 196, 32, 16, theme.pill)
    const cx = left + 16, cy = y + 16
    ctx.fillStyle = theme.background; ctx.beginPath(); ctx.arc(cx, cy, 12, 0, Math.PI * 2); ctx.fill()
    if (kind === 'manga') tinted(assets.mangaDex, theme.data, cx - 8, cy - 8, 16)
    else {
      ctx.strokeStyle = theme.data; ctx.lineWidth = 1.3; ctx.beginPath()
      ctx.arc(cx, cy, 7.5, 0, Math.PI * 2); ctx.moveTo(cx - 7.5, cy); ctx.lineTo(cx + 7.5, cy)
      ctx.moveTo(cx + 3.3, cy); ctx.ellipse(cx, cy, 3.3, 7.5, 0, 0, Math.PI * 2); ctx.stroke()
    }
    text(kind === 'manga' ? 'kiznavierr' : 'navierr.dev', left + 38, cy + 5, 14, theme.background, 500, 'left', 148)
    y += 40
  }
  y += 12
  box(left, y, 196, 92, 14, theme.background)
  ctx.drawImage(renderQris(themeColor), left + 8, y + 8, 76, 76)
  text('Dukung kami', left + 90, y + 38, 14, theme.data, 600, 'left', 100)
  text('support.navierr.dev', left + 90, y + 58, 11, theme.finder, 400, 'left', 100)
  ctx.font = '400 11px Fredoka'
  const footer = 'typeset with Lumina'
  const footerX = center - (17 + ctx.measureText(footer).width) / 2
  tinted(assets.logo, theme.muted, footerX, 464, 12)
  text(footer, footerX + 17, 476, 11, theme.muted, 400, 'left')
  text('lumina.navierr.dev', center, 490, 9, theme.muted)
  ctx.restore()
}
