import { catalog } from './taste.mjs'
import { surfaceFor } from './preview.mjs'
import * as T from '/vendor/three.module.js'
import { furniture } from './furniture.mjs'
import { collection } from './collection.mjs'
import { RoundedBoxGeometry } from '/vendor/RoundedBoxGeometry.js'
const pi = Math.PI
function geometry(part) {
  const {
    kind,
    size: [w, h, d],
    roundness,
    path,
  } = part
  if (kind === 'box')
    return new RoundedBoxGeometry(w, h, d, 5, Math.min(w, h, d) * roundness)
  if (kind === 'ellipsoid')
    return new T.SphereGeometry(0.5, 48, 32).scale(w, h, d)
  if (kind === 'lathe') {
    const profile = path.map(([r, y]) => new T.Vector2(r, y))
    const surface = new T.LatheGeometry(profile, 64)
    const { position, uv } = surface.attributes
    // Project caps in the XZ plane so the grain does not converge at the center.
    for (let i = 0; i < position.count; i++) {
      const j = i % path.length
      const flat =
        path[j - 1]?.[1] === path[j][1] || path[j + 1]?.[1] === path[j][1]
      if (flat) uv.setXY(i, position.getX(i) + 0.5, position.getZ(i) + 0.5)
      else uv.setXY(i, uv.getX(i) * 3, position.getY(i) + 0.5)
    }
    return surface.scale(w, h, d)
  }
  if (kind === 'tube') {
    const line = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)))
    return new T.TubeGeometry(line, Math.max(16, path.length * 4), w / 2, 20)
  }
  const outline = new T.Shape(path.map(([x, y]) => new T.Vector2(x, y)))
  const bevel = Math.min(d * 0.1, 0.4)
  return new T.ExtrudeGeometry(outline, {
    depth: d - 2 * bevel,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
  }).translate(0, 0, -d / 2 + bevel)
}

function materialSample(image, part) {
  const [x, y, w, h] = part.crop
  const surface = document.createElement('canvas')
  surface.width = surface.height = 256
  const ctx = surface.getContext('2d')
  ctx.drawImage(
    image,
    x * image.width,
    y * image.height,
    w * image.width,
    h * image.height,
    0,
    0,
    256,
    256,
  )
  const texture = new T.CanvasTexture(surface)
  texture.colorSpace = T.SRGBColorSpace
  texture.wrapS = texture.wrapT = T.MirroredRepeatWrapping
  return texture
}

