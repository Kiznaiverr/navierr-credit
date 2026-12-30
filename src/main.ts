import '@fontsource/dancing-script/400.css'
import '@fontsource/nunito/400.css'
import '@fontsource/fredoka/400.css'
import '@fontsource/fredoka/500.css'
import '@fontsource/fredoka/600.css'
import './style.css'
import { layout } from './layout'
import { artworkPalette, render } from './render'
import { clampArtPosition, clampCoverPosition } from './art-position'
import { exportImage } from './export'
import { loadProfile, saveProfile } from './storage/profile'
import { listPresets, savePreset, deletePreset } from './storage/presets'
import type { Profile, Release } from './types'

const profile: Profile = loadProfile() ?? { staff: [{ role: 'Translator', name: 'Kiznavierr' }, { role: 'Typesetter', name: 'Kiznavierr' }] }
const release: Release = { title: "Demon X Angel Can't Get Along!", chapter: '01', cover: null, art: null, coverPosition: { x: 0, y: 0, zoom: 1 }, artPosition: { x: 0, y: 0, zoom: 1 } }

async function loadImage(path: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.src = `${import.meta.env.BASE_URL}assets/${path}`
  await image.decode()
  return image
}

async function start() {
  const app = document.querySelector<HTMLDivElement>('#app')!
  try {
    const [, , , , , logo, mangaDex, defaultArt, defaultCover] = await Promise.all([
      document.fonts.load('44px "Dancing Script"'),
      document.fonts.load('14px Nunito'),
      document.fonts.load('400 14px Fredoka'),
      document.fonts.load('500 14px Fredoka'),
      document.fonts.load('600 14px Fredoka'),
      loadImage('lumina-logo.png'), loadImage('mangadex.svg'), loadImage('default-bg.jpg'), loadImage('cover-default.jpg'),
    ])
    const canvas = document.createElement('canvas')
    canvas.width = layout.canvas.width
    canvas.height = layout.canvas.height
    canvas.setAttribute('aria-label', 'Navierr credit page preview')
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas is unavailable')

    app.innerHTML = `
      <main class="workspace">
        <header class="heading"><h1>Navierr <span>Studio</span></h1><p>Scanlation credit page</p><div class="header-actions"><button type="button" data-export="png">Download PNG</button><button type="button" data-export="webp">Download WebP</button></div></header>
        <div class="editor">
          <form class="controls" aria-label="Credit page settings">
            <div class="tabs" role="tablist" aria-label="Settings sections">
              <button type="button" role="tab" id="tab-manga" aria-controls="panel-manga" aria-selected="true">Manga</button>
              <button type="button" role="tab" id="tab-cover" aria-controls="panel-cover" aria-selected="false" tabindex="-1">Cover</button>
              <button type="button" role="tab" id="tab-art" aria-controls="panel-art" aria-selected="false" tabindex="-1">Artwork</button>
              <button type="button" role="tab" id="tab-staff" aria-controls="panel-staff" aria-selected="false" tabindex="-1">Staff</button>
              <button type="button" role="tab" id="tab-save" aria-controls="panel-save" aria-selected="false" tabindex="-1">Presets</button>
            </div>
            <section class="tab-panel" id="panel-manga" role="tabpanel" aria-labelledby="tab-manga">
            <label>Manga title<input name="title" type="text" value="Demon X Angel Can't Get Along!"></label>
            <label>Author (optional)<input name="author" type="text"></label>
            <label>Chapter<input name="chapter" type="text" value="01"></label>
            <label class="upload-control">Cover<input class="upload-input" name="cover" type="file" accept="image/*" aria-describedby="cover-name"><span class="upload-button" aria-hidden="true">Choose file</span><span class="upload-name" id="cover-name">No file selected</span></label>
            </section>
            <section class="tab-panel" id="panel-cover" role="tabpanel" aria-labelledby="tab-cover" hidden>
            <label>Cover zoom <output for="cover-zoom">100%</output><input id="cover-zoom" name="coverZoom" type="range" min="1" max="3" step="0.01" value="1"></label>
            <label>Cover horizontal position <input name="coverX" type="range" min="-100" max="100" step="1" value="0"></label>
            <label>Cover vertical position <input name="coverY" type="range" min="-100" max="100" step="1" value="0"></label>
            <button type="button" class="reset-cover">Reset cover</button>
            <p class="hint">Drag the cover in the preview to choose the visible area.</p>
            </section>
            <section class="tab-panel" id="panel-art" role="tabpanel" aria-labelledby="tab-art" hidden>
            <label class="upload-control">Art / background<input class="upload-input" name="art" type="file" accept="image/*" aria-describedby="art-name"><span class="upload-button" aria-hidden="true">Choose file</span><span class="upload-name" id="art-name">No file selected</span></label>
            <div class="choice-field"><span class="choice-label" id="palette-label">Panel color from artwork</span><div class="choice" data-choice="palette"><button type="button" class="choice-trigger" aria-labelledby="palette-label palette-value" aria-describedby="palette-hint" aria-expanded="false" aria-controls="palette-options"><span id="palette-value"></span></button><div class="choice-options" id="palette-options" hidden></div></div></div><p class="hint" id="palette-hint">Choose a color detected from the background image.</p>
            <label>Background zoom <output for="zoom">100%</output><input id="zoom" name="zoom" type="range" min="1" max="3" step="0.01" value="1" disabled></label>
            <p class="hint">Drag the background in the preview to adjust its position.</p>
            </section>
            <section class="tab-panel" id="panel-staff" role="tabpanel" aria-labelledby="tab-staff" hidden>
            <fieldset><legend>Staff</legend><div class="staff-list"></div><div class="staff-actions"><button type="button" class="previous-staff">Previous</button><span class="staff-count"></span><button type="button" class="next-staff">Next</button></div><button type="button" class="add-staff">Add staff</button></fieldset>
            </section>
            <section class="tab-panel" id="panel-save" role="tabpanel" aria-labelledby="tab-save" hidden>
            <fieldset><legend>Manga presets</legend>
              <div class="choice-field"><span class="choice-label" id="preset-label">Select preset</span><div class="choice" data-choice="preset"><button type="button" class="choice-trigger" aria-labelledby="preset-label preset-value" aria-expanded="false" aria-controls="preset-options"><span id="preset-value">Select preset</span></button><div class="choice-options" id="preset-options" hidden></div></div></div>
              <div class="button-row"><button type="button" class="save-preset">Save preset</button><button type="button" class="delete-preset" disabled>Delete preset</button></div>
            </fieldset>
            </section>
            <p class="error" role="alert"></p>
          </form>
          <section class="preview" aria-label="Preview"><h2>Preview</h2><div class="canvas-wrap"></div></section>
        </div>
      </main>`
    const form = app.querySelector<HTMLFormElement>('form')!
    const tabs = [...form.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
    function selectTab(index: number, focus = false) {
      tabs.forEach((tab, i) => {
        const active = i === index
        tab.setAttribute('aria-selected', String(active))
        tab.tabIndex = active ? 0 : -1
        document.getElementById(tab.getAttribute('aria-controls')!)!.hidden = !active
      })
      if (focus) tabs[index].focus()
    }
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => selectTab(index))
      tab.addEventListener('keydown', event => {
        let next = index
        if (event.key === 'ArrowRight') next = (index + 1) % tabs.length
        else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length
        else if (event.key === 'Home') next = 0
        else if (event.key === 'End') next = tabs.length - 1
        else return
        event.preventDefault()
        selectTab(next, true)
      })
    })
    const title = form.elements.namedItem('title') as HTMLInputElement
    const author = form.elements.namedItem('author') as HTMLInputElement
    const chapter = form.elements.namedItem('chapter') as HTMLInputElement
    const coverInput = form.elements.namedItem('cover') as HTMLInputElement
    const artInput = form.elements.namedItem('art') as HTMLInputElement
    const coverName = form.querySelector<HTMLElement>('#cover-name')!
    const artName = form.querySelector<HTMLElement>('#art-name')!
    const updateUploadName = (input: HTMLInputElement, name: HTMLElement) => { name.textContent = input.files?.[0]?.name || 'No file selected' }
    const zoom = form.elements.namedItem('zoom') as HTMLInputElement
    const output = form.querySelector<HTMLOutputElement>('output[for="zoom"]')!
    const coverZoom = form.elements.namedItem('coverZoom') as HTMLInputElement
    const coverX = form.elements.namedItem('coverX') as HTMLInputElement
    const coverY = form.elements.namedItem('coverY') as HTMLInputElement
    const coverOutput = form.querySelector<HTMLOutputElement>('output[for="cover-zoom"]')!
    const error = form.querySelector<HTMLElement>('.error')!
    const assets = { logo, mangaDex, cover: defaultCover as HTMLImageElement | null, art: defaultArt as HTMLImageElement | null }
    zoom.disabled = false
    let coverVersion = 0
    let artVersion = 0
    const coverLimits = () => {
      const image = assets.cover!
      const scale = Math.max(layout.cover.width / image.naturalWidth, layout.cover.height / image.naturalHeight) * release.coverPosition.zoom
      return { x: Math.max(0, (image.naturalWidth * scale - layout.cover.width) / 2), y: Math.max(0, (image.naturalHeight * scale - layout.cover.height) / 2) }
    }
    const updateCoverControls = () => {
      const limits = coverLimits()
      coverZoom.value = String(release.coverPosition.zoom)
      coverOutput.value = `${Math.round(release.coverPosition.zoom * 100)}%`
      coverX.value = String(limits.x ? Math.round(release.coverPosition.x / limits.x * 100) : 0)
      coverY.value = String(limits.y ? Math.round(release.coverPosition.y / limits.y * 100) : 0)
      coverX.disabled = limits.x === 0; coverY.disabled = limits.y === 0
    }
    const draw = () => render(ctx, profile, release, assets)
    type ChoiceItem = { value: string; label: string; color?: string }
    function createChoice(name: string, onChoose: (value: string) => void) {
      const root = form.querySelector<HTMLElement>(`[data-choice="${name}"]`)!
      const trigger = root.querySelector<HTMLButtonElement>('.choice-trigger')!
      const valueNode = trigger.querySelector<HTMLElement>('span')!
      const options = root.querySelector<HTMLElement>('.choice-options')!
      let items: ChoiceItem[] = []
      let value = ''
      const close = (focus = false) => { options.hidden = true; trigger.setAttribute('aria-expanded', 'false'); if (focus) trigger.focus() }
      function content(item: ChoiceItem) {
        const fragment = document.createDocumentFragment()
        if (item.color) {
          const swatch = document.createElement('span')
          swatch.className = 'choice-swatch'
          swatch.style.backgroundColor = item.color
          swatch.setAttribute('aria-hidden', 'true')
          fragment.append(swatch)
        }
        const text = document.createElement('span')
        text.className = 'choice-text'
        text.textContent = item.label
        fragment.append(text)
        return fragment
      }
      function render() {
        const selected = items.find(item => item.value === value)
        valueNode.replaceChildren(...(selected ? [content(selected)] : [document.createTextNode('Select preset')]))
        options.replaceChildren()
        items.forEach(item => {
          const button = document.createElement('button')
          button.type = 'button'
          button.className = 'choice-option'
          button.setAttribute('aria-pressed', String(item.value === value))
          button.append(content(item))
          button.addEventListener('click', () => { close(true); onChoose(item.value) })
          options.append(button)
        })
      }
      trigger.addEventListener('click', () => {
        if (!options.hidden) { close(); return }
        options.hidden = false
        trigger.setAttribute('aria-expanded', 'true')
        const buttons = [...options.querySelectorAll<HTMLButtonElement>('button')]
        ;(buttons.find(button => button.getAttribute('aria-pressed') === 'true') ?? buttons[0])?.focus()
      })
      root.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !options.hidden) { event.preventDefault(); close(true); return }
        if (options.hidden || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
        const buttons = [...options.querySelectorAll<HTMLButtonElement>('button')]
        if (!buttons.length) return
        event.preventDefault()
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length
        buttons[next].focus()
      })
      document.addEventListener('click', event => { if (!root.contains(event.target as Node)) close() })
      root.addEventListener('focusout', event => { if (!root.contains(event.relatedTarget as Node | null)) close() })
      return { set(nextItems: ChoiceItem[], nextValue: string) { items = nextItems; value = nextValue; close(); render() } }
    }
    const paletteChoice = createChoice('palette', value => { release.paletteColor = value; updatePalette(value); draw() })
    function updatePalette(preferred?: string) {
      const colors = artworkPalette(assets.art)
      release.paletteColor = preferred && colors.includes(preferred) ? preferred : colors[0]
      paletteChoice.set(colors.map((color, index) => ({ value: color, label: `Color ${index + 1} (${color.toUpperCase()})`, color })), release.paletteColor)
    }
    updatePalette()
    const persistProfile = () => { if (!saveProfile(profile)) error.textContent = 'Could not save the profile in your browser.' }
    const staffList = form.querySelector<HTMLElement>('.staff-list')!
    const addStaff = form.querySelector<HTMLButtonElement>('.add-staff')!
    const previousStaff = form.querySelector<HTMLButtonElement>('.previous-staff')!
    const nextStaff = form.querySelector<HTMLButtonElement>('.next-staff')!
    const staffCount = form.querySelector<HTMLElement>('.staff-count')!
    let activeStaff = 0
    function renderStaff() {
      activeStaff = Math.min(activeStaff, profile.staff.length - 1)
      staffList.replaceChildren()
      profile.staff.forEach((staff, index) => {
        if (index !== activeStaff) return
        const entry = document.createElement('div')
        entry.className = 'staff-entry'
        const roleLabel = document.createElement('label')
        roleLabel.textContent = 'Role'
        const role = document.createElement('input')
        role.type = 'text'
        role.value = staff.role
        role.addEventListener('input', () => { staff.role = role.value; draw(); persistProfile() })
        roleLabel.append(role)
        const nameLabel = document.createElement('label')
        nameLabel.textContent = 'Name'
        const name = document.createElement('input')
        name.type = 'text'
        name.value = staff.name
        name.addEventListener('input', () => { staff.name = name.value; draw(); persistProfile() })
        nameLabel.append(name)
        const remove = document.createElement('button')
        remove.type = 'button'
        remove.textContent = 'Remove staff'
        remove.disabled = profile.staff.length <= 1
        remove.addEventListener('click', () => { profile.staff.splice(index, 1); renderStaff(); draw(); persistProfile() })
        entry.append(roleLabel, nameLabel, remove)
        staffList.append(entry)
      })
      addStaff.disabled = profile.staff.length >= 4
      previousStaff.disabled = activeStaff === 0
      nextStaff.disabled = activeStaff >= profile.staff.length - 1
      staffCount.textContent = `${activeStaff + 1} / ${profile.staff.length}`
    }
    previousStaff.addEventListener('click', () => { activeStaff--; renderStaff() })
    nextStaff.addEventListener('click', () => { activeStaff++; renderStaff() })
    addStaff.addEventListener('click', () => { if (profile.staff.length < 4) { profile.staff.push({ role: '', name: '' }); activeStaff = profile.staff.length - 1; renderStaff(); draw(); persistProfile() } })
    renderStaff()
    const deleteButton = form.querySelector<HTMLButtonElement>('.delete-preset')!
    let selectedId: number | undefined
    const presetChoice = createChoice('preset', value => { void loadPreset(value) })
    async function refreshPresets() {
      const presets = await listPresets()
      presetChoice.set([{ value: '', label: 'Select preset' }, ...presets.map(preset => ({ value: String(preset.id), label: preset.release.title || 'Untitled' }))], selectedId === undefined ? '' : String(selectedId))
      deleteButton.disabled = selectedId === undefined
      return presets
    }
    async function imageFromBlob(blob: Blob | null): Promise<HTMLImageElement | null> {
      if (!blob) return null
      const url = URL.createObjectURL(blob)
      try { const image = new Image(); image.src = url; await image.decode(); return image }
      finally { URL.revokeObjectURL(url) }
    }
    async function loadPreset(value: string) {
      if (!value) { selectedId = undefined; await refreshPresets().catch(() => { error.textContent = 'Could not load presets.' }); return }
      try {
        const id = Number(value)
        const preset = (await listPresets()).find(item => item.id === id)
        if (!preset) throw new Error('Preset not found')
        const [cover, art] = await Promise.all([imageFromBlob(preset.release.cover), imageFromBlob(preset.release.art)])
        coverVersion++; artVersion++
        selectedId = id
        const currentChapter = release.chapter
        Object.assign(release, preset.release, { author: preset.release.author ?? '', chapter: currentChapter, paletteColor: preset.release.paletteColor })
        profile.staff = preset.profile.staff
        assets.cover = cover ?? defaultCover; assets.art = art ?? defaultArt
        updatePalette(release.paletteColor)
        release.artPosition = clampArtPosition(assets.art, release.artPosition)
        release.coverPosition = clampCoverPosition(assets.cover, release.coverPosition)
        updateCoverControls()
        title.value = release.title; author.value = release.author ?? ''; coverInput.value = ''; artInput.value = ''
        updateUploadName(coverInput, coverName); updateUploadName(artInput, artName)
        zoom.value = String(release.artPosition.zoom); output.value = `${Math.round(release.artPosition.zoom * 100)}%`; zoom.disabled = false
        deleteButton.disabled = false
        renderStaff(); persistProfile(); draw(); await refreshPresets(); error.textContent = ''
      } catch { error.textContent = 'Could not load the preset.' }
    }
    form.querySelector<HTMLButtonElement>('.save-preset')!.addEventListener('click', async () => {
      try { selectedId = await savePreset({ id: selectedId, release, profile }); await refreshPresets(); error.textContent = '' }
      catch { error.textContent = 'Could not save the preset.' }
    })
    deleteButton.addEventListener('click', async () => {
      if (selectedId === undefined || !window.confirm('Delete this preset?')) return
      try { await deletePreset(selectedId); selectedId = undefined; await refreshPresets(); error.textContent = '' }
      catch { error.textContent = 'Could not delete the preset.' }
    })
    void refreshPresets().catch(() => { error.textContent = 'Could not load presets.' })
    app.querySelector('.canvas-wrap')!.append(canvas)
    updateCoverControls()
    draw()
    form.addEventListener('submit', event => event.preventDefault())
    app.querySelectorAll<HTMLButtonElement>('[data-export]').forEach(button => button.addEventListener('click', async () => {
      try {
        button.disabled = true
        await exportImage(canvas, release.title, release.chapter, button.dataset.export as 'png' | 'webp')
        error.textContent = ''
      } catch { error.textContent = 'Could not export the image. Try again.' }
      finally { button.disabled = false }
    }))
    title.addEventListener('input', () => { release.title = title.value; draw() })
    author.addEventListener('input', () => { release.author = author.value; draw() })
    chapter.addEventListener('input', () => { release.chapter = chapter.value; draw() })
    coverZoom.addEventListener('input', () => {
      release.coverPosition.zoom = Number(coverZoom.value)
      release.coverPosition = clampCoverPosition(assets.cover!, release.coverPosition)
      updateCoverControls(); draw()
    })
    for (const [input, axis] of [[coverX, 'x'], [coverY, 'y']] as const) {
      input.addEventListener('input', () => {
        release.coverPosition[axis] = coverLimits()[axis] * Number(input.value) / 100
        updateCoverControls(); draw()
      })
    }
    form.querySelector<HTMLButtonElement>('.reset-cover')!.addEventListener('click', () => {
      release.coverPosition = { x: 0, y: 0, zoom: 1 }; updateCoverControls(); draw()
    })
    zoom.addEventListener('input', () => {
      release.artPosition.zoom = Number(zoom.value)
      if (assets.art) release.artPosition = clampArtPosition(assets.art, release.artPosition)
      output.value = `${Math.round(release.artPosition.zoom * 100)}%`
      draw()
    })
    async function upload(input: HTMLInputElement, kind: 'cover' | 'art') {
      const version = kind === 'cover' ? ++coverVersion : ++artVersion
      const file = input.files?.[0]
      if (!file) return
      const url = URL.createObjectURL(file)
      try {
        const image = new Image()
        image.src = url
        await image.decode()
        if (version !== (kind === 'cover' ? coverVersion : artVersion)) return
        if (kind === 'cover') {
          assets.cover = image; release.cover = file
          release.coverPosition = { x: 0, y: 0, zoom: 1 }; updateCoverControls()
        }
        else {
          assets.art = image
          release.art = file
          updatePalette()
          release.artPosition = { x: 0, y: 0, zoom: 1 }
          zoom.value = '1'
          output.value = '100%'
          zoom.disabled = false
        }
        error.textContent = ''
        draw()
      } catch {
        if (version === (kind === 'cover' ? coverVersion : artVersion)) error.textContent = 'Could not open the image. Choose another file.'
      } finally { URL.revokeObjectURL(url) }
    }
    coverInput.addEventListener('change', () => { updateUploadName(coverInput, coverName); void upload(coverInput, 'cover') })
    artInput.addEventListener('change', () => { updateUploadName(artInput, artName); void upload(artInput, 'art') })
    let drag: { pointerId: number; x: number; y: number; originX: number; originY: number; kind: 'cover' | 'art' } | null = null
    canvas.addEventListener('pointerdown', event => {
      if (event.button !== 0) return
      const rect = canvas.getBoundingClientRect()
      const x = (event.clientX - rect.left) * layout.canvas.designWidth / rect.width
      const y = (event.clientY - rect.top) * layout.canvas.designHeight / rect.height
      const cover = layout.cover
      const kind = assets.cover && x >= cover.x && x <= cover.x + cover.width && y >= cover.y && y <= cover.y + cover.height ? 'cover' : 'art'
      if (kind === 'art' && !assets.art) return
      const position = kind === 'cover' ? release.coverPosition : release.artPosition
      drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, originX: position.x, originY: position.y, kind }
      canvas.setPointerCapture(event.pointerId)
    })
    canvas.addEventListener('pointermove', event => {
      if (!drag || drag.pointerId !== event.pointerId) return
      const rect = canvas.getBoundingClientRect()
      const position = drag.kind === 'cover' ? release.coverPosition : release.artPosition
      const next = {
        ...position,
        x: drag.originX + (event.clientX - drag.x) * layout.canvas.designWidth / rect.width,
        y: drag.originY + (event.clientY - drag.y) * layout.canvas.designHeight / rect.height,
      }
      if (drag.kind === 'cover' && assets.cover) { release.coverPosition = clampCoverPosition(assets.cover, next); updateCoverControls() }
      else if (drag.kind === 'art' && assets.art) release.artPosition = clampArtPosition(assets.art, next)
      draw()
    })
    const stopDrag = (event: PointerEvent) => { if (drag?.pointerId === event.pointerId) drag = null }
    canvas.addEventListener('pointerup', stopDrag)
    canvas.addEventListener('pointercancel', stopDrag)
    canvas.addEventListener('lostpointercapture', stopDrag)
  } catch {
    app.textContent = 'Could not load the preview. Reload the page.'
  }
}

void start()
