export interface Staff {
  role: string
  name: string
}

export interface Profile {
  staff: Staff[]
}

export interface ArtPosition {
  x: number
  y: number
  zoom: number
}

export interface Release {
  title: string
  author?: string
  chapter: string
  cover: Blob | null
  /** Cover offsets in design pixels and zoom multiplier. */
  coverPosition: ArtPosition
  art: Blob | null
  artPosition: ArtPosition
  paletteColor?: string
}
