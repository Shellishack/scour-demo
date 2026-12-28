import { catalog, palettes, words, visual, recommend } from './taste.mjs'
import { studio } from './objects.mjs'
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
  active,
  viewer,
  preview,
  stopReel,
  ranking,
  pair,
  modelId
const photo = (id) =>
  '<span class="photo" style="background-position:' +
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
function fit() {
  $('jump').textContent = '3D study'
  zoom = Math.min(
    1.15,
    (space.clientWidth - 46) / 1530,
    (space.clientHeight - 70) / 700,
  )
  if (space.clientWidth < 1150) {
    const mobile = space.clientWidth < 690
    zoom = Math.min(
      0.94,
      (space.clientWidth - 32) / (mobile ? 496 : 896),
      (space.clientHeight - 90) / 700,
    )
    x =
      (space.clientWidth - (mobile ? 496 : 896) * zoom) / 2 -
      (mobile ? 405 : 15) * zoom
    y = Math.max(8, (space.clientHeight - 700 * zoom - 75) / 2)
    if (mobile)
      y = Math.max(12, (space.clientHeight - 450 * zoom) / 2 - 30) - 141 * zoom
  } else {
    x = (space.clientWidth - 1530 * zoom) / 2
    y = (space.clientHeight - 700 * zoom) / 2 - 10
  }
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
  if (e.target.closest('button,#tools')) return
  pan = [e.clientX - x, e.clientY - y]
  space.setPointerCapture(e.pointerId)
}
space.onpointermove = (e) => {
  if (pan) {
    x = e.clientX - pan[0]
    y = e.clientY - pan[1]
    transform()
  }
}
space.onpointerup = space.onpointercancel = () => (pan = null)
$('minus').onclick = () => scale(0.85)
$('plus').onclick = () => scale(1.18)
$('fit').onclick = $('home').onclick = $('canvas').onclick = fit
$('jump').onclick = () => {
  const target = x + 1120 * zoom > space.clientWidth ? 'model' : 'compare'
  if (target === 'compare') return fit()
  $('jump').textContent = target === 'model' ? 'Back to pairs' : '3D study'
  const node = $(target)
  x = space.clientWidth / 2 - (node.offsetLeft + node.offsetWidth / 2) * zoom
  y = space.clientHeight / 2 - (node.offsetTop + node.offsetHeight / 2) * zoom
  transform()
}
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
  $('round').textContent =
    'Pair ' +
    String(
      state.history.filter((e) => e[0].kind === 'pair').length + 1,
    ).padStart(2, '0')
  $('count').textContent = state.saved.length
  $('pills').innerHTML = words
    .map(
      (w, i) =>
        '<button data-word="' +
        i +
        '" class="' +
        (state.words.includes(i) ? 'chosen' : '') +
        '">' +
        w +
        '</button>',
    )
    .join('')
  $('colors').innerHTML = palettes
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
    .join('')
  $('pair').innerHTML = pair.map((id) => card(id, 'pick')).join('')
  $('undo').disabled = !history.length
  modelId = ranking.find((o) => !o.seen)?.id ?? ranking[0].id
  $('modelName').textContent = catalog[modelId].name
  $('reason').textContent = history.length
    ? 'A new match based on your choices.'
    : 'A starting point for your collection.'
  $('modelLabel').textContent = state.models[modelId] ? 'Custom' : 'Preview'
  preview?.dispose()
  try {
    preview = studio($('preview'), model(modelId))
  } catch {
    $('preview').innerHTML = photo(modelId)
  }
  icons()
}
function model(id) {
  return { ...catalog[id], ...state.models[id] }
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
}
$('both').onclick = () => choose(pair)
$('skip').onclick = () => choose([])
$('undo').onclick = () => {
  state.history.pop()
  save()
  refresh()
}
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
    .map(({ id }) => card(id, 'view'))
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
        ? 'Select a piece to open its 3D study.'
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
  open(
    '<small>3D STUDY</small><h2>' +
      catalog[id].name +
      '</h2><div class="stage" id="stage"></div><p>Drag to rotate. Adjust the proportions or generate a new concept with Codex.</p><div class="bar"><button id="savePiece">' +
      (state.saved.includes(id) ? 'Saved' : 'Save') +
      '</button><button id="render">Render clip</button><button id="generate" class="primary">Generate</button></div><div class="bar"><label>Width <input id="width" type="range" min="70" max="140" value="' +
      (model(id).scale || 1) * 100 +
      '"></label><label>Finish <input id="finish" type="color" value="#' +
      model(id).color.toString(16).padStart(6, '0') +
      '"></label></div>',
  )
  const stage = $('stage')
  viewer = studio(stage, model(id))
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
  $('savePiece').onclick = () => bookmark(id)
  $('generate').onclick = () => generate(id)
  $('render').onclick = () => clip(id)
  const customize = () => {
    state.models[id] = {
      ...model(id),
      scale: $('width').value / 100,
      color: parseInt($('finish').value.slice(1), 16),
    }
    save()
    viewer.dispose()
    viewer = studio(stage, model(id))
    viewer.draw(angle)
  }
  $('width').onchange = $('finish').onchange = customize
}
$('explore').onclick = () => study(modelId)
async function generate(id) {
  open(
    '<small>CODEX CLI</small><h2>Generate a study</h2><p>Start with a furniture image or use the selected reference to create a parametric 3D variation. Generation uses your local Codex account.</p>' +
      photo(id) +
      '<textarea id="prompt" rows="3" placeholder="Describe a variation…"></textarea><div class="bar"><button id="makeImage">Generate image</button><button id="makeModel" class="primary">Generate 3D</button></div><p id="status"></p>',
  )
  const run = async (type) => {
    const message = $('status')
    $('makeImage').disabled = $('makeModel').disabled = true
    message.textContent = 'Generating with Codex…'
    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          id,
          prompt: $('prompt').value,
          reference: state.images[id],
          preferences: state.words.map((i) => words[i]),
          palette: palettes[state.palette]?.[0],
        }),
      })
      const data = await response.json()
      if (!response.ok) throw Error(data.error)
      if (type === 'image') {
        state.images[id] = data.image
        await loadVector(id)
      } else state.models[id] = data.model
      save()
      refresh()
      if (panel.open && message.isConnected)
        type === 'image' ? generate(id) : study(id)
    } catch (err) {
      message.textContent = err.message
    } finally {
      if (message.isConnected)
        $('makeImage').disabled = $('makeModel').disabled = false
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
        catalog[id].name +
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
$('feed').onclick = $('watch').onclick = reels
document.addEventListener('click', (e) => {
  const d = e.target.closest('button')?.dataset
  if (!d) return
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
})
const sheet = new Image()
sheet.src = '/studies.png'
async function loadVector(id) {
  const image = state.images[id] ? new Image() : sheet
  if (image !== sheet) image.src = '/generated/' + state.images[id]
  await image.decode()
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
