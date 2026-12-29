import { layout } from './layout'
import type { ArtPosition } from './types'

export function clampArtPosition(image: HTMLImageElement, position: ArtPosition): ArtPosition {
  return clampPosition(image, position, layout.artPanel.width, layout.canvas.designHeight)
}

export function clampCoverPosition(image: HTMLImageElement, position: ArtPosition): ArtPosition {
  return clampPosition(image, position, layout.cover.width, layout.cover.height)
}

function clampPosition(image: HTMLImageElement, position: ArtPosition, width: number, height: number): ArtPosition {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight) * position.zoom
  const limitX = Math.max(0, (image.naturalWidth * scale - width) / 2)
  const limitY = Math.max(0, (image.naturalHeight * scale - height) / 2)
  return {
    ...position,
    x: Math.max(-limitX, Math.min(limitX, position.x)),
    y: Math.max(-limitY, Math.min(limitY, position.y)),
  }
}
