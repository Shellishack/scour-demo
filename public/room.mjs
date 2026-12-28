import * as T from '/vendor/three.module.js'
import { buildPiece } from './objects.mjs'

// Estimated boundaries of the back wall in the two square source views.
// Each ray hits either the back wall, a side wall, the ceiling or the floor.
const spaces = {
  paris: [0.153, 0.904, 0.17, 0.7],
  walnut: [0.14, 0.889, 0.22, 0.67],
}
const distance = 6,
  eye = 1.22
export function floorDepth(u, v, [left, right, top, bottom]) {
  return (
    distance /
    Math.max(
      1,
      (u - 0.5) / (left - 0.5),
      (u - 0.5) / (right - 0.5),
      (v - 0.5) / (top - 0.5),
      (v - 0.5) / (bottom - 0.5),
    )
  )
}

// A surfel is a planar Gaussian in world space. Adjacent rays give its two
// tangent vectors, including the larger footprint on oblique surfaces.
function reconstruct(image, edges) {
  const n = 448,
    f = (distance * (edges[3] - 0.5)) / eye
  const source = document.createElement('canvas')
  source.width = source.height = n
  const ctx = source.getContext('2d')
  ctx.drawImage(image, 0, 0, n, n)
  const pixels = ctx.getImageData(0, 0, n, n).data
  const geometry = new T.InstancedBufferGeometry()
  const plane = new T.PlaneGeometry(2, 2)
  geometry.index = plane.index
  geometry.setAttribute('position', plane.attributes.position)
  const coords = new Float32Array(n * n * 3),
    du = coords.slice(),
    dv = coords.slice()
  const point = (u, v) => {
    const d = floorDepth(u, v, edges)
    return [((u - 0.5) * d) / f, eye + ((0.5 - v) * d) / f, distance - d]
  }
  for (let i = 0; i < n * n; i++) {
    const u = ((i % n) + 0.5) / n,
      v = (Math.floor(i / n) + 0.5) / n
    const center = point(u, v),
      right = point(u + 1 / n, v),
      up = point(u, v - 1 / n)
    coords.set(center, i * 3)
    for (let c = 0; c < 3; c++) {
      du[i * 3 + c] = (right[c] - center[c]) * 2.35
      dv[i * 3 + c] = (up[c] - center[c]) * 2.35
    }
  }
  for (const [name, array] of Object.entries({
    center: coords,
    axisU: du,
    axisV: dv,
  }))
    geometry.setAttribute(name, new T.InstancedBufferAttribute(array, 3))
  geometry.setAttribute(
    'tint',
    new T.InstancedBufferAttribute(new Uint8Array(pixels.buffer), 4, true),
  )
  geometry.instanceCount = n * n
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `attribute vec3 center,axisU,axisV;
   attribute vec4 tint;
   varying vec2 delta; varying vec3 rgb;
   void main(){
     delta=position.xy;rgb=pow((tint.rgb+.055)/1.055,vec3(2.4));
     gl_Position=projectionMatrix*modelViewMatrix*vec4(center+axisU*delta.x+axisV*delta.y,1.);
   }`,
    fragmentShader: `varying vec2 delta; varying vec3 rgb;
   void main(){
     float r=dot(delta,delta);
     if(r>1.)discard;
     gl_FragColor=vec4(rgb,exp(-4.2*r));
   }`,
  })
  const layer = new T.Mesh(geometry, material)
  layer.frustumCulled = false
  return layer
}
function release(root) {
  root.traverse((o) => {
    o.geometry?.dispose()
    o.material?.map?.dispose()
    o.material?.dispose()
  })
}
export function roomView(host, onSelect) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
  const scene = new T.Scene(),
    room = new T.Scene(),
    camera = new T.PerspectiveCamera(52, 1, 0.1, 20)
  const canvas = renderer.domElement
  host.append(canvas)
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const sky = new T.HemisphereLight(0xfff6ea, 0xc69c70, 1.6)
  const sun = new T.DirectionalLight(0xffedd3, 2.25)
  sun.position.set(-4, 6, 4)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -4, right: 4, bottom: -4, top: 4 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.005
  sun.shadow.radius = 5
  const floor = new T.Mesh(
    new T.PlaneGeometry(16, 16),
    new T.ShadowMaterial({ opacity: 0.31 }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(sun, sky, floor)
  let selected,
    drag,
    disposed = false,
    space = 'paris',
    offset = 0,
    request = 0
  const items = []
  // Cache the room between viewpoint changes. Dragging a piece only redraws meshes.
  const target = new T.WebGLRenderTarget(1, 1)
  target.texture.colorSpace = T.SRGBColorSpace
  scene.background = target.texture
  const render = () => {
    if (!disposed) renderer.render(scene, camera)
  }
  function perspective() {
    const aspect = host.clientWidth / host.clientHeight
    camera.aspect = aspect
    const focal = (distance * (spaces[space][3] - 0.5)) / eye
    camera.fov = T.MathUtils.radToDeg(
      2 * Math.atan(0.46 / (focal * Math.max(1, aspect))),
    )
    camera.position.set(offset, eye, distance)
    camera.lookAt(0, eye, 0)
    camera.updateProjectionMatrix()
    renderer.setRenderTarget(target)
    renderer.setClearColor(0x332317, 1)
    renderer.render(room, camera)
    renderer.setRenderTarget(null)
    render()
  }
  function resize() {
    if (!host.clientWidth || !host.clientHeight) return
    renderer.setSize(host.clientWidth, host.clientHeight, false)
    target.setSize(canvas.width, canvas.height)
    perspective()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()
  async function switchRoom(name) {
    const token = ++request
    const image = new Image()
    image.src = '/rooms/' + name + '.png'
    await image.decode()
    if (disposed || request !== token) return
    release(room)
    room.clear()
    room.add(reconstruct(image, spaces[name]))
    space = name
    sky.intensity = name === 'walnut' ? 1.1 : 1.62
    sun.intensity = name === 'walnut' ? 1.85 : 2.32
    perspective()
  }
  function select(item) {
    selected = item
    onSelect(item, items)
    render()
  }
  function constrain(item, x, z) {
    const box = new T.Box3().setFromObject(item.group)
    const pos = item.group.position
    pos.x = T.MathUtils.clamp(
      x,
      -2.07 + pos.x - box.min.x,
      2.24 + pos.x - box.max.x,
    )
    pos.z = T.MathUtils.clamp(
      z,
      0.04 + pos.z - box.min.z,
      3.08 + pos.z - box.max.z,
    )
  }
  function add(model, x = 0, z = 1.35, rotation = 0) {
    const group = new T.Group()
    const { cancel } = buildPiece(group, model, render)
    const unit = model.shape === 'puff' ? 0.64 : 1
    group.scale
      .set(model.scale || 1, model.height || 1, model.depth || 1)
      .multiplyScalar(unit)
    group.rotation.y = rotation
    group.position.y = -new T.Box3().setFromObject(group).min.y
    scene.add(group)
    const item = { model, group, cancel }
    items.push(item)
    constrain(item, x, z)
    select(item)
  }
  const ray = new T.Raycaster(),
    ground = new T.Plane(new T.Vector3(0, 1, 0), 0)
  function cast(e) {
    const r = canvas.getBoundingClientRect()
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        1 - ((e.clientY - r.top) / r.height) * 2,
      ),
      camera,
    )
  }
  function floorPoint(e) {
    cast(e)
    return ray.ray.intersectPlane(ground, new T.Vector3())
  }
  canvas.onpointerdown = (e) => {
    cast(e)
    const hit = ray.intersectObjects(
      items.map((i) => i.group),
      true,
    )[0]
    const item = items.find((i) => i.group === hit?.object.parent)
    if (item) select(item)
    canvas.setPointerCapture(e.pointerId)
    drag = {
      item,
      x: e.clientX,
      y: e.clientY,
      offset,
      pos: item?.group.position.clone(),
    }
  }
  canvas.onpointermove = (e) => {
    if (!drag) return
    if (!drag.item) {
      offset = T.MathUtils.clamp(
        drag.offset + (drag.x - e.clientX) * 0.003,
        -0.29,
        0.29,
      )
      perspective()
      return
    }
    const p = drag.pos
    const projected = p.clone().project(camera)
    const r = canvas.getBoundingClientRect()
    const pt = floorPoint({
      clientX: r.left + ((projected.x + 1) * r.width) / 2 + e.clientX - drag.x,
      clientY: r.top + ((1 - projected.y) * r.height) / 2 + e.clientY - drag.y,
    })
    if (pt) {
      constrain(drag.item, pt.x, pt.z)
      render()
    }
  }
  canvas.onpointerup = canvas.onpointercancel = () => (drag = null)
  return {
    add,
    select,
    switchRoom,
    rotate(value) {
      if (!selected) return
      const g = selected.group
      g.rotation.y = (value * Math.PI) / 180
      constrain(selected, g.position.x, g.position.z)
      render()
    },
    remove() {
      if (!selected) return
      selected.cancel?.()
      scene.remove(selected.group)
      release(selected.group)
      items.splice(items.indexOf(selected), 1)
      select(items.at(-1))
    },
    dispose() {
      disposed = true
      observer.disconnect()
      items.forEach((i) => i.cancel?.())
      release(scene)
      release(room)
      target.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
