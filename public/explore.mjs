// Coordinates of the six individual photographs in the supplied artboard.
const looks = [
  ['Pacha Lounge Chair', 'Morentz', 'Seating', 14, 268, 430, 647],
  ['Mushroom Lamp', 'Scour', 'Lighting', 461, 268, 425, 270],
  ['Walnut Cabinet', 'Morentz', 'Storage', 461, 620, 425, 539],
  ['Takumi Coffee Table', 'Studio Osklo', 'Tables', 12, 1001, 422, 266],
  ['Bouclé Sofa', 'Forma', 'Seating', 461, 1245, 425, 352],
  ['Gilt Mirror', 'Forma', 'Decor', 14, 1347, 429, 251],
].map(([name, source, category, x, y, w, h], index) => ({
  name,
  source,
  category,
  look: index,
  ratio: w / h,
  clean: crop(x, y + 69, w, h - 69),
  cleanRatio: w / (h - 69),
  style: crop(x, y, w, h),
}))
function crop(x, y, w, h) {
  return (
    'background-size:' +
    89800 / w +
    '% ' +
    175100 / h +
    '%;background-position:' +
    (100 * x) / (898 - w) +
    '% ' +
    (100 * y) / (1751 - h) +
    '%;aspect-ratio:' +
    w +
    '/' +
    h
  )
}
export function lookPhoto(index) {
  return (
    '<span class="photo lookPhoto"><span class="artPhoto" style="' +
    looks[index].clean +
    ';--fit:'+100*looks[index].cleanRatio+'cqh'+
    '"></span></span>'
  )
}
const icon = (name) => '<i data-lucide="' + name + '"></i>'
const filters = [
  'All',
  'Seating',
  'Tables',
  'Lighting',
  'Storage',
  'Beds',
  'Decor',
  'Accents',
]
let mode = 'All',
  query = '',
  scope = 'All',
  items
