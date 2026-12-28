import { mobileGallery, lookPhoto } from './explore.mjs'
import { combineItems, recipeSources } from './preview.mjs'
import { catalog, palettes, words, visual, recommend } from './taste.mjs'
import { studio } from './objects.mjs'
import { roomView } from './room.mjs'
const $ = (id) => document.getElementById(id)
const icons = () => window.lucide.createIcons()
const projects = JSON.parse(
  localStorage.getItem('forma-projects') || 'null',
) || [{ key: 'forma-v1', name: 'Living room' }]
let active =
  projects.find((p) => p.key === localStorage.getItem('forma-active')) ||
  projects[0]
const loadBoard = (project) =>
  JSON.parse(localStorage.getItem(project.key) || 'null') || {
    ...(project.key === 'forma-v1' ? {} : { board: [], phoneStarted: true }),
    words: [],
    palette: -1,
    history: [],
    saved: [],
    models: {},
    images: {},
  }
let state = loadBoard(active)
$('projectName').textContent = active.name
let phoneMode = false
const save = () => {
  const board = state.board?.map(({ x, y, width, ...ref }) =>
    phoneMode
      ? { ...ref, ...(ref.wide || { x, y, width }), phone: { x, y, width } }
      : { ...ref, x, y, width },
  )
  localStorage.setItem(active.key, JSON.stringify({ ...state, board }))
}
const board = $('board'),
  space = $('space'),
  panel = $('panel'),
  content = $('content')
const mobile = matchMedia('(max-width: 700px)')
const touches = new Map()
let focused = null
let pinch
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
  piece(id)?.look != null
    ? lookPhoto(piece(id).look)
    : id < 0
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
  // Keep the grid anchored to the board origin. At overview scales,
  // show every other line of dots until the pattern is legible again.
  let pitch = 21 * zoom
  while (pitch > 0 && pitch < 10) pitch *= 2
  space.style.backgroundSize = pitch + 'px ' + pitch + 'px'
  space.style.backgroundPosition =
    x - pitch / 2 + 'px ' + (y - pitch / 2) + 'px'
  $('fit').textContent = Math.round(zoom * 100) + '%'
  positionActions()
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
// Keep the same collection, but remember its arrangement at each breakpoint.
const phoneLayout = layout([
  [13, 0, 0, 350],
  [12, 372, -112, 167],
  [16, 10, 350, 166],
  [15, 200, 390, 332],
  [2, -212, -335, 288],
  [19, 467, -397, 286],
  [7, 480, 650, 300],
  [6, -180, 675, 290],
])

