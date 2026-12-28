import { catalog, palettes, words, visual, recommend } from './taste.mjs'
import { studio } from './objects.mjs'
import { presetFor, previewSequence } from './preview.mjs'
const $ = (id) => document.getElementById(id)
const icons = () => window.lucide.createIcons()
const state = JSON.parse(localStorage.getItem('forma-v1') || 'null') || {
  words: [],
  palette: -1,
  history: [],
  saved: [],
  models: {},
  images: {},
}
const save = () => localStorage.setItem('forma-v1', JSON.stringify(state))
const board = $('board'),
  space = $('space'),
  panel = $('panel'),
  content = $('content')
let zoom = 1,
  x = 0,
  y = 0,
  pan,
  viewer,
  stopReel,
  ranking,
  pair
const piece = (id) => catalog[id] ?? state.board.find((ref) => ref.id === id)
const photo = (id) =>
  id < 0
    ? '<span class="photo" style="background-image:url(' +
      (piece(id).file ? '/generated/' + piece(id).file : piece(id).image) +
      ');background-size:cover;background-position:center"></span>'
    : catalog[id].photo && !state.images[id]
      ? '<span class="photo" style="background-image:url(' +
        catalog[id].photo +
        ');background-size:cover;background-position:center"></span>'
      : '<span class="photo" style="background-position:' +
        ((id % 4) * 100) / 3 +
        '% ' +
        Math.floor(id / 4) * 50 +
        '%' +
        (state.images[id]
          ? ';background-image:url(/generated/' +
            state.images[id] +
            ');background-size:cover;background-position:center'
          : '') +
        '"></span>'
const card = (id, action) =>
  '<button class="piece" data-' +
  action +
  '="' +
  id +
  '">' +
  photo(id) +
  '<strong>' +
  catalog[id].name +
  '</strong><span>' +
  catalog[id].material +
  '</span></button>'
const showMessage = (text) => {
  $('toast').textContent = text
  clearTimeout(showMessage.timer)
  showMessage.timer = setTimeout(() => ($('toast').textContent = ''), 3500)
}
function transform() {
  board.style.transform =
    'translate(' + x + 'px,' + y + 'px) scale(' + zoom + ')'
  $('fit').textContent = Math.round(zoom * 100) + '%'
}
const originalBoard = [
  [0, 0, 0, 355],
  [4, 0, 337, 355],
  [10, 380, 0, 480],
  [7, 380, 451, 275],
  [9, 680, 451, 180],
  [2, 885, 0, 335],
  [6, 885, 322, 335],
]
const initialBoard = [
  [12, 0, 0, 315],
  [19, 0, 298, 315],
  [10, 339, 0, 455],
  [16, 339, 428, 205],
  [14, 566, 428, 228],
  [13, 818, 0, 330],
  [22, 818, 313, 330],
  [21, 1172, 0, 290],
  [26, 1172, 280, 290],
]
const layout = (entries) =>
  entries.map(([id, x, y, width]) => ({ id, x, y, width }))