export function mobileGallery({
  open,
  panel,
  content,
  icons,
  project,
  changeProject,
  board,
  reels,
  room,
  saved,
  studio,
  photo,
  find,
  collect,
  traits,
  legacy,
}) {
  open(`<section class="discover">
 <div class="mockStatus" aria-hidden="true"><b>9:41</b><span>${icon('signal')}${icon('wifi')}${icon('battery-full')}</span></div>
 <div class="discoverTop"><div class="wordmark">Forma</div><button aria-pressed="true" id="galleryTab">Gallery</button><button id="reelsTab">Reels</button><button id="lookup" aria-label="Search">${icon('search')}</button><button id="filter" aria-label="Filters">${icon('sliders-horizontal')}</button></div>
 <div id="findBox" hidden><input type="search" aria-label="Search furniture" placeholder="Search furniture or maker"></div>
 <div id="optionsBox" hidden><button id="chooseBoard">${icon('folder')}<span></span>${icon('chevron-down')}</button><label>Collection <select><option>All</option><option>Scour</option><option>Featured</option><option>Studio</option><option>On board</option></select></label><button id="importMore">Import</button></div>
 <div id="types"></div>
 <div id="waterfall"><div></div><div></div></div>
 <div id="productDetail" hidden></div>
 <div class="discoverNav"><button id="goBoard">${icon('copy')}Board</button><button id="goExplore" aria-current="page"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="currentColor"/><path d="M19 5 14.5 14.5 5 19 9.5 9.5Z" fill="#fffaf2"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/></svg>Explore</button><button id="goRoom">${icon('house')}Room</button><button id="goSaved">${icon('bookmark')}Saved</button></div>
 </section>`)
  panel.className = 'discoverPanel'
  panel.scrollTop = 0
  const $ = (id) => content.querySelector('#' + id)
  const grid = $('waterfall'),
    detail = $('productDetail'),
    search = $('findBox'),
    options = $('optionsBox'),
    input = search.querySelector('input'),
    select = options.querySelector('select')
  if (window.self !== window.top)
    content.querySelector('.discover').classList.add('previewPhone')
  $('reelsTab').onclick = reels
  $('goBoard').onclick = board
  $('goRoom').onclick = room
  $('goSaved').onclick = saved
  $('goExplore').onclick = $('galleryTab').onclick = () => {
    detail.hidden = true
    grid.scrollTop = 0
  }
  $('chooseBoard').querySelector('span').textContent = project
  $('chooseBoard').onclick = changeProject
  $('importMore').onclick = legacy
  select.value = scope
  select.onchange = () => {
    scope = select.value
    options.hidden = true
    render()
  }
  input.value = query
  search.hidden = !query
  input.oninput = () => {
    query = input.value
    render()
  }
  $('lookup').onclick = () => {
    search.hidden = !search.hidden
    options.hidden = true
    detail.hidden = true
    if (!search.hidden) input.focus()
    else {
      input.value = query = ''
      render()
    }
  }
  $('filter').onclick = () => {
    options.hidden = !options.hidden
    detail.hidden = true
  }
  for (const name of filters) {
    const b = document.createElement('button')
    b.textContent = name
    b.onclick = () => {
      mode = name
      detail.hidden = true
      render()
      b.scrollIntoView({ inline: 'nearest', block: 'nearest' })
    }
    $('types').append(b)
  }
  function image(item) {
    if (item.look != null)
      return '<span class="artPhoto" style="' + item.style + '"></span>'
    if (item.id != null) return photo(item.id)
    const img = document.createElement('img')
    img.src = item.image
    img.alt = ''
    img.loading = 'lazy'
    return img.outerHTML
  }
  function inspect(item, update) {
    detail.hidden = false
    detail.innerHTML =
      '<button class="back">‹ Gallery</button><div class="detailImage">' +
      image(item) +
      '</div><h2></h2><p></p><div class="detailOptions"></div>'
    detail.querySelector('.back').onclick = () => (detail.hidden = true)
    if (item.look != null)
      detail.querySelector('.artPhoto').style.cssText =
        item.clean + ';width:min(100%, ' + 52 * item.cleanRatio + 'dvh)'
    detail.querySelector('h2').textContent = item.name
    detail.querySelector('p').textContent =
      item.look != null
        ? item.source + ' · Concept reference'
        : item.material || item.source
    const controls = detail.querySelector('.detailOptions')
    function action(label, fn) {
      const btn = document.createElement('button')
      btn.textContent = label
      btn.onclick = fn
      controls.append(btn)
      return btn
    }
    action(find(item) ? 'View on board' : 'Add to board', () => {
      collect(item)
      update()
      detail.hidden = true
    })
    if (item.marketUrl)
      action('Open on Scour ↗', () =>
        window.open(item.marketUrl, '_blank', 'noopener,noreferrer'),
      )
    if (item.id != null) {
      action('View in 3D', () => studio.view(item.id))
      for (const role of ['Shape', 'Texture', 'Color']) {
        const b = action(role, () => {
          traits(item, role)
          update()
          inspect(item, update)
        })
        b.setAttribute('aria-pressed', !!find(item)?.traits?.includes(role))
      }
    }
  }
  function render() {
    if (!grid.isConnected) return
    for (const b of $('types').children)
      b.setAttribute('aria-pressed', mode === b.textContent)
    $('filter').setAttribute('aria-pressed', scope !== 'All')
    grid.scrollTop = 0
    const heights = [0, 0]
    const cols = Array.from(grid.children)
    cols.forEach((c) => c.replaceChildren())
    const all = [...looks, ...(items || []), ...studio.items]
    const list = all.filter(
      (i) =>
        (scope === 'All' ||
          (scope === 'Scour' && i.marketUrl) ||
          (scope === 'Featured' && i.look != null) ||
          (scope === 'Studio' && i.id != null) ||
          (scope === 'On board' && find(i))) &&
        (mode === 'All' || i.category === mode) &&
        [i.name, i.source, i.material, i.category]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase().trim()),
    )
    if (!list.length) cols[0].textContent = 'No matching items'
    list.forEach((item, index) => {
      const article = document.createElement('article')
      const ratio = item.ratio || [0.84, 1.18, 0.76, 1.38, 1, 0.92][index % 6]
      const col = heights[0] <= heights[1] ? 0 : 1
      heights[col] += 1 / ratio + 0.2
      article.innerHTML =
        '<button class="openTile"><span class="tileVisual">' +
        image(item) +
        '</span><strong></strong><span class="byline"></span></button><button class="addTile"></button>'
      article.querySelector('.tileVisual').style.aspectRatio = ratio
      article.querySelector('strong').textContent = item.name
      article.querySelector('.byline').textContent =
        item.source || 'Forma Studio'
      const add = article.lastChild
      function update() {
        const on = !!find(item)
        add.setAttribute('aria-pressed', on)
        add.setAttribute(
          'aria-label',
          (on ? 'View on board ' : 'Collect ') + item.name,
        )
        add.textContent = on ? '✓' : '+'
      }
      update()
      add.onclick = () => {
        collect(item)
        update()
      }
      article.firstChild.onclick = () => inspect(item, update)
      cols[col].append(article)
    })
  }
  render()
  if (!items)
    fetch('/market/items.json')
      .then((r) => r.json())
      .then((data) => {
        items = data
        if (grid.isConnected && !grid.scrollTop && detail.hidden) render()
      })
      .catch(() => {})
  icons()
}