function arrange(phone) {
  if (phone === phoneMode) return
  const destination = phone ? 'phone' : 'wide'
  const source = phone ? 'wide' : 'phone'
  let end = 640
  for (const ref of state.board) {
    ref[source] = { x: ref.x, y: ref.y, width: ref.width }
    const target =
      ref[destination] || (phone && phoneLayout.find((p) => p.id === ref.id))
    if (target) Object.assign(ref, target)
    else {
      ref.x = end
      ref.y = 0
    }
    end = Math.max(end, ref.x + ref.width + 28)
  }
  phoneMode = phone
}
function seedPhone() {
  if (!state.phoneStarted) {
    for (const item of phoneLayout) {
      if (!state.board.some((p) => p.id === item.id))
        state.board.push({
          ...item,
          x: Math.max(...state.board.map((p) => p.x + p.width), 0) + 24,
          y: 0,
        })
    }
    state.phoneStarted = true
    save()
  }
}
if (mobile.matches) seedPhone()
arrange(mobile.matches)
function fit(overview = false) {
  const refs = state.board
  if (
    mobile.matches &&
    active.key === 'forma-v1' &&
    !overview &&
    refs.some((p) => p.id === 13)
  ) {
    const height = space.clientHeight - 65
    zoom = Math.min(space.clientWidth / 595, height / 895)
    x = (space.clientWidth - 548 * zoom) / 2
    y = (height - 895 * zoom) / 2 + 215 * zoom
    transform()
    return
  }
  const minX = Math.min(...refs.map((r) => r.x), 0)
  const minY = Math.min(...refs.map((r) => r.y), 0)
  const maxX = Math.max(...refs.map((r) => r.x + r.width), 1)
  const maxY = Math.max(
    ...refs.map(
      (r) =>
        r.y +
        r.width *
          (mobile.matches
            ? { 12: 1.88, 16: 1.65, 15: 0.64 }[r.id] || 0.888
            : 0.888),
    ),
    1,
  )
  const area =
    space.clientHeight -
    (mobile.matches
      ? 128
      : space.clientWidth <= 460 && window.formaDesktop
        ? 185
        : space.clientWidth <= 1000
          ? 150
          : 90)
  zoom = Math.min(
    1.15,
    (space.clientWidth - 44) / (maxX - minX),
    (area - 36) / (maxY - minY),
  )
  if (mobile.matches && !overview && active.key === 'forma-v1')
    zoom = Math.max(zoom, Math.min(0.52, (area - 40) / (maxY - minY)))
  x = (space.clientWidth - (maxX + minX) * zoom) / 2
  y = (area - (maxY + minY) * zoom) / 2
  transform()
}
function scale(f, cx = space.clientWidth / 2, cy = space.clientHeight / 2) {
  const old = zoom
  zoom = Math.max(0.12, Math.min(3, zoom * f))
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
function gesture() {
  const [a, b] = touches.values()
  const rect = space.getBoundingClientRect()
  return {
    x: (a.clientX + b.clientX) / 2 - rect.left,
    y: (a.clientY + b.clientY) / 2 - rect.top,
    distance: Math.max(
      1,
      Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
    ),
  }
}
space.onpointerdown = (e) => {
  if (
    e.target.closest(
      '#toolbar,#selection,#tools,#referenceActions,#swatchStrip',
    )
  )
    return
  if (e.pointerType === 'touch') {
    touches.set(e.pointerId, e)
    if (touches.size >= 2) {
      if (pan?.ref && pan.moved) {
        pan.ref.x = pan.x
        pan.ref.y = pan.y
        pan.ref.width = pan.width
      }
      pan = null
      pinch = gesture()
      focusPiece(null)
      return
    }
  }
  const el = e.target.closest('.reference')
  const ref = el && state.board.find((r) => r.id === Number(el.dataset.id))
  pan = {
    pointer: e.pointerId,
    width: ref?.width,
    resize: e.target.closest('.resize-grip'),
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
  if (touches.has(e.pointerId)) touches.set(e.pointerId, e)
  if (pinch && touches.size >= 2) {
    const current = gesture()
    x += current.x - pinch.x
    y += current.y - pinch.y
    scale(current.distance / pinch.distance, current.x, current.y)
    pinch = current
    return
  }
  if (!pan || pan.pointer !== e.pointerId) return
  const dx = e.clientX - pan.startX,
    dy = e.clientY - pan.startY
  if (!pan.moved && Math.hypot(dx, dy) < 4) return
  pan.moved = true
  if (pan.resize) {
    pan.ref.width = Math.max(140, Math.min(720, pan.width + dx / zoom))
    pan.el.style.width = pan.ref.width + 'px'
    positionActions()
  } else if (pan.ref) {
    pan.ref.x = pan.x + dx / zoom
    pan.ref.y = pan.y + dy / zoom
    pan.el.style.left = pan.ref.x + 'px'
    pan.el.style.top = pan.ref.y + 'px'
    pan.el.style.zIndex = 2
    positionActions()
  } else {
    x = pan.x + dx
    y = pan.y + dy
    transform()
  }
}
space.onpointerup = (e) => {
  touches.delete(e.pointerId)
  if (touches.size < 2) pinch = null
  if (!pan || pan.pointer !== e.pointerId) return
  const { ref, moved } = pan
  pan = null
  if (!ref) {
    if (focused !== null) focusPiece(null)
    return
  }
  if (moved) {
    state.board = state.board.filter((r) => r !== ref).concat(ref)
    save()
    drawBoard()
  } else if (selection) toggleReference(ref.id)
  else if (mobile.matches) focusPiece(ref.id)
  else inspect(ref.id)
}
space.onpointercancel = (e) => {
  touches.delete(e.pointerId)
  pinch = null
  if (pan?.ref) Object.assign(pan.ref, { x: pan.x, y: pan.y, width: pan.width })
  pan = null
  drawBoard()
}
$('minus').onclick = () => scale(0.85)
$('plus').onclick = () => scale(1.18)
$('fit').onclick = $('home').onclick = () => {
  focusPiece(null)
  fit(true)
}
$('canvas').onclick = () => {
  focusPiece(null)
  fit()
}
window.addEventListener('resize', positionActions)
mobile.addEventListener('change', () => {
  if (mobile.matches) seedPhone()
  arrange(mobile.matches)
  focusPiece(null)
  fit()
})
fit()
function record(entries) {
  state.history.push(entries)
  save()
  refresh()
}
function refresh() {
  const history = state.history
    .flat()
    .concat(
      state.board
        .filter((r) => r.id >= 0 && r.traits?.length)
        .map((r) => ({ id: r.id, traits: r.traits, weight: 0.25 })),
    )
  const result = recommend(catalog, history, state.words, state.palette)
  ranking = result.scores
  pair = result.pair
  $('count').textContent = state.saved.length
  drawBoard()
}
function drawBoard() {
  space.classList.toggle('emptyBoard', !state.board.length)
  board.innerHTML = state.board
    .map(
      ({ id, x, y, width, traits }) =>
        '<button class="reference' +
        (focused === id ? ' focused' : '') +
        '" data-id="' +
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
        (traits?.length
          ? '<span class="traitBadge">' + traits.join(' · ') + '</span>'
          : '') +
        (focused === id ? '<span class="resize-grip"></span>' : '') +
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
  if (mobile.matches && active.key === 'forma-v1') {
    const palette =
      state.palette < 0
        ? ['#96371b', '#66633a', '#ddc8b2', '#322922']
        : palettes[state.palette].slice(1, 5)
    board.insertAdjacentHTML(
      'beforeend',
      '<button id="swatchStrip" aria-label="Edit colors">' +
        palette.map((c) => '<i style="background:' + c + '"></i>').join('') +
        '</button>',
    )
    $('swatchStrip').onclick = () => $('style').click()
  }
  icons()
  positionActions()
}
function positionActions() {
  const actions = $('referenceActions')
  const active = board.querySelector('.focused')
  actions.hidden = !active || !mobile.matches
  if (actions.hidden) return
  const rect = active.getBoundingClientRect()
  const top = rect.bottom - space.getBoundingClientRect().top
  const maxY = space.clientHeight - 140
  const above =
    rect.top - space.getBoundingClientRect().top - actions.offsetHeight - 10
  actions.style.top =
    Math.max(
      8,
      Math.min(maxY, top + 10 > maxY && above > 0 ? above : top + 10),
    ) + 'px'
  actions.style.left =
    Math.max(
      8,
      Math.min(
        space.clientWidth - actions.offsetWidth - 8,
        rect.left + (rect.width - actions.offsetWidth) / 2,
      ),
    ) + 'px'
}
function focusPiece(id) {
  focused = id
  if (id !== null) {
    $('details').innerHTML =
      '<i data-lucide="' + (id < 0 ? 'ellipsis' : 'bookmark') + '"></i>'
    $('details').setAttribute(
      'aria-label',
      id < 0 ? 'Piece details' : state.saved.includes(id) ? 'Unsave' : 'Save',
    )
    $('details').setAttribute('aria-pressed', state.saved.includes(id))
    $('mixPiece').hidden = !!piece(id).marketUrl || piece(id).look != null
    $('viewPiece').lastChild.textContent =
      piece(id).marketUrl || piece(id).look != null
        ? 'View photo'
        : piece(id).file && !model(id).parts
          ? 'Generate 3D'
          : 'View in 3D'
  }
  drawBoard()
}
$('details').onclick = () => {
  if (focused < 0) return inspect(focused)
  const id = focused
  bookmark(id)
  focusPiece(id)
}
$('mixPiece').onclick = () => recipe([focused], piece(focused).sources)
$('viewPiece').onclick = () =>
  piece(focused).marketUrl || piece(focused).look != null
    ? inspect(focused)
    : piece(focused).file && !model(focused).parts
      ? generate(focused)
      : study(focused)
let selection = null
function selectReferences(ids) {
  focused = null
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
  if (piece(id).marketUrl || piece(id).look != null)
    return showMessage('Choose a studio item for 3D combinations.')
  if (selection.has(id)) selection.delete(id)
  else if (selection.size < 3) selection.add(id)
  else return showMessage('Remove a reference to select another.')
  selectReferences(selection)
}
board.ondblclick = (e) => {
  const el = e.target.closest('.reference')
  if (el && mobile.matches && !selection) inspect(Number(el.dataset.id))
}
board.onclick = (event) => {
  const reference = event.target.closest('.reference')
  if (!reference || event.detail) return
  const id = Number(reference.dataset.id)
  if (selection) toggleReference(id)
  else if (mobile.matches) focusPiece(id)
  else inspect(id)
}
$('combine').onclick = () => recipe()
$('cancelMix').onclick = () => selectReferences(null)
$('makeStudy').onclick = () => {
  const ids = [...selection]
  selectReferences(null)
  recipe(ids)
}
const roles = ['Shape', 'Texture', 'Color']
function switchProject(project) {
  if (active !== project) {
    save()
    active = project
    localStorage.setItem('forma-active', active.key)
    state = loadBoard(active)
    phoneMode = false
    if (mobile.matches) seedPhone()
    arrange(mobile.matches)
    $('projectName').textContent = active.name
    selectReferences(null)
    refresh()
    fit()
  }
}
function projectPicker(returnToGallery = false) {
  open(`<small>PROJECTS</small><h2>Your boards</h2><div id="boardList"></div>
 <form id="newBoard"><input placeholder="New project name" aria-label="New project name" maxlength="42" required><button class="primary">Create board</button></form>`)
  const choose = (p) => {
    switchProject(p)
    if (returnToGallery) gallery()
    else panel.close()
  }
  for (const p of projects) {
    const b = document.createElement('button')
    b.textContent = p.name
    b.setAttribute('aria-pressed', active === p)
    const n = (active === p ? state : loadBoard(p)).board?.length || 0
    const count = document.createElement('span')
    count.textContent = n + ' item' + (n === 1 ? '' : 's')
    b.append(count)
    b.onclick = () => choose(p)
    $('boardList').append(b)
  }
  $('newBoard').onsubmit = (e) => {
    e.preventDefault()
    const input = e.target.querySelector('input')
    const name = input.value.trim()
    if (
      !name ||
      projects.some((p) => p.name.toLowerCase() === name.toLowerCase())
    ) {
      input.setCustomValidity('Choose a unique project name.')
      input.reportValidity()
      input.oninput = () => input.setCustomValidity('')
      return
    }
    const project = { name, key: 'forma-board-' + crypto.randomUUID() }
    projects.push(project)
    localStorage.setItem('forma-projects', JSON.stringify(projects))
    choose(project)
  }
}
$('projects').onclick = () => projectPicker()
$('browse').onclick = $('add').onclick = () => gallery()
function exploreTabs(isReel) {
  const tabs = document.createElement('div')
  tabs.className = 'exploreTabs'
  tabs.setAttribute('role', 'group')
  tabs.setAttribute('aria-label', 'Explore')
  tabs.innerHTML =
    '<button aria-pressed="' +
    !isReel +
    '"><i data-lucide="layout-grid"></i>Gallery</button><button aria-pressed="' +
    isReel +
    '"><i data-lucide="play"></i>Reels</button>'
  if (isReel) tabs.firstChild.onclick = () => gallery()
  else tabs.lastChild.onclick = reels
  content.prepend(tabs)
  panel.scrollTop = 0
  icons()
}
let galleryCategory = 'All'
const importedPages = new Map()
function importScourPage(html) {
  // Template contents stay inert. Only extract text and validated public URLs.
  const template = document.createElement('template')
  template.innerHTML = html
  const items = new Map()
  for (const img of template.content.querySelectorAll('a[href] img[alt]')) {
    const image = img.getAttribute('src') || ''
    if (
      !/^https:\/\/files\.scour\.design\/variants\/[\w-]+\/[\w-]+$/.test(image)
    )
      continue
    let url
    try {
      url = new URL(
        img.closest('a').getAttribute('href'),
        'https://scour.design',
      )
    } catch {
      continue
    }
    if (
      url.origin !== 'https://scour.design' ||
      !/^\/products\/[\w%-]+$/.test(url.pathname)
    )
      continue
    const name = img.alt
      .replace(/[<>"&]/g, '')
      .trim()
      .slice(0, 140)
    const marketUrl = url.origin + url.pathname
    if (name) items.set(marketUrl, { name, image, marketUrl })
  }
  return [...items.values()]
}
function gallery(legacy = false) {
  if (mobile.matches && legacy !== true) {
    const find = (item) =>
      state.board.find((r) =>
        item.look != null
          ? r.look === item.look
          : item.marketUrl
            ? r.marketUrl === item.marketUrl
            : r.id === item.id,
      )
    return mobileGallery({
      open,
      panel,
      content,
      icons,
      project: active.name,
      changeProject: () => projectPicker(true),
      board: () => {
        panel.close()
        fit(true)
      },
      reels,
      room: () => showRoom(),
      saved: () => $('saved').click(),
      studio: { items: ranking.map(({ id }) => catalog[id]), view: study },
      photo,
      find,
      legacy: () => {
        galleryCategory = 'Scour'
        gallery(true)
      },
      collect(item) {
        const ref = find(item)
        if (ref) return addReference(ref.id)
        if (item.id != null) return placeReference(item.id)
        const details =
          item.look != null
            ? {
                look: item.look,
                name: item.name,
                material: item.source + ' · Concept reference',
              }
            : { ...item, material: item.source + ' · Photo reference' }
        placeReference(
          Math.min(0, ...state.board.map((r) => r.id)) - 1,
          details,
        )
      },
      traits(item, role) {
        placeReference(item.id)
        const ref = find(item),
          set = new Set(ref.traits)
        if (set.has(role)) set.delete(role)
        else set.add(role)
        ref.traits = [...set]
        save()
        refresh()
      },
    })
  }
  const categories = [
    'All',
    'Marketplace',
    ...new Set([...catalog.map((item) => item.category), 'Storage', 'Decor']),
    'Scour',
  ]
  open(`
 <button id="destination"><i data-lucide="folder"></i><strong></strong><i data-lucide="chevron-down"></i></button>
 <div id="categories" aria-label="Furniture categories"></div>
 <div id="market"></div>
 <div class="grid" id="library"></div>
 <div id="galleryFooter"><button id="toBoard">View board</button><button id="toMix" class="primary">Combine</button></div>`)
  panel.className = 'galleryPanel'
  exploreTabs(false)
  $('destination').querySelector('strong').textContent = active.name
  $('destination').onclick = () => projectPicker(true)
  $('toBoard').onclick = () => {
    fit(true)
    panel.close()
  }
  $('toMix').onclick = () => recipe()
  function update() {
    $('toBoard').textContent = 'View board (' + state.board.length + ')'
    $('toMix').disabled = !state.board.some((r) => r.id >= 0)
  }
  function show(category) {
    galleryCategory = category
    const market = $('market')
    market.replaceChildren()
    if (
      [
        'All',
        'Marketplace',
        'Tables',
        'Seating',
        'Lighting',
        'Storage',
        'Decor',
        'Scour',
      ].includes(category)
    ) {
      const local = category !== 'Scour'
      market.innerHTML =
        '<div class="sourceLine"><strong>Scour</strong><select aria-label="Scour category"><option value="tables">Tables · Asia</option><option value="seating">Seating</option><option value="storage">Storage</option><option value="lighting">Lighting</option><option value="decor">Decor</option><option value="outdoor">Outdoor</option></select><a target="_blank" rel="noopener noreferrer">Browse ↗</a></div><small role="status"></small><div class="marketGrid"></div><button class="more">Load more</button>'
      const select = market.querySelector('select'),
        status = market.querySelector('small'),
        grid = market.querySelector('.marketGrid'),
        more = market.querySelector('.more'),
        link = market.querySelector('a')
      let request = 0
      const importer = document.createElement('details')
      importer.innerHTML =
        '<summary>Import saved results</summary><p>Save a Scour results page as HTML only. Choose the file to show its photos in this category for this session.</p><input type="file" accept=".html,.htm" aria-label="Scour results HTML">'
      more.after(importer)
      if (local) {
        market.querySelector('strong').textContent = 'Marketplace'
        select.remove()
        link.remove()
        importer.remove()
      }
      let snapshot
      importer.querySelector('input').onchange = async (e) => {
        const file = e.target.files[0]
        const section = select.value
        if (!file) return
        if (file.size > 10000000)
          return showMessage('Choose a page under 10 MB.')
        const items = importScourPage(await file.text())
        if (!items.length)
          return showMessage('No Scour listings found. Save as HTML only.')
        importedPages.set(section, items)
        importer.open = false
        if (section === select.value) load(1)
      }
      async function load(page) {
        const current = ++request
        if (page === 1) grid.replaceChildren()
        more.hidden = true
        link.href = 'https://scour.design/' + select.value
        status.textContent = local ? 'Loading collection…' : 'Loading Scour…'
        try {
          const imported = !local && importedPages.get(select.value)
          let data
          if (local) {
            if (!snapshot) {
              const items = await (await fetch('/market/items.json')).json()
              snapshot = items.filter(
                (item) =>
                  category === 'All' ||
                  category === 'Marketplace' ||
                  item.category === category,
              )
            }
            const size = 20
            data = {
              items: snapshot.slice((page - 1) * size, page * size),
              more: snapshot.length > page * size,
            }
            more.textContent =
              'Show more (' + (snapshot.length - page * size) + ')'
          } else {
            const response = imported
              ? null
              : await fetch(
                  '/api/scour?section=' + select.value + '&page=' + page,
                )
            if (response && !response.ok) throw Error()
            data = imported
              ? { items: imported, url: link.href }
              : await response.json()
          }
          if (current !== request || !grid.isConnected) return
          if (!local) link.href = data.url
          status.textContent = local
            ? snapshot.length + ' items · Scour'
            : imported
              ? imported.length + ' imported listings'
              : data.live
                ? 'Live catalog'
                : data.items.length
                  ? '8 sample listings · Live feed unavailable'
                  : 'Live feed unavailable · Open Scour to browse'
          for (const item of data.items) {
            const tile = document.createElement('article')
            tile.innerHTML =
              '<a class="piece" target="_blank" rel="noopener noreferrer"><img loading="lazy" referrerpolicy="no-referrer"><strong></strong></a><button class="collect"></button>'
            tile.querySelector('a').href = item.marketUrl
            const img = tile.querySelector('img')
            img.src = item.image
            img.alt = item.name
            tile.querySelector('strong').textContent = item.name
            if (local) {
              const source = document.createElement('small')
              source.textContent = item.source + ' · ' + item.category
              tile.querySelector('a').append(source)
            }
            const button = tile.querySelector('button')
            const find = () =>
              state.board.find((r) => r.marketUrl === item.marketUrl)
            function sync() {
              const saved = !!find()
              button.textContent = saved ? '✓ On board' : '+ Collect item'
              button.setAttribute(
                'aria-label',
                (saved ? 'View ' : 'Collect ') + item.name,
              )
              button.setAttribute('aria-pressed', saved)
            }
            button.onclick = () => {
              if (find()) return addReference(find().id)
              placeReference(Math.min(0, ...state.board.map((r) => r.id)) - 1, {
                ...item,
                material: (item.source || 'Scour') + ' · Photo reference',
              })
              sync()
              update()
            }
            sync()
            grid.append(tile)
          }
          more.hidden = !data.more
          more.onclick = () => load(page + 1)
        } catch {
          if (current === request)
            status.textContent = local
              ? 'Local collection unavailable'
              : 'Catalog unavailable · Open Scour to browse'
        }
      }
      select.onchange = () => load(1)
      load(1)
      if (
        local &&
        (category === 'All' ||
          catalog.some((item) => item.category === category))
      )
        market.insertAdjacentHTML('beforeend', '<h3>Studio collection</h3>')
    }
    for (const button of $('categories').children)
      button.setAttribute('aria-pressed', button.textContent === category)
    $('library').replaceChildren()
    for (const { id } of ranking) {
      if (category !== 'All' && piece(id).category !== category) continue
      const tile = document.createElement('article')
      tile.innerHTML =
        card(id, 'view') +
        '<button class="collect"></button><div class="traitChoices"></div>'
      const collect = tile.querySelector('.collect')
      const traits = tile.querySelector('.traitChoices')
      function sync() {
        const entry = state.board.find((p) => p.id === id)
        collect.textContent = entry ? '✓ On board' : '+ Collect item'
        collect.setAttribute('aria-pressed', !!entry)
        collect.setAttribute(
          'aria-label',
          (entry ? 'View ' : 'Collect ') + piece(id).name,
        )
        for (const b of traits.children)
          b.setAttribute(
            'aria-pressed',
            entry?.traits?.includes(b.textContent) || false,
          )
        update()
      }
      collect.onclick = () => {
        if (state.board.some((p) => p.id === id)) return addReference(id)
        placeReference(id)
        sync()
      }
      for (const role of roles) {
        const b = document.createElement('button')
        b.textContent = role
        b.setAttribute('aria-label', role + ' of ' + piece(id).name)
        b.onclick = () => {
          placeReference(id)
          const entry = state.board.find((p) => p.id === id)
          const chosen = new Set(entry.traits || [])
          if (chosen.has(role)) chosen.delete(role)
          else chosen.add(role)
          entry.traits = [...chosen]
          save()
          refresh()
          sync()
        }
        traits.append(b)
      }
      sync()
      $('library').append(tile)
    }
  }
  for (const category of categories) {
    const b = document.createElement('button')
    b.textContent = category
    b.onclick = () => show(category)
    $('categories').append(b)
  }
  show(galleryCategory)
  update()
}
function recipe(ids = [], previous) {
  const items = state.board.filter((r) => r.id >= 0)
  if (!items.length) return gallery()
  const chosen = recipeSources(items, ids, previous)
  open(`<small>DESIGN FROM REFERENCES</small><h2>Combine</h2>
 <div class="stage" id="mixStage"></div>
 <div id="recipeFields"></div>
 <div class="bar"><button id="findMore">Explore</button><button id="keepMix" class="primary">Save to board</button></div>`)
  panel.className = 'recipePanel'
  const fields = {}
  let design
  function renderMix() {
    const form = model(chosen.Shape),
      surface = model(chosen.Texture),
      tint = model(chosen.Color)
    design = combineItems(form, surface, tint)
    for (const role of roles) {
      const field = fields[role]
      field.querySelector('.sample').innerHTML = photo(chosen[role])
      field.querySelector('select').value = chosen[role]
      field.querySelector('small').textContent = (
        role === 'Texture'
          ? surface.material
          : role === 'Color'
            ? tint.material
            : 'Form & proportions'
      ).replaceAll('&amp;', '&')
    }
    viewer?.dispose()
    viewer = studio($('mixStage'), design)
    enableRotation($('mixStage'))
  }
  for (const role of roles) {
    const field = document.createElement('label')
    field.innerHTML =
      '<span class="sample"></span><span>' +
      role +
      '<small></small></span><select aria-label="' +
      role +
      ' source"></select>'
    const select = field.querySelector('select')
    for (const entry of items)
      select.add(
        new Option(piece(entry.id).name.replaceAll('&amp;', '&'), entry.id),
      )
    select.onchange = () => {
      chosen[role] = +select.value
      renderMix()
    }
    fields[role] = field
    $('recipeFields').append(field)
  }
  $('findMore').onclick = () => gallery()
  renderMix()
  $('keepMix').onclick = () => {
    const preset = design
    const ids = [...new Set(Object.values(chosen))]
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
    })
    const sources = ids.filter((id) => id >= 0)
    if (sources.length)
      record(
        sources.map((id) => ({
          id,
          kind: 'study',
          weight: 0.65,
          model: { shape: preset.shape, color: preset.color },
        })),
      )
    else save()
    addReference(id)
  }
}
function placeReference(id, details = {}) {
  if (state.board.some((ref) => ref.id === id)) return
  const right = Math.max(0, ...state.board.map((r) => r.x + r.width))
  const start = state.board.length ? right + 24 : 0
  state.board.push({
    ...details,
    id,
    x: start,
    y: 0,
    width: 280,
    wide: { x: start, y: 0, width: 280 },
    phone: { x: start, y: 0, width: 280 },
  })
  save()
  drawBoard()
}
function addReference(id) {
  const alreadyPlaced = state.board.some((ref) => ref.id === id)
  placeReference(id)
  const exists = state.board.find((r) => r.id === id)
  if (mobile.matches || alreadyPlaced) {
    if (mobile.matches)
      zoom = Math.min(1, (space.clientWidth - 60) / exists.width)
    x = space.clientWidth / 2 - (exists.x + exists.width / 2) * zoom
    y =
      (space.clientHeight - (mobile.matches ? 128 : 0)) / 2 -
      (exists.y + exists.width * 0.44) * zoom
    transform()
  } else fit()
  if (mobile.matches) focusPiece(id)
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
  const mix = document.createElement('button')
  mix.textContent = ref.sources ? 'Edit combination' : 'Combine'
  mix.onclick = () => recipe([id], ref.sources)
  $('generate').before(mix)
  $('size').oninput = () => {
    ref.width = Number($('size').value)
    save()
    drawBoard()
  }
  if (id < 0) $('savePiece').remove()
  else $('savePiece').onclick = () => bookmark(id)
  $('generate').onclick = () => generate(id)
  if (ref.look != null) {
    mix.remove()
    $('generate').remove()
    $('explore').onclick = () => gallery()
    $('explore').textContent = 'Explore gallery'
  } else if (ref.marketUrl) {
    mix.remove()
    $('generate').remove()
    $('explore').textContent = 'Open on ' + (ref.source || 'Scour') + ' ↗'
    $('explore').onclick = () =>
      window.open(ref.marketUrl, '_blank', 'noopener,noreferrer')
  } else if (ref.file && !model(id).parts) {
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
  if (focused !== null) focusPiece(null)
  panel.className = ''
  $('close').setAttribute('aria-label', 'Close')
  content.innerHTML = html
  if (!panel.open) panel.showModal()
  icons()
}
$('close').onclick = () => panel.close()
panel.onclose = () => {
  if (panel.open) return
  panel.className = ''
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
  if (!$('savePiece')) return
  $('savePiece').setAttribute('aria-label', was ? 'Save' : 'Saved')
  $('savePiece').textContent = was ? 'Save' : 'Saved'
  $('savePiece').setAttribute('aria-pressed', !was)
}
function study(id, fromReels = false) {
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
  const roomButton = document.createElement('button')
  roomButton.id = 'inRoom'
  roomButton.innerHTML = '<i data-lucide="armchair"></i>View in room'
  roomButton.onclick = () => showRoom(id)
  stage.after(roomButton)
  icons()
  panel.className = 'studyPanel'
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
    const design = {
      shape: model(id).shape,
      scale: $('width').value / 100,
      color: parseInt($('finish').value.slice(1), 16),
    }
    if (!mobile.matches) {
      state.models[id] = design
      save()
    }
    stage.querySelector('.photo')?.remove()
    viewer.adjust(design)
    if ($('widthValue')) $('widthValue').textContent = $('width').value + '%'
    return design
  }
  if (custom) $('width').closest('.bar').remove()
  else $('width').onchange = $('finish').onchange = customize
  if (mobile.matches) {
    stage.dataset.shape = model(id).shape
    $('close').setAttribute('aria-label', 'Back to board')
    content.querySelector('small').textContent = '3D study'
    if (id >= 0) {
      $('savePiece').setAttribute('aria-pressed', state.saved.includes(id))
      content.prepend($('savePiece'))
    }
    if (
      !fromReels &&
      !piece(id).sources &&
      !viewer.referenceModel &&
      !custom &&
      piece(id).photo &&
      !state.models[id]
    ) {
      stage.insertAdjacentHTML('beforeend', photo(id))
      stage.addEventListener(
        'pointerdown',
        () => stage.querySelector('.photo')?.remove(),
        { once: true },
      )
    }
    const title = content.querySelector('h2')
    stage.after(title)
    title.insertAdjacentHTML(
      'afterend',
      '<p class="finishName">' + piece(id).material + '</p>',
    )
    stage.insertAdjacentHTML(
      'afterend',
      '<span class="rotateHint">↻　Drag to rotate</span>',
    )
    if (!custom) {
      const width = $('width'),
        finish = $('finish')
      width.insertAdjacentHTML(
        'beforebegin',
        '<output id="widthValue">' + width.value + '%</output>',
      )
      width.oninput = customize
      const swatches = document.createElement('div')
      swatches.className = 'finishes'
      const colors = new Set([
        finish.value,
        '#96371b',
        '#6a7046',
        '#e5d8c4',
        '#302d28',
      ])
      for (const hex of [...colors]
        .filter((c, i) => !i || c !== '#96371b' || id !== 13)
        .slice(0, 4)) {
        const button = document.createElement('button')
        button.style.backgroundColor = hex
        button.setAttribute('aria-label', 'Finish ' + hex)
        button.setAttribute('aria-pressed', hex === finish.value)
        button.onclick = () => {
          finish.value = hex
          for (const b of swatches.children)
            b.setAttribute('aria-pressed', b === button)
          customize()
        }
        swatches.append(button)
      }
      finish.after(swatches)
    }
    const apply = document.createElement('button')
    apply.className = 'primary'
    apply.textContent = 'Apply to board'
    apply.onclick = () => {
      if (!custom) state.models[id] = customize()
      save()
      if (fromReels || !state.board.some((ref) => ref.id === id))
        addReference(id)
      else {
        focusPiece(id)
        panel.close()
      }
    }
    content.append(apply)
  }
}
function enableRotation(stage) {
  let angle = viewer.startAngle,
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
      'Combine uses catalog shapes and materials. Generating new assets requires Electron and Codex CLI.',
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
  function next(direction, previous) {
    if (direction) record([{ id, kind: 'swipe', weight: direction }])
    stopReel?.()
    stopReel = null
    const candidates = ranking.map((o) => o.id).filter((i) => !seen.has(i))
    if (!candidates.length) {
      profile()
      return
    }
    const intro = queue
      .filter((i) => i >= 28 && i < 38 && !seen.has(i))
      .sort((a, b) => a - b)[0]
    id = previous ?? intro ?? candidates[0]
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
    panel.className = 'reelPanel'
    exploreTabs(true)
    const stage = $('stage')
    if (mobile.matches) {
      content.querySelector('small').innerHTML =
        document.querySelector('.brand').outerHTML
      $('pass').innerHTML = '<i data-lucide="chevron-left"></i>Pass'
      content
        .querySelector('h2')
        .insertAdjacentHTML(
          'afterend',
          '<span class="reelMaterial">' + catalog[id].material + '</span>',
        )
      content.insertAdjacentHTML(
        'beforeend',
        '<button id="pauseReel" aria-label="Pause"><i data-lucide="pause"></i></button><button id="reel3d"><i data-lucide="sliders-horizontal"></i>Edit</button><div id="reelNotice" role="status"></div><nav class="reelNav"><button id="backBoard"><i data-lucide="panel-left"></i>Board</button><button id="nextReel" class="active"><i data-lucide="play"></i>Reels</button><button id="reelSaved"><i data-lucide="bookmark"></i>Saved</button></nav>',
      )
      $('backBoard').onclick = () => panel.close()
      $('reelSaved').onclick = () => $('saved').click()
      $('nextReel').innerHTML = '<i data-lucide="compass"></i>Explore'
      $('nextReel').onclick = () => gallery()
      $('reel3d').setAttribute('aria-label', 'Edit')
      $('savePiece').setAttribute(
        'aria-label',
        state.saved.includes(id) ? 'Saved' : 'Save',
      )
      $('forward').classList.toggle(
        'onBoard',
        state.board.some((ref) => ref.id === id),
      )
      $('reel3d').onclick = () => study(id, true)
      $('forward').textContent = state.board.some((ref) => ref.id === id)
        ? '✓ On board'
        : '+ Add to board'
      $('savePiece').setAttribute('aria-pressed', state.saved.includes(id))
      icons()
    }
    viewer = studio(stage, model(id))
    let time = 0,
      last = performance.now(),
      frame,
      anchor,
      paused = false,
      angle = viewer.startAngle

    function loop(now) {
      const delta = Math.min(now - last, 100)
      last = now
      if (!document.hidden && !paused) {
        time += delta
        if (!anchor) {
          angle += (delta * Math.PI) / 8000
          viewer.draw(angle)
        }
        $('progress').style.width = (time % 16000) / 160 + '%'
      }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    stopReel = () => {
      cancelAnimationFrame(frame)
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
    $('savePiece').onclick = mobile.matches ? () => bookmark(id) : keep
    $('forward').onclick = mobile.matches
      ? () => {
          placeReference(id)
          $('forward').classList.add('onBoard')
          $('forward').textContent = '✓ On board'
          $('reelNotice').innerHTML =
            photo(id) +
            '<span>On your board</span><button id="viewBoard">View board</button>'
          $('viewBoard').onclick = () => addReference(id)
        }
      : () => next(0)
    if (mobile.matches)
      $('pauseReel').onclick = () => {
        paused = !paused
        $('pauseReel').setAttribute('aria-label', paused ? 'Play' : 'Pause')
        $('pauseReel').innerHTML =
          '<i data-lucide="' + (paused ? 'play' : 'pause') + '"></i>'
        icons()
      }
    stage.onpointerdown = (e) => {
      anchor = { x: e.clientX, y: e.clientY, angle }
      stage.setPointerCapture(e.pointerId)
    }
    stage.onpointermove = (e) => {
      if (!anchor || !mobile.matches) return
      const dx = e.clientX - anchor.x
      const dy = e.clientY - anchor.y
      if (!anchor.axis && Math.max(Math.abs(dx), Math.abs(dy)) > 6)
        anchor.axis = Math.abs(dx) > Math.abs(dy) ? 'turn' : 'swipe'
      if (anchor.axis === 'turn') {
        angle = anchor.angle + dx * 0.013
        viewer.draw(angle)
      }
    }
    stage.onpointerup = (e) => {
      if (!anchor) return
      if (mobile.matches && anchor.axis === 'turn') {
        anchor = null
        return
      }
      const dx = e.clientX - anchor.x,
        dy = e.clientY - anchor.y
      anchor = null
      if (mobile.matches) {
        if (Math.abs(dy) <= Math.abs(dx)) return
        if (dy < -45) next(0)
        else if (dy > 45 && seen.size > 1) {
          const previous = [...seen].at(-2)
          seen.delete(id)
          seen.delete(previous)
          next(0, previous)
        }
      } else if (dx > 50) keep()
      else if (dx < -50) next(-1)
    }
    stage.onpointercancel = () => {
      anchor = null
    }
  }
  next(0)
}
$('rooms').onclick = () => showRoom()
function showRoom(first) {
  open(`<div class="roomTitle">Room study</div>
    <div id="interiors"><button data-room="paris">Paris · Oak</button><button data-room="walnut">Kyoto · Walnut</button></div>
    <div id="roomStage"><span id="roomStatus" role="status">Building room…</span></div>
    <div class="roomHint">Drag furniture to move · Drag the room to look around</div>
    <div id="placed"></div>
    <div id="placement">
      <label for="yaw">Rotate</label><input type="range" id="yaw" min="-180" max="180" step="1"/>
      <output id="degrees"></output><button id="removeItem" aria-label="Remove selected piece"><i data-lucide="trash-2"></i></button>
    </div>
    <div id="roomLibrary"></div>`)
  panel.className = 'roomPanel'
  const room = roomView($('roomStage'), (item, items) => {
    $('placed').replaceChildren()
    for (const entry of items) {
      const button = document.createElement('button')
      button.textContent = entry.model.name
      button.setAttribute('aria-pressed', entry === item)
      button.onclick = () => room.select(entry)
      $('placed').append(button)
      if (entry === item)
        button.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
    $('placement').hidden = !item
    if (item) {
      $('yaw').value = Math.round((item.group.rotation.y * 180) / Math.PI)
      $('degrees').textContent = $('yaw').value + '°'
    } else
      $('placed').textContent = 'Choose a piece below to furnish this room.'
  })
  viewer = room
  const change = async (name) => {
    for (const b of $('interiors').children)
      b.setAttribute('aria-pressed', b.dataset.room === name)
    $('roomStatus').textContent = 'Building room…'
    try {
      await room.switchRoom(name)
      if (viewer === room) $('roomStatus').textContent = ''
    } catch {
      if (viewer === room)
        $('roomStatus').textContent =
          'Room unavailable. Tap an interior to retry.'
    }
  }
  for (const button of $('interiors').children)
    button.onclick = () => change(button.dataset.room)
  $('yaw').oninput = (e) => {
    room.rotate(+e.target.value)
    $('degrees').textContent = e.target.value + '°'
  }
  $('removeItem').onclick = room.remove
  const options = new Set([
    13,
    10,
    2,
    15,
    12,
    16,
    19,
    ...state.board.map((r) => r.id),
    ...catalog.map((c) => c.id),
  ])
  for (const id of options) {
    if (id < 0 && !model(id).shape && !model(id).parts) continue
    const b = document.createElement('button')
    b.innerHTML = photo(id) + '<span>＋ ' + piece(id).name + '</span>'
    b.onclick = () => room.add(model(id), 0, 2.12)
    $('roomLibrary').append(b)
  }
  if (first !== undefined) room.add(model(first), 0, 1.26)
  else {
    room.add(model(16), -1.41, 0.59)
    room.add(model(19), 1.07, 1.89)
    room.add(model(10), -0.12, 0.79)
  }
  change('paris')
}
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
refresh()
if (location.hash === '#gallery') gallery()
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