const original = layout(originalBoard)
if (
  !state.board ||
  (state.board.length === original.length &&
    original.every((item) =>
      state.board.some(
        (ref) =>
          ref.id === item.id &&
          ref.x === item.x &&
          ref.y === item.y &&
          ref.width === item.width,
      ),
    ))
) {
  state.board = layout(initialBoard)
  save()
}
function fit() {
  const refs = state.board
  const minX = Math.min(...refs.map((r) => r.x), 0)
  const minY = Math.min(...refs.map((r) => r.y), 0)
  const maxX = Math.max(...refs.map((r) => r.x + r.width), 1)
  const maxY = Math.max(...refs.map((r) => r.y + (r.width * 341) / 384), 1)
  const area =
    space.clientHeight -
    (space.clientWidth <= 460 && window.formaDesktop
      ? 185
      : space.clientWidth <= 1000
        ? 150
        : 90)
  zoom = Math.min(
    1.15,
    (space.clientWidth - 44) / (maxX - minX),
    (area - 36) / (maxY - minY),
  )
  x = (space.clientWidth - (maxX + minX) * zoom) / 2
  y = (area - (maxY + minY) * zoom) / 2
  transform()
}
function scale(f, cx = space.clientWidth / 2, cy = space.clientHeight / 2) {
  const old = zoom
  zoom = Math.max(0.25, Math.min(2, zoom * f))
  x = cx + ((x - cx) * zoom) / old
  y = cy + ((y - cy) * zoom) / old
  transform()
}
space.onwheel = (e) => {
  e.preventDefault()
  scale(
    Math.exp(-e.deltaY * 0.001),
    e.clientX,
    e.clientY - space.getBoundingClientRect().top,
  )
}
space.onpointerdown = (e) => {
  if (e.target.closest('#toolbar,#selection,#tools')) return
  const el = e.target.closest('.reference')
  const ref = el && state.board.find((r) => r.id === Number(el.dataset.id))
  pan = {
    el,
    ref,
    startX: e.clientX,
    startY: e.clientY,
    x: ref?.x ?? x,
    y: ref?.y ?? y,
    moved: false,
  }
  space.setPointerCapture(e.pointerId)
}
space.onpointermove = (e) => {
  if (!pan) return
  const dx = e.clientX - pan.startX,
    dy = e.clientY - pan.startY
  if (!pan.moved && Math.hypot(dx, dy) < 4) return
  pan.moved = true
  if (pan.ref) {
    pan.ref.x = pan.x + dx / zoom
    pan.ref.y = pan.y + dy / zoom
    pan.el.style.left = pan.ref.x + 'px'
    pan.el.style.top = pan.ref.y + 'px'
    pan.el.style.zIndex = 2
  } else {
    x = pan.x + dx
    y = pan.y + dy
    transform()
  }
}
space.onpointerup = (e) => {
  if (!pan) return
  const { ref, moved } = pan
  pan = null
  if (!ref) return
  if (moved) {
    state.board = state.board.filter((r) => r !== ref).concat(ref)
    save()
    drawBoard()
  } else if (selection) toggleReference(ref.id)
  else inspect(ref.id)
}
space.onpointercancel = () => {
  pan = null
  drawBoard()
}
$('minus').onclick = () => scale(0.85)
$('plus').onclick = () => scale(1.18)
$('fit').onclick = $('home').onclick = $('canvas').onclick = fit
window.addEventListener('resize', fit)
fit()
function record(entries) {
  state.history.push(entries)
  save()
  refresh()
}
function refresh() {
  const history = state.history.flat()
  const result = recommend(catalog, history, state.words, state.palette)
  ranking = result.scores
  pair = result.pair
  $('count').textContent = state.saved.length
  drawBoard()
}
function drawBoard() {
  board.innerHTML = state.board
    .map(
      ({ id, x, y, width }) =>
        '<button class="reference" data-id="' +
        id +
        '" ' +
        (selection ? 'aria-pressed="' + selection.has(id) + '" ' : '') +
        'aria-label="' +
        piece(id).name +
        '" style="left:' +
        x +
        'px;top:' +
        y +
        'px;width:' +
        width +
        'px">' +
        photo(id) +
        '<span class="label">' +
        piece(id).name +
        '</span>' +
        (selection
          ? '<span class="pick-mark">' +
            (selection.has(id) ? '✓' : '+') +
            '</span>'
          : state.saved.includes(id)
            ? '<span class="pin"><i data-lucide="bookmark"></i></span>'
            : '') +
        '</button>',
    )
    .join('')
  icons()
}
let selection = null
function selectReferences(ids) {
  selection = ids ? new Set(ids) : null
  $('toolbar').hidden = !!selection
  $('selection').hidden = !selection
  $('selectionCount').textContent = selection?.size
    ? selection.size + ' of 3 selected'
    : 'Select up to 3 images'
  $('makeStudy').disabled = !selection?.size
  drawBoard()
}
function toggleReference(id) {
  if (selection.has(id)) selection.delete(id)
  else if (selection.size < 3) selection.add(id)
  else return showMessage('Remove a reference to select another.')
  selectReferences(selection)
}
board.onclick = (event) => {
  const reference = event.target.closest('.reference')
  if (!reference || event.detail) return
  const id = Number(reference.dataset.id)
  if (selection) toggleReference(id)
  else inspect(id)
}
$('combine').onclick = () => selectReferences([])
$('cancelMix').onclick = () => selectReferences(null)
$('makeStudy').onclick = () => {
  const ids = [...selection]
  selectReferences(null)
  const preset = presetFor(ids.map((id) => model(id)))
  open(
    '<small>SIMULATED GENERATION</small><h2>Building your study</h2><div class="mix-images">' +
      ids.map((id) => photo(id)).join('') +
      '</div><p id="mixStep" role="status">Reviewing your references</p><div class="track"><i id="mixProgress"></i></div><div class="bar"><button id="skipMix">Skip animation</button></div>',
  )
  const finish = () => showPreset(preset, ids)
  stopReel = previewSequence($('mixStep'), $('mixProgress'), finish)
  $('skipMix').onclick = finish
}
function showPreset(preset, ids) {
  open(
    '<small>DEMO · PREBUILT MODEL</small><h2>' +
      preset.name +
      '</h2><div class="stage" id="stage"></div><p>' +
      preset.description +
      ' Drag to rotate.</p><div class="bar"><button id="again">Change references</button><button id="keepMix" class="primary">Save to board</button></div>' +
      harnessLink,
  )
  viewer = studio($('stage'), preset)
  enableRotation($('stage'))
  $('again').onclick = () => {
    panel.close()
    selectReferences(ids)
  }
  $('keepMix').onclick = () => {
    const id = Math.min(0, ...state.board.map((r) => r.id)) - 1
    const x = Math.max(0, ...state.board.map((r) => r.x + r.width)) + 24
    const thumbnail = document.createElement('canvas')
    thumbnail.width = 384
    thumbnail.height = 341
    const canvas = viewer.canvas
    const scale = Math.min(
      thumbnail.width / canvas.width,
      thumbnail.height / canvas.height,
    )
    const width = canvas.width * scale
    const height = canvas.height * scale
    const ctx = thumbnail.getContext('2d')
    ctx.fillStyle = '#eeeae3'
    ctx.fillRect(0, 0, thumbnail.width, thumbnail.height)
    ctx.drawImage(
      canvas,
      (thumbnail.width - width) / 2,
      (thumbnail.height - height) / 2,
      width,
      height,
    )
    const image = thumbnail.toDataURL('image/jpeg', 0.84)
    state.board.push({
      id,
      x,
      y: 0,
      width: 320,
      image,
      ...preset,
      material: 'Prebuilt study',
    })
    const sources = ids.filter((id) => id >= 0)
    if (sources.length)
      record(
        sources.map((id) => ({
          id,
          kind: 'study',
          weight: 0.65,
          model: preset,
        })),
      )
    else save()
    fit()
    panel.close()
  }
}
function addReference(id) {
  const exists = state.board.find((r) => r.id === id)
  if (exists) {
    x = space.clientWidth / 2 - (exists.x + exists.width / 2) * zoom
    y = space.clientHeight / 2 - (exists.y + exists.width * 0.44) * zoom
    transform()
  } else {
    const width = 280
    const right = Math.max(0, ...state.board.map((r) => r.x + r.width))
    state.board.push({ id, x: right + 24, y: 0, width })
    save()
    fit()
  }
  panel.close()
}
function inspect(id) {
  const ref = state.board.find((r) => r.id === id)
  open(
    '<small>' +
      piece(id).material +
      '</small><h2>' +
      piece(id).name +
      '</h2><div class="reference-photo">' +
      photo(id) +
      '</div><div class="bar"><button id="savePiece">' +
      (state.saved.includes(id) ? 'Saved' : 'Save') +
      '</button><button id="generate">Generate</button><button id="explore" class="primary">Explore in 3D</button></div><div class="bar"><label>Size <input type="range" min="140" max="720" id="size" value="' +
      ref.width +
      '"></label><button id="removeRef">Remove from board</button></div>',
  )
  $('size').oninput = () => {
    ref.width = Number($('size').value)
    save()
    drawBoard()
  }
  if (id < 0) $('savePiece').remove()
  else $('savePiece').onclick = () => bookmark(id)
  $('generate').onclick = () => generate(id)
  if (ref.file && !model(id).parts) {
    $('generate').textContent = 'Vary image'
    $('explore').textContent = 'Generate 3D'
    $('explore').onclick = () => generate(id)
  } else $('explore').onclick = () => study(id)
  $('removeRef').onclick = () => {
    state.board = state.board.filter((r) => r !== ref)
    if (id < 0) delete state.models[id]
    save()
    panel.close()
  }
}
$('add').onclick = () => {
  const categories = ['All', ...new Set(catalog.map((item) => item.category))]
  open(
    '<h2>Furniture library</h2><div id="categories" aria-label="Furniture categories">' +
      categories
        .map(
          (category) =>
            '<button aria-pressed="false">' + category + '</button>',
        )
        .join('') +
      '</div><div class="grid" id="library"></div>',
  )
  const filters = $('categories').querySelectorAll('button')
  const show = (selected) => {
    filters.forEach((button) =>
      button.setAttribute('aria-pressed', button === selected),
    )
    $('library').innerHTML = ranking
      .filter(
        ({ id }) =>
          selected.textContent === 'All' ||
          catalog[id].category === selected.textContent,
      )
      .map(({ id }) => card(id, 'add'))
      .join('')
  }
  filters.forEach((button) => (button.onclick = () => show(button)))
  show(filters[0])
}
$('style').onclick = () => {
  open(
    '<small>OPTIONAL</small><h2>Palette & mood</h2><div id="pills">' +
      words
        .map(
          (word, i) =>
            '<button data-word="' +
            i +
            '" class="' +
            (state.words.includes(i) ? 'chosen' : '') +
            '">' +
            word +
            '</button>',
        )
        .join('') +
      '</div><div id="colors">' +
      palettes
        .map(
          ([name, ...colors], i) =>
            '<button data-palette="' +
            i +
            '" aria-label="' +
            name +
            '" title="' +
            name +
            '" class="' +
            (state.palette === i ? 'chosen' : '') +
            '">' +
            colors.map((c) => '<i style="background:' + c + '"></i>').join('') +
            '</button>',
        )
        .join('') +
      '</div><button class="primary" id="done">Done</button>',
  )
  $('done').onclick = () => panel.close()
}
function model(id) {
  return { ...piece(id), ...state.models[id] }
}
function choose(ids) {
  record(
    pair.map((id) => ({
      id,
      weight: ids.includes(id) ? 1 : -0.75,
      kind: 'pair',
    })),
  )
  if (state.history.filter((e) => e[0].kind === 'pair').length === 6) profile()
  else compare()
}
function compare() {
  const round = state.history.filter((e) => e[0].kind === 'pair').length + 1
  open(
    '<small>PAIR ' +
      String(round).padStart(2, '0') +
      '</small><h2>Which would you keep?</h2><div id="pair">' +
      pair.map((id) => card(id, 'pick')).join('') +
      '</div><div class="actions"><button id="undo">Undo</button><button id="skip">Neither</button><button id="both">Both</button></div>',
  )
  $('both').onclick = () => choose(pair)
  $('skip').onclick = () => choose([])
  $('undo').disabled = !state.history.some((e) => e[0].kind === 'pair')
  $('undo').onclick = () => {
    const index = state.history.findLastIndex((e) => e[0].kind === 'pair')
    state.history.splice(index, 1)
    save()
    refresh()
    compare()
  }
}
$('compare').onclick = compare
function open(html) {
  stopReel?.()
  stopReel = null
  viewer?.dispose()
  viewer = null
  content.innerHTML = html
  if (!panel.open) panel.showModal()
  icons()
}
$('close').onclick = () => panel.close()
panel.onclose = () => {
  stopReel?.()
  stopReel = null
  viewer?.dispose()
  viewer = null
  refresh()
}
function profile() {
  const choices = state.history.flat()
  const positives = choices.filter((e) => e.weight > 0)
  const picks = [...new Set(positives.map((e) => e.id))]
  const seen = choices.length
  const grid = ranking
    .slice(0, 6)
    .map(({ id }) => card(id, 'add'))
    .join('')
  open(
    '<small>TASTE PROFILE</small><h2>Your collection</h2><p>' +
      seen +
      ' signals · ' +
      picks.length +
      ' preferred pieces · ' +
      state.saved.length +
      ' saved. Your matches use color, contrast and texture. Save a piece to give it more weight.</p><div class="grid">' +
      grid +
      '</div><div class="bar"><button id="reset">Reset taste</button><button id="edit">Edit signals</button><button class="primary" id="startReels">Play reels</button></div>',
  )
  $('startReels').onclick = reels
  $('reset').onclick = () => {
    state.history = []
    state.words = []
    state.palette = -1
    state.saved = []
    save()
    panel.close()
  }
  $('edit').onclick = () => {
    open(
      '<small>TASTE PROFILE</small><h2>Recent choices</h2><p>Remove a choice to recalculate your matches.</p>' +
        state.history
          .map(
            (items, i) =>
              '<div class="detail">' +
              items.map((e) => photo(e.id)).join('') +
              '<span>' +
              items[0].kind +
              '</span><button data-remove="' +
              i +
              '">Remove</button></div>',
          )
          .join(''),
    )
  }
}
$('profile').onclick = profile
$('saved').onclick = () =>
  open(
    '<small>COLLECTION</small><h2>Saved pieces</h2><p>' +
      (state.saved.length
        ? 'Select a piece to find it on the board.'
        : 'Save pieces in the 3D viewer or reels to collect them here.') +
      '</p><div class="grid">' +
      state.saved.map((id) => card(id, 'view')).join('') +
      '</div>',
  )
