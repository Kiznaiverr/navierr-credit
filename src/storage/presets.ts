import type { Profile, Release } from '../types'

export interface Preset {
  id: number
  release: Release
  profile: Profile
}

export type PresetInput = Omit<Preset, 'id'> & { id?: number }

const DATABASE = 'navierr-credit'
const STORE = 'presets'

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let request: IDBOpenDBRequest
    try {
      request = indexedDB.open(DATABASE, 1)
    } catch (error) {
      reject(error)
      return
    }
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true })
      }
    }
    request.onerror = () => reject(request.error ?? new Error('Failed to open preset database'))
    let blocked = false
    request.onblocked = () => {
      blocked = true
      reject(new Error('Preset database upgrade blocked'))
    }
    request.onsuccess = () => {
      const database = request.result
      if (blocked) {
        database.close()
        return
      }
      database.onversionchange = () => database.close()
      resolve(database)
    }
  })
}

async function runTransaction<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await openDatabase()
  try {
    return await new Promise<T>((resolve, reject) => {
      let transaction: IDBTransaction
      let request: IDBRequest<T>
      try {
        transaction = database.transaction(STORE, mode)
        request = operation(transaction.objectStore(STORE))
      } catch (error) {
        reject(error)
        return
      }
      transaction.oncomplete = () => resolve(request.result)
      transaction.onabort = () => reject(transaction.error ?? request.error ?? new Error('Preset transaction aborted'))
      transaction.onerror = () => reject(transaction.error ?? request.error ?? new Error('Preset transaction failed'))
    })
  } finally {
    database.close()
  }
}

function normalizeRelease(release: Release): Release {
  const position = release.coverPosition
  return {
    ...release,
    coverPosition: {
      x: Number.isFinite(position?.x) ? position!.x : 0,
      y: Number.isFinite(position?.y) ? position!.y : 0,
      zoom: Number.isFinite(position?.zoom) && position!.zoom > 0 ? position!.zoom : 1,
    },
  }
}

/** Save a new preset, or replace the preset with the supplied ID. */
export async function savePreset(preset: PresetInput): Promise<number> {
  if (preset.id !== undefined && (!Number.isSafeInteger(preset.id) || preset.id <= 0)) {
    throw new TypeError('Preset ID must be a positive safe integer')
  }
  const release = normalizeRelease(preset.release)
  const value = preset.id === undefined
    ? { release, profile: preset.profile }
    : { id: preset.id, release, profile: preset.profile }
  const id = await runTransaction('readwrite', (store) => store.put(value))
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0) {
    throw new Error('Invalid preset ID returned by IndexedDB')
  }
  return id
}

/** List saved presets, including their Blob images. */
export async function listPresets(): Promise<Preset[]> {
  const presets = await runTransaction<Preset[]>('readonly', (store) => store.getAll())
  return presets.map((preset) => ({ ...preset, release: normalizeRelease(preset.release) }))
}

/** Delete a preset by ID. Confirmation is the caller's responsibility. */
export async function deletePreset(id: number): Promise<void> {
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new TypeError('Preset ID must be a positive safe integer')
  }
  await runTransaction('readwrite', (store) => store.delete(id))
}
