import { readFile, writeFile } from 'node:fs/promises'
import jsQR from 'jsqr'
import { PNG } from 'pngjs'

try {
  const image = PNG.sync.read(await readFile(new URL('../public/assets/qr.png', import.meta.url)))
  const pixels = new Uint8ClampedArray(image.data)
  for (let i = 0; i < pixels.length; i += 4) {
    const alpha = pixels[i + 3] / 255
    for (let channel = 0; channel < 3; channel++) {
      pixels[i + channel] = Math.round(pixels[i + channel] * alpha + 255 * (1 - alpha))
    }
    pixels[i + 3] = 255
  }

  const decoded = jsQR(pixels, image.width, image.height)
  if (!decoded) throw new Error('Gambar QR tidak dapat didekode')
  const payload = decoded.data
  let offset = 0
  let staticTagCount = 0
  let crcTagCount = 0
  while (offset < payload.length) {
    const header = payload.slice(offset, offset + 4)
    if (!/^\d{4}$/.test(header)) throw new Error('Header EMVCo tidak valid')
    const tag = header.slice(0, 2)
    const length = Number(header.slice(2))
    const end = offset + 4 + length
    if (end > payload.length) throw new Error('Panjang nilai EMVCo tidak valid')
    if (tag === '01') {
      staticTagCount++
      if (payload.slice(offset + 4, end) !== '11') throw new Error('QRIS bukan QR statis')
    }
    if (tag === '63') {
      crcTagCount++
      if (length !== 4 || end !== payload.length) throw new Error('Tag CRC tidak valid')
    }
    offset = end
  }
  if (staticTagCount !== 1 || crcTagCount !== 1) throw new Error('Tag QRIS wajib tidak valid')

  let crc = 0xffff
  for (const byte of new TextEncoder().encode(payload.slice(0, -4))) {
    crc ^= byte << 8
    for (let bit = 0; bit < 8; bit++) {
      crc = ((crc & 0x8000) ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff
    }
  }
  if (payload.slice(-4) !== crc.toString(16).toUpperCase().padStart(4, '0')) {
    throw new Error('CRC QRIS tidak valid')
  }

  await writeFile(new URL('../src/assets/qris.json', import.meta.url), `${JSON.stringify(payload)}\n`)
  console.log(`QRIS statis valid: ${payload.length} karakter; CRC valid.`)
} catch (error) {
  console.error(`Gagal memproses QRIS: ${error.message}`)
  process.exitCode = 1
}