function addParts(group, object, draw) {
  const image = new Image()
  const meshes = object.parts.map((part) => {
    const material = new T.MeshStandardMaterial({
      color: parseInt(part.color, 16),
      metalness: part.metalness,
      roughness: part.roughness,
    })
    const mesh = new T.Mesh(geometry(part), material)
    mesh.name = part.name
    mesh.position.fromArray(part.center)
    mesh.rotation.set(...part.rotation.map(T.MathUtils.degToRad))
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  })
  const bounds = new T.Box3().setFromObject(group)
  const center = bounds.getCenter(new T.Vector3())
  const scale = 1.8 / Math.max(...bounds.getSize(new T.Vector3()).toArray())
  for (const mesh of meshes) {
    mesh.position.sub(center)
    mesh.position.y += center.y - bounds.min.y
    mesh.position.multiplyScalar(scale)
    mesh.scale.setScalar(scale)
  }
  image.onload = () => {
    meshes.forEach((mesh, i) => {
      mesh.material.map = materialSample(image, object.parts[i])
      mesh.material.color.set(0xffffff)
      mesh.material.needsUpdate = true
    })
    draw()
  }
  image.src = '/generated/' + object.texture
  return () => {
    image.onload = null
  }
}
export function studio(host, object) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(34, 1, 0.05, 40)
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const portrait =
    host.closest('.studyPanel,.reelPanel') &&
    matchMedia('(max-width:700px)').matches
  if (!portrait) scene.background = new T.Color(0xeeeae3)
  host.replaceChildren(renderer.domElement)
  const group = new T.Group()
  scene.add(group, new T.HemisphereLight(0xfff9ef, 0xd3c6ba, 2.1))
  const sun = new T.DirectionalLight(0xfff6e5, 3.1)
  sun.position.set(-3, 6, 4)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.normalBias = 0.008
  scene.add(sun)
  const floor = new T.Mesh(
    new T.PlaneGeometry(18, 18),
    new T.ShadowMaterial({ opacity: 0.22 }),
  )
  floor.rotation.x = -pi / 2
  floor.receiveShadow = true
  scene.add(floor)
  const { shape, color, scale = 1, depth = 1, height = 1 } = object
  const { study, finishes, cancel } = buildPiece(group, object, draw)
  let cancelTexture = cancel
  let contact
  if (study) {
    const light = scene.children.find((o) => o.isHemisphereLight)
    light.intensity = 1.45
    sun.intensity = 2.02
    sun.position.set(3, 5, 3)
    Object.assign(sun.shadow.camera, { left: -2, right: 2, bottom: -2, top: 2 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias = 0.002
    sun.shadow.bias = -0.00024
    sun.shadow.radius = 6
    floor.material.opacity = 0.11
    const rim = new T.DirectionalLight(0xffdfb7, 1.65)
    rim.position.set(-3, 3, -2)
    scene.add(rim)
    if (study.collection) {
      light.intensity = 1.22
      sun.intensity = 1.79
      rim.intensity = 1.3
      floor.material.opacity = 0.18
    }
    if (shape === 'orbit' || study.collection) {
      // A studio reflection gives the brass a readable specular band.
      const c = document.createElement('canvas')
      c.width = 256
      c.height = 128
      const ctx = c.getContext('2d')
      ctx.fillStyle = '#6e6152'
      ctx.fillRect(0, 0, 256, 128)
      ctx.fillStyle = '#ffedd0'
      ctx.fillRect(0, 0, 256, 40)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(20, 20, 25, 76)
      ctx.fillRect(144, 20, 36, 72)
      const env = new T.CanvasTexture(c)
      env.colorSpace = T.SRGBColorSpace
      env.mapping = T.EquirectangularReflectionMapping
      scene.environment = env
      if (study.collection) scene.environmentIntensity = 0.42
    }
  }
  group.scale.set(scale, height, depth)
  const bounds = new T.Box3().setFromObject(group)
  const size = bounds.getSize(new T.Vector3())
  if (study) {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const ctx = c.getContext('2d')
    ctx.filter = 'blur(7px)'
    ctx.fillStyle = '#2e1608'
    ctx.fillRect(16, 16, 96, 96)
    contact = new T.Mesh(
      new T.PlaneGeometry(size.x * 1.42, size.z * 1.48),
      new T.MeshBasicMaterial({
        map: new T.CanvasTexture(c),
        transparent: true,
        depthWrite: false,
        opacity: study.collection ? 0.22 : shape === 'credenza' ? 0.18 : 0.48,
      }),
    )
    if (shape === 'orbit') {
      contact.scale.x = 0.53
      contact.position.x = -0.125
    }
    if (shape === 'puff' || shape === 'orbit') contact.material.opacity = 0.26
    contact.rotation.x = -pi / 2
    contact.position.y = 0.001
    scene.add(contact)
  }
  const focus = size.y * (shape === 'dusk' ? 0.465 : 0.5)
  const distance =
    Math.max(size.x, size.z, size.y) *
    (study ? 4.7 : object.parts ? 2.15 : 2.85)
  const startAngle = study ? study.yaw : portrait ? -0.58 : 0.58
  let angle = startAngle
  function draw(a = angle) {
    angle = a
    camera.position.set(
      Math.sin(a) * distance,
      focus + distance * (study ? study.pitch : portrait ? 0.19 : 0.32),
      Math.cos(a) * distance,
    )
    camera.lookAt(0, focus, 0)
    renderer.render(scene, camera)
  }
  function resize() {
    const width = host.clientWidth,
      height = host.clientHeight
    if (!width || !height) return
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.zoom =
      Math.min(1, camera.aspect) *
      (portrait ? (host.closest('.reelPanel') ? 1.58 : 1.26) : 1)
    if (study) {
      const reel = !!host.closest('.reelPanel')
      const extent = Math.max(
        size.y + size.z * study.pitch,
        Math.hypot(size.x, size.z) / camera.aspect,
      )
      camera.zoom = (distance * 0.61 * (reel ? 0.92 : 0.88)) / extent
    }
    camera.updateProjectionMatrix()
    draw()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()
  return {
    draw,
    startAngle,
    referenceModel: !!study || !!object.sources,
    adjust(design) {
      group.scale.x = design.scale
      if (contact) {
        contact.scale.x =
          ((shape === 'orbit' ? 0.53 : 1) * design.scale) / scale
        if (shape === 'orbit') contact.position.x = -0.125 * design.scale
      }
      for (const m of finishes)
        m.color.setHex(
          study && design.color === study.original ? study.base : design.color,
        )
      draw()
    },
    group,
    canvas: renderer.domElement,
    dispose() {
      cancelTexture?.()
      observer.disconnect()
      scene.environment?.dispose()
      scene.traverse((o) => {
        o.geometry?.dispose()
        o.material?.map?.dispose()
        o.material?.dispose()
      })
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}

export function buildPiece(group, object, draw) {
  const { shape, color, scale = 1, depth = 1, height = 1 } = object
  const mat = new T.MeshStandardMaterial({ color, roughness: 0.66 })
  const chrome = new T.MeshStandardMaterial({
    color: 0xbdbdbb,
    metalness: 0.65,
    roughness: 0.33,
  })
  const timber = new T.MeshStandardMaterial({ color: 0x694229 })
  const mesh = (geo, x, y, z, m = mat) => {
    const o = new T.Mesh(geo, m)
    o.position.set(x, y, z)
    o.castShadow = true
    o.receiveShadow = true
    group.add(o)
    return o
  }
  const pad = (w, h, d, x, y, z, r, m) =>
    mesh(new RoundedBoxGeometry(w, h, d, 5, r), x, y, z, m)
  const column = (radius, h, y, m) =>
    mesh(new T.CylinderGeometry(radius, radius, h, 64), 0, y, 0, m)
  const ball = (x, y, z, w, h, d, m) => {
    const o = mesh(new T.SphereGeometry(1, 40, 24), x, y, z, m)
    o.scale.set(w, h, d)
    return o
  }
  const tube = (points, r, m) =>
    mesh(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))),
        45,
        r,
        12,
      ),
      0,
      0,
      0,
      m,
    )
  let cancelTexture, edition
  if (object.parts) {
    cancelTexture = addParts(group, object, draw)
  } else if (object.photo) {
    const tools = { mesh, pad, ball, tube, column, mat, chrome, timber }
    edition = collection(shape, tools)
    if (!edition) furniture(shape, tools)
  } else if (shape === 'crescent' || shape === 'halo') {
    const leather = shape === 'crescent'
    const frame = leather ? timber : chrome
    const cushion = new T.MeshStandardMaterial({
      color: leather ? 0xb97541 : color,
      roughness: 0.8,
    })
    const curve = (radius, y, z, start, end) =>
      Array.from({ length: 32 }, (_, i) => {
        const a = start + ((end - start) * i) / 31
        return [Math.sin(a) * radius, y, z - Math.cos(a) * radius]
      })
    if (leather) {
      column(0.58, 0.14, 0.07, timber)
      column(0.49, 0.08, 0.17, timber)
      for (let i = 0; i < 9; i++) {
        const a = (i - 4) * 0.35
        const back = pad(
          0.32,
          0.83,
          0.32,
          Math.sin(a) * 0.62,
          0.65,
          -Math.cos(a) * 0.62,
          0.15,
        )
        back.rotation.y = -a
        back.rotation.x = -0.12
      }
      tube(curve(0.62, 0.96, 0, -1.55, 1.55), 0.145, mat)
    } else {
      for (const x of [-0.6, 0.6]) {
        tube(
          [
            [x, 0.04, -0.48],
            [x, 0.04, 0.57],
            [x, 0.55, 0.57],
            [x, 0.74, 0.38],
            [x, 0.79, -0.46],
            [x, 1.08, -0.56],
          ],
          0.034,
          frame,
        )
      }
      tube(curve(0.62, 1.03, -0.12, -0.95, 0.95), 0.035, frame)
      pad(1.04, 0.58, 0.28, 0, 0.82, -0.43, 0.13, cushion).rotation.x = -0.24
    }
    pad(1.12, 0.27, 1.03, 0, 0.37, 0.06, 0.13, cushion)
    tube(curve(0.53, 0.39, 0.06, -2.1, 2.1), 0.014, frame)
  } else if (shape === 'ripple') {
    mat.roughness = 0.23
    const stone = new T.MeshStandardMaterial({
      color: 0xe5d1b0,
      roughness: 0.7,
    })
    const outline = new T.Shape()
    for (let i = 0; i <= 180; i++) {
      const a = (i * pi) / 90,
        r = 0.53 + 0.075 * Math.cos(12 * a)
      outline[i ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a))
    }
    mesh(
      new T.ExtrudeGeometry(outline, {
        depth: 0.64,
        bevelSize: 0.018,
        bevelThickness: 0.02,
        bevelSegments: 4,
      }),
      0,
      0.02,
      0,
    ).rotation.x = -pi / 2
    column(0.66, 0.035, 0.68, chrome)
    column(0.9, 0.105, 0.75, stone)
  } else if (shape === 'mora' || shape === 'petal') {
    if (shape === 'mora') {
      column(0.48, 0.48, 0.24)
      column(0.94, 0.16, 0.56)
    } else {
      mat.roughness = 0.2
      const outline = new T.Shape()
      for (let i = 0; i <= 160; i++) {
        const a = (i * pi) / 80,
          r = 0.57 + 0.06 * Math.cos(8 * a)
        outline[i ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a))
      }
      mesh(
        new T.ExtrudeGeometry(outline, {
          depth: 0.82,
          bevelThickness: 0.02,
          bevelSize: 0.02,
          bevelSegments: 4,
        }),
        0,
        0.02,
        0,
      ).rotation.x = -pi / 2
    }
  } else if (shape === 'dome' || shape === 'reed') {
    if (shape === 'dome') {
      mat.metalness = 0.58
      column(0.19, 0.68, 0.34)
      mesh(new T.SphereGeometry(0.56, 56, 32, 0, pi * 2, 0, pi / 2), 0, 0.66, 0)
      column(0.55, 0.015, 0.66, new T.MeshBasicMaterial({ color: 0xffeac0 }))
    } else {
      column(0.27, 0.035, 0.018, timber)
      column(0.021, 1, 0.5, timber)
      ball(0, 1.22, 0, 0.37, 0.72, 0.37)
      for (let i = 1; i < 30; i++) {
        const a = (i * pi) / 30
        mesh(
          new T.TorusGeometry(0.37 * Math.sin(a), 0.008, 8, 64),
          0,
          1.22 + 0.72 * Math.cos(a),
          0,
        ).rotation.x = pi / 2
      }
    }
  } else if (shape === 'block' || shape === 'frame' || shape === 'sienne') {
    const m = shape === 'frame' ? chrome : timber
    const day = shape === 'sienne'
    for (const side of [-1, 1]) {
      if (shape === 'block')
        pad(0.2, 0.42, 0.76, side * 0.72, 0.21, 0, 0.02, mat)
      else
        for (const z of [-0.4, 0.4])
          pad(0.055, 0.43, 0.055, side * 0.84, 0.215, z, 0.02, m)
    }
    pad(1.98, 0.13, 0.94, 0, 0.48, 0, 0.035, shape === 'block' ? mat : m)
    if (day) {
      pad(1.96, 0.24, 0.96, 0, 0.65, 0, 0.11)
      pad(0.45, 0.38, 0.9, 0.75, 0.89, 0, 0.14).rotation.z = 0.3
    }
    if (shape === 'frame') pad(2.04, 0.05, 0.96, 0, 0.57, 0, 0.012)
  } else if (shape === 'cloud' || shape === 'moss') {
    // Soft continuous cushions with a compressed center line on the bouclé chair.
    const sp = (x, p) => Math.sign(x) * Math.abs(x) ** p
    const soft = (w, h, d, y, z, back = false) => {
      const geo = new T.SphereGeometry(1, 128, 80)
      const pos = geo.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const x = sp(pos.getX(i), 0.72),
          v = sp(pos.getY(i), 0.8),
          u = sp(pos.getZ(i), 0.75)
        const split = Math.exp(-x * x * 12)
        const puff = shape === 'cloud' ? 1 - 0.115 * split : 1
        pos.setXYZ(
          i,
          x * w,
          Math.max(-y, v * h * puff),
          u * d * puff + (back ? -0.09 * v : 0),
        )
      }
      geo.computeVertexNormals()
      mesh(geo, 0, y, z, mat)
    }
    if (shape === 'cloud') {
      soft(0.555, 0.293, 0.47, 0.215, 0.064)
      soft(0.465, 0.302, 0.191, 0.59, -0.332, true)
    } else {
      soft(0.89, 0.29, 0.51, 0.215, 0.072)
      // The back continues around both corners to form the arms.
      const curve = new T.CatmullRomCurve3(
        [
          [-0.924, 0.39, 0.34],
          [-0.95, 0.405, -0.15],
          [-0.8, 0.42, -0.414],
          [0, 0.43, -0.49],
          [0.8, 0.42, -0.414],
          [0.95, 0.405, -0.15],
          [0.924, 0.39, 0.34],
        ].map((p) => new T.Vector3(...p)),
      )
      const shell = new T.PlaneGeometry(1, 1, 184, 64)
      const { position, uv } = shell.attributes
      for (let i = 0; i < position.count; i++) {
        const t = uv.getX(i),
          a = uv.getY(i) * pi * 2
        const p = curve.getPointAt(t),
          dir = curve.getTangentAt(t)
        const cap = Math.min(1, Math.min(t, 1 - t) * 19)
        const r =
          Math.sqrt(1 - (1 - cap) ** 2) *
          (1 - 0.05 * Math.exp(-(((Math.abs(t - 0.5) - 0.12) * 330) ** 2)))
        const lateral = sp(Math.cos(a), 0.8) * r * 0.218
        position.setXYZ(
          i,
          p.x + dir.z * lateral,
          p.y + sp(Math.sin(a), 0.8) * r * (p.y - 0.012),
          p.z - dir.x * lateral,
        )
      }
      mat.side = T.DoubleSide
      shell.computeVertexNormals()
      mesh(shell, 0, 0, 0, mat)
    }
  } else if (shape === 'arc' || shape === 'cove') {
    const m = shape === 'arc' ? chrome : mat
    for (const side of [-1, 1]) {
      const x = side * 0.52
      tube(
        [
          [x, 0.04, -0.49],
          [x, 0.04, 0.49],
          [x, 0.57, 0.49],
          [x, 0.67, 0.38],
          [x, 0.69, -0.33],
          [x, 1.07, -0.52],
        ],
        0.032,
        m,
      )
    }
    pad(1, 0.075, 0.87, 0, 0.45, 0, 0.035).rotation.x = -0.1
    pad(1.07, 0.085, 0.51, 0, 0.86, -0.45, 0.04).rotation.x = 1.31
  } else {
    const wide = 1.18
    pad(wide, 0.46, 1.04, 0, 0.23, 0, 0.22)
    pad(wide, 0.74, 0.45, 0, 0.61, -0.34, 0.22).rotation.x = -0.18
    for (const x of [-1, 1]) {
      const arm = pad(0.35, 0.64, 1.02, x * (wide / 2 - 0.1), 0.4, 0, 0.17)
      arm.rotation.x = -0.13
    }
    pad(wide - 0.32, 0.3, 0.79, 0, 0.48, 0.11, 0.15)
    if (shape === 'fold')
      for (let i = -2; i <= 2; i++)
        pad(0.22, 0.59, 0.43, i * 0.2, 0.68, -0.34, 0.105).rotation.x = -0.23
  }

  // Derive local grain from clean material patches, separate from the tint.
  const study =
    edition ||
    (!object.parts &&
      {
        cloud: {
          yaw: 0.68,
          pitch: 0.2,
          crop: [0.6, 0.202, 0.047, 0.046],
          base: 0xf1dfc7,
          original: 0xede2cc,
        },
        moss: {
          yaw: 0.42,
          pitch: 0.165,
          crop: [0.565, 0.836, 0.075, 0.043],
          base: 0x767035,
          original: 0x676734,
        },
        dusk: {
          yaw: -0.49,
          pitch: 0.155,
          crop: [0.23, 0.33, 0.19, 0.096],
          base: 0x8b3419,
          original: 0xb45633,
        },
        folio: {
          yaw: -0.46,
          pitch: 0.065,
          crop: [0.311, 0.1, 0.052, 0.8],
          base: 0xc88c50,
          original: 0xb37d48,
        },
        credenza: {
          yaw: -0.36,
          pitch: 0.085,
          crop: [0.103, 0.42, 0.046, 0.265],
          base: 0x777345,
          original: 0x676a42,
        },
        puff: {
          yaw: -0.38,
          pitch: 0.21,
          crop: [0.318, 0.322, 0.3, 0.06],
          base: 0xb94f23,
          original: 0xb94f23,
        },
        orbit: { yaw: -0.13, pitch: 0.13, base: 0xd6a04f, original: 0xc4944d },
      }[shape])
  const finishes = new Set([mat])
  const surface = Number.isInteger(object.textureId)
    ? surfaceFor(catalog[object.textureId])
    : null
  if (study || surface) {
    const materials = new Set(group.children.map((o) => o.material))
    for (const m of materials) if (m.userData.finish) finishes.add(m)
    if (surface && !materials.has(mat)) {
      const main = [...materials].find((m) => m.isMeshStandardMaterial)
      if (main) finishes.add(main)
    }
    for (const m of finishes) {
      m.color.setHex(
        study && !surface && color === study.original ? study.base : color,
      )
      if (surface) {
        m.roughness = surface.roughness
        m.metalness = surface.metalness
      }
    }
    if (surface || study.crop) {
      const image = new Image()
      cancelTexture = () => {
        image.onload = null
      }
      image.onload = () => {
        for (const m of materials) {
          if (surface && m.userData.linen) continue
          if (!m.userData.linen && !finishes.has(m)) continue
          const crop = m.userData.linen
            ? [0.45, 0.609, 0.26, 0.1]
            : (surface?.crop ?? study.crop)
          const map = materialSample(image, { crop })
          const ctx = map.image.getContext('2d')
          const pixels = ctx.getImageData(0, 0, 256, 256),
            data = pixels.data
          let mean = 0
          for (let i = 0; i < data.length; i += 4) mean += data[i + 1] / 65536
          for (let i = 0; i < data.length; i += 4) {
            const contrast =
              shape === 'folio' ? 2.4 : m.userData.linen ? 0.6 : 1.65
            const tone = T.MathUtils.clamp(
              231 + (data[i + 1] - mean) * contrast,
              158,
              255,
            )
            data[i] = data[i + 1] = data[i + 2] = tone
          }
          ctx.putImageData(pixels, 0, 0)
          if (m.userData.grain) {
            map.center.set(0.5, 0.5)
            map.rotation = Math.PI / 2
          }
          map.repeat.set(shape === 'folio' ? 3 : 5, shape === 'folio' ? 1 : 4)
          m.map = map
          m.bumpMap = map
          if (shape === 'cloud') map.repeat.set(10, 6)
          m.bumpScale = shape === 'cloud' || shape === 'moss' ? 0.006 : 0.003
          m.needsUpdate = true
        }
        draw()
      }
      image.src = surface?.src || object.photo || '/studies.png'
    }
  }
  return { study, finishes, cancel: cancelTexture }
}
