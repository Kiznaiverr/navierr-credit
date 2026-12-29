export async function exportImage(canvas: HTMLCanvasElement, title: string, chapter: string, format: 'png' | 'webp'): Promise<void> {
  const type = `image/${format}`
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(result => {
    if (!result || result.type !== type) reject(new Error('Image format is unavailable.'))
    else resolve(result)
  }, type))
  const slug = (value: string) => value.normalize('NFKC').trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '')
  const link = document.createElement('a')
  const url = URL.createObjectURL(blob)
  link.href = url
  link.download = `credit-${slug(title) || 'manga'}-ch${slug(chapter) || '0'}.${format}`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
