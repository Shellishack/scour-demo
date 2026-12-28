const presets = [
  {
    name: 'Crescent lounge',
    shape: 'crescent',
    color: 0x8a532e,
    description: 'A curved leather shell with a walnut base.',
    references: [
      'fold',
      'moss',
      'cove',
      'sienne',
      'dusk',
      'shore',
      'puff',
      'cane',
    ],
  },
  {
    name: 'Halo chair',
    shape: 'halo',
    color: 0xe9dcc7,
    description: 'Ivory upholstery suspended in a polished metal frame.',
    references: [
      'cloud',
      'arc',
      'dome',
      'reed',
      'orbit',
      'ova',
      'loop',
      'amphora',
    ],
  },
  {
    name: 'Ripple table',
    shape: 'ripple',
    color: 0x942d25,
    description: 'A scalloped lacquer base with a pale stone top.',
    references: [
      'petal',
      'mora',
      'block',
      'frame',
      'folio',
      'lido',
      'credenza',
      'ridge',
      'screen',
      'riva',
      'grove',
      'draft',
    ],
  },
]

export function presetFor(items) {
  const score = (preset) =>
    items.filter(
      (item) =>
        preset.references.includes(item.shape) || item.shape === preset.shape,
    ).length
  return [...presets].sort((a, b) => score(b) - score(a))[0]
}

export function previewSequence(label, progress, finish) {
  const steps = [
    'Reviewing your references',
    'Combining forms and finishes',
    'Preparing the 3D preview',
  ]
  const start = performance.now()
  let frame
  function tick(now) {
    const t = Math.min(1, (now - start) / 3600)
    label.textContent = steps[Math.min(2, Math.floor(t * 3))]
    progress.style.width = t * 100 + '%'
    if (t === 1) finish()
    else frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(frame)
}