function bookmark(id) {
  const was = state.saved.includes(id)
  state.saved = was ? state.saved.filter((x) => x !== id) : [...state.saved, id]
  if (was)
    state.history = state.history.filter(
      (e) => !(e[0].kind === 'save' && e[0].id === id),
    )
  else state.history.push([{ id, kind: 'save', weight: 1.4, model: model(id) }])
  save()
  refresh()
  $('savePiece').textContent = was ? 'Save' : 'Saved'
}
function study(id) {
  const custom = model(id).parts
  open(
    '<small>3D STUDY</small><h2>' +
      piece(id).name +
      '</h2><div class="stage" id="stage"></div><p>Drag to rotate. ' +
      (custom
        ? 'Surface textures sampled from your reference.'
        : 'Adjust the proportions and finish, or render a short video.') +
      '</p><div class="bar"><button id="savePiece">' +
      (state.saved.includes(id) ? 'Saved' : 'Save') +
      '</button><button id="render">Render clip</button><button id="generate" class="primary">Generate</button></div><div class="bar"><label>Width <input id="width" type="range" min="70" max="140" value="' +
      (model(id).scale || 1) * 100 +
      '"></label><label>Finish <input id="finish" type="color" value="#' +
      model(id).color.toString(16).padStart(6, '0') +
      '"></label></div>',
  )
  const stage = $('stage')
  viewer = studio(stage, model(id))
  enableRotation(stage)
  if (id < 0) $('savePiece').remove()
  else $('savePiece').onclick = () => bookmark(id)
  $('generate').onclick = () => generate(id)
  $('render').onclick = () => clip(id)
  if (custom) {
    const button = document.createElement('button')
    button.textContent = 'Export GLB'
    $('render').before(button)
    content.insertAdjacentHTML(
      'beforeend',
      '<p id="exportStatus" role="status"></p>',
    )
    button.onclick = async () => {
      const current = viewer
      button.disabled = true
      try {
        const { GLTFExporter } = await import('/vendor/GLTFExporter.js')
        if (viewer !== current) return
        if (current.group.children.some((mesh) => !mesh.material.map)) {
          throw Error('Wait for textures to finish loading.')
        }
        const data = await new GLTFExporter().parseAsync(current.group, {
          binary: true,
        })
        const link = document.createElement('a')
        link.href = URL.createObjectURL(
          new Blob([data], { type: 'model/gltf-binary' }),
        )
        link.download = 'forma-study.glb'
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 30000)
      } catch (error) {
        button.textContent = 'Retry export'
        if ($('exportStatus')) $('exportStatus').textContent = error.message
      } finally {
        button.disabled = false
      }
    }
  }
  const customize = () => {
    state.models[id] = {
      shape: model(id).shape,
      scale: $('width').value / 100,
      color: parseInt($('finish').value.slice(1), 16),
    }
    save()
    viewer.dispose()
    viewer = studio(stage, model(id))
  }
  if (custom) $('width').closest('.bar').remove()
  else $('width').onchange = $('finish').onchange = customize
}
function enableRotation(stage) {
  let angle = 0.58,
    anchor
  stage.onpointerdown = (e) => {
    anchor = e.clientX
    stage.setPointerCapture(e.pointerId)
  }
  stage.onpointermove = (e) => {
    if (anchor !== undefined) {
      angle += (e.clientX - anchor) * 0.013
      anchor = e.clientX
      viewer.draw(angle)
    }
  }
  stage.onpointerup = () => (anchor = undefined)
}
const harnessLink =
  '<a class="setup" href="https://github.com/Shellishack/scour-demo#electron-and-local-codex" target="_blank" rel="noopener noreferrer">Live generation with Codex CLI · Electron setup ↗</a>'

$('design').hidden = !window.formaDesktop
$('design').onclick = () => generate()
window.onFormaExport?.((file) => {
  const message = file
    ? 'Saved to Downloads: ' + file
    : 'Export failed. Try again.'
  if ($('exportStatus')) $('exportStatus').textContent = message
  else showMessage(message)
})
let generating = false
async function requestDesign(body, status) {
  const response = await fetch('/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) throw Error((await response.json()).error)
  let pending = ''
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    pending += value
    const lines = pending.split('\n')
    pending = lines.pop()
    for (const line of lines) {
      const data = JSON.parse(line)
      if (data.error) throw Error(data.error)
      if (data.status) status.textContent = data.status
      else return data
    }
  }
  throw Error('The local generation session ended early.')
}

function generate(id) {
  if (!window.formaDesktop) {
    panel.close()
    selectReferences([id])
    showMessage(
      'Web preview uses prebuilt models. Live generation requires Electron and Codex CLI.',
    )
    return
  }
  if (generating) return showMessage('Your design is still generating.')
  const source = id == null ? null : piece(id)
  let reference = source
    ? (source.file ?? source.image ?? state.images[id] ?? id)
    : null
  open(
    '<small>CODEX CLI</small><h2>Design studio</h2><div id="designSource">' +
      (source ? photo(id) : '') +
      '</div><label>Reference image <input id="designFile" type="file" accept="image/png,image/jpeg,image/webp"></label>' +
      '<button id="clearSource" hidden>Remove image</button>' +
      '<label for="prompt">Design brief</label><textarea id="prompt" maxlength="600" rows="3" placeholder="Describe a piece or a change to your reference…"></textarea>' +
      '<div class="bar"><button id="makeImage" class="primary">Generate image</button><button id="makeModel">Generate 3D</button></div><p id="status" role="status"></p>',
  )
  const status = $('status'),
    input = $('designFile'),
    prompt = $('prompt')
  const update = () => {
    $('clearSource').hidden = reference == null
    $('makeModel').disabled = generating || reference == null
    $('makeImage').disabled =
      generating || (!prompt.value.trim() && reference == null)
    prompt.placeholder =
      reference == null
        ? 'Describe a piece of furniture…'
        : 'Optional. Describe a change or leave blank for a close match.'
  }
  update()
  prompt.oninput = update
  input.onchange = async () => {
    const file = input.files[0]
    if (!file) return
    if (
      file.size > 20000000 ||
      !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)
    ) {
      status.textContent = 'Choose a PNG, JPEG or WebP up to 20 MB.'
      input.value = ''
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (!input.isConnected || input.files[0] !== file) return
      reference = reader.result
      const image = new Image()
      image.src = reference
      $('designSource').replaceChildren(image)
      status.textContent = ''
      update()
    }
    reader.readAsDataURL(file)
  }
  $('clearSource').onclick = () => {
    reference = null
    input.value = ''
    $('designSource').replaceChildren()
    update()
  }
  const run = async (type) => {
    generating = true
    update()
    input.disabled = prompt.disabled = $('clearSource').disabled = true
    status.textContent = 'Starting local Codex CLI…'
    try {
      const data = await requestDesign(
        { type, reference, prompt: prompt.value.trim() },
        status,
      )
      const nextId = Math.min(0, ...state.board.map((r) => r.id)) - 1
      const right = Math.max(0, ...state.board.map((r) => r.x + r.width))
      const file = data.image ?? data.model.texture
      const entry = {
        id: nextId,
        x: right + 24,
        y: 0,
        width: 320,
        file,
        name: data.image ? 'Design image' : 'Textured study',
        material: data.image ? 'Generated image' : 'Generated 3D model',
      }
      if (data.model) state.models[nextId] = data.model
      state.board.push(entry)
      save()
      refresh()
      fit()
      generating = false
      if (panel.open && status.isConnected) {
        if (data.model) study(nextId)
        else generate(nextId)
      } else showMessage('Your design is ready on the board.')
    } catch (error) {
      status.textContent = error.message
      if (!status.isConnected) showMessage(error.message)
    } finally {
      generating = false
      if (status.isConnected) {
        input.disabled = prompt.disabled = $('clearSource').disabled = false
        update()
      }
    }
  }
  $('makeImage').onclick = () => run('image')
  $('makeModel').onclick = () => run('model')
}
function clip(id) {
  if (!window.MediaRecorder || !viewer.canvas.captureStream) {
    showMessage('Video recording requires Chromium.')
    return
  }
  const stream = viewer.canvas.captureStream(30)
  const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' })
  const chunks = []
  const start = performance.now(),
    current = viewer
  recorder.ondataavailable = (e) => chunks.push(e.data)
  recorder.onstop = () => {
    stream.getTracks().forEach((t) => t.stop())
    if (!panel.open || viewer !== current) return
    const url = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }))
    open(
      '<small>RENDERED CLIP</small><h2>' +
        piece(id).name +
        '</h2><video style="width:100%" controls loop autoplay muted></video><div class="bar"><a download="forma-' +
        id +
        '.webm" href="' +
        url +
        '">Download video</a><button id="back">Back to study</button></div>',
    )
    content.querySelector('video').src = url
    $('back').onclick = () => study(id)
    stopReel = () => URL.revokeObjectURL(url)
  }
  recorder.start()
  $('render').disabled = true
  function frame(now) {
    const t = (now - start) / 6000
    if (t >= 1 || viewer !== current || !panel.open) {
      recorder.stop()
      return
    }
    current.draw(t * Math.PI * 2)
    $('render').textContent = 'Rendering ' + Math.floor(t * 100) + '%'
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
function reels() {
  let queue = ranking.map((o) => o.id),
    seen = new Set(),
    id
  function next(direction) {
    if (direction) record([{ id, kind: 'swipe', weight: direction }])
    stopReel?.()
    stopReel = null
    const candidates = ranking.map((o) => o.id).filter((i) => !seen.has(i))
    if (!candidates.length) {
      profile()
      return
    }
    id = candidates[0]
    seen.add(id)
    open(
      '<small>REELS · ' +
        seen.size +
        ' / ' +
        queue.length +
        '</small><h2>' +
        catalog[id].name +
        '</h2><div id="stage" class="stage"></div><div class="track"><i id="progress"></i></div><p>Swipe left to pass or right to save. Watch time helps refine your next picks.</p><div class="bar"><button id="pass">Pass</button><button id="savePiece">' +
        (state.saved.includes(id) ? 'Saved' : 'Save') +
        '</button><button id="forward" class="primary">Next</button></div>',
    )
    const stage = $('stage')
    viewer = studio(stage, model(id))
    const canvas = viewer.canvas
    let time = 0,
      last = performance.now(),
      frame,
      anchor,
      video,
      recorder,
      url
    if (
      window.MediaRecorder?.isTypeSupported('video/webm') &&
      canvas.captureStream
    ) {
      const stream = canvas.captureStream(24)
      const chunks = []
      recorder = new MediaRecorder(stream, { mimeType: 'video/webm' })
      recorder.ondataavailable = (e) => chunks.push(e.data)
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        if (!stage.isConnected || !panel.open) return
        url = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }))
        video = document.createElement('video')
        video.muted = video.loop = video.autoplay = video.playsInline = true
        video.src = url
        video.onplaying = () => stage.replaceChildren(video)
        video.play().catch(() => {
          video = null
        })
      }
      recorder.start()
    }
    function loop(now) {
      if (!document.hidden) time += Math.min(now - last, 500)
      last = now
      if (!video) viewer.draw(0.55 + (time * Math.PI) / 4000)
      if (time >= 8000 && recorder?.state === 'recording') recorder.stop()
      $('progress').style.width = (time % 8000) / 80 + '%'
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    stopReel = () => {
      cancelAnimationFrame(frame)
      if (recorder?.state === 'recording') recorder.stop()
      if (url) URL.revokeObjectURL(url)
      if (time > 1800)
        record([
          {
            id,
            kind: 'watch',
            weight: Math.min(0.35, time / 22000),
            model: model(id),
          },
        ])
    }
    const keep = () => {
      if (!state.saved.includes(id)) bookmark(id)
      next(0)
    }
    $('pass').onclick = () => next(-1)
    $('savePiece').onclick = keep
    $('forward').onclick = () => next(0)
    stage.onpointerdown = (e) => {
      anchor = e.clientX
      stage.setPointerCapture(e.pointerId)
    }
    stage.onpointerup = (e) => {
      if (e.clientX - anchor > 50) keep()
      else if (e.clientX - anchor < -50) next(-1)
    }
  }
  next(0)
}
$('feed').onclick = reels
document.addEventListener('click', (e) => {
  const d = e.target.closest('button')?.dataset
  if (!d) return
  if (d.add !== undefined) return addReference(+d.add)
  if (d.word !== undefined) {
    const i = +d.word
    state.words = state.words.includes(i)
      ? state.words.filter((x) => x !== i)
      : [...state.words, i]
  } else if (d.palette !== undefined)
    state.palette = state.palette === +d.palette ? -1 : +d.palette
  else if (d.pick !== undefined) return choose([+d.pick])
  else if (d.view !== undefined) return study(+d.view)
  else if (d.remove !== undefined) {
    const [removed] = state.history.splice(+d.remove, 1)
    if (removed[0].kind === 'save')
      state.saved = state.saved.filter((id) => id !== removed[0].id)
    refresh()
    profile()
  } else return
  save()
  refresh()
  if (d.word !== undefined || d.palette !== undefined) $('style').onclick()
})
const sheet = new Image()
sheet.src = '/studies.png'
async function loadVector(id) {
  const source = state.images[id]
    ? '/generated/' + state.images[id]
    : catalog[id].photo
  const image = source ? new Image() : sheet
  if (source) image.src = source
  try {
    await image.decode()
  } catch {
    if (!state.images[id]) throw Error('Unable to load the reference library')
    delete state.images[id]
    return loadVector(id)
  }
  const c = document.createElement('canvas')
  c.width = c.height = 32
  const ctx = c.getContext('2d')
  if (image === sheet)
    ctx.drawImage(
      image,
      (id % 4) * 384,
      Math.floor(id / 4) * 341,
      384,
      341,
      0,
      0,
      32,
      32,
    )
  else ctx.drawImage(image, 0, 0, 32, 32)
  catalog[id].vector = visual(ctx.getImageData(0, 0, 32, 32).data)
}
await Promise.all(catalog.map((o) => loadVector(o.id)))
const entries = await fetch('/api/catalog')
  .then((r) => r.json())
  .catch(() => [])
for (const entry of entries) {
  const piece = catalog[entry.slot]
  if (!piece) continue
  piece.name = String(entry.name).replace(
    /[&<>]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c],
  )
  piece.material = String(entry.material).replace(
    /[&<>]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c],
  )
  if (/^#[a-f0-9]{6}$/i.test(entry.finish))
    piece.color = parseInt(entry.finish.slice(1), 16)
}
refresh()
