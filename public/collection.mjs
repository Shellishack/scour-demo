import * as T from '/vendor/three.module.js'
const pi = Math.PI,
  tau = pi * 2
const patterns = new Map()
// Grayscale albedo doubles as a relief map. Mirrored edges keep grain continuous.
function texture(type) {
  if (!patterns.has(type)) {
    const c = document.createElement('canvas'),
      n = 512
    c.width = c.height = n
    const ctx = c.getContext('2d'),
      pixels = ctx.createImageData(n, n)
    let seed = 7345
    const random = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    const grid = Float32Array.from({ length: 65536 }, random)
    const f = (t) => t * t * (3 - 2 * t)
    function noise(x, y) {
      const i = Math.floor(x),
        j = Math.floor(y),
        u = f(x - i),
        v = f(y - j)
      const k = (i + 256 * j) & 65535
      return (
        (1 - v) * ((1 - u) * grid[k] + u * grid[(k + 1) & 65535]) +
        v * ((1 - u) * grid[(k + 256) & 65535] + u * grid[(k + 257) & 65535])
      )
    }
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const grain = random() - 0.5
        let a
        if (type === 'wood') {
          const k =
            y +
            14 * noise(x / 180, y / 74) +
            4 * noise(x / 49, y / 38) +
            0.28 * grain
          a =
            166 +
            56 * noise(x / 90, k / 3) +
            19 * grain -
            40 * Math.pow(0.5 + 0.5 * Math.sin(k * 0.8), 6) +
            48 * noise(x / 215, k / 17) +
            16 * Math.sin(k * 0.24)
        } else if (type === 'stone') {
          const v =
            noise(x / 130, y / 130) +
            0.28 * noise(x / 40, y / 40) +
            0.11 * noise(x / 9, y / 9) +
            0.035 * noise(x / 2, y / 2)
          a =
            171 +
            v * 58 +
            grain * 17 -
            115 * Math.exp(-29 * Math.abs(v - 0.72)) -
            52 * Math.exp(-39 * Math.abs(v - 0.57))
        } else if (type === 'cane') {
          const u = x % 16,
            v = y % 16
          a =
            Math.abs(u - 8) + Math.abs(v - 8) < 5
              ? 68
              : 204 + 31 * Math.sin((u < 5 ? v : u) * 0.7) + grain * 24
        } else if (type === 'leather') {
          a =
            211 +
            35 * noise(x / 4, y / 4) +
            grain * 27 -
            34 * Math.pow(noise(x / 8, y / 9), 9)
        } else {
          a =
            168 +
            grain * 74 +
            55 * noise(x / 4, y / 4) +
            28 * Math.sin(x * 1.61) * Math.cos(y * 1.6) +
            32 * noise(x / 62, y / 62)
        }
        const i = (x + y * n) * 4
        pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = a
        pixels.data[i + 3] = 255
      }
    ctx.putImageData(pixels, 0, 0)
    patterns.set(type, c)
  }
  const tex = new T.CanvasTexture(patterns.get(type))
  tex.wrapS = tex.wrapT = T.MirroredRepeatWrapping
  tex.anisotropy = 4
  return tex
}
function apply(m, type, repeat = 1) {
  const map = texture(type)
  map.repeat.set(repeat, repeat)
  m.map = m.bumpMap = map
  m.bumpScale = type === 'stone' ? 0.001 : type === 'cane' ? 0.011 : 0.004
  m.roughness = { wood: 0.41, stone: 0.28, leather: 0.47 }[type] ?? 0.87
  return m
}
const styles = {
  alba: ['cloth', 0.19],
  tambour: ['wood', 0.12],
  dune: ['cloth', 0.24],
  caldera: ['stone', 0.32],
  nori: ['cloth', 0.18],
  atelier: ['wood', 0.24],
  porto: ['cloth', 0.17],
  bento: ['wood', 0.22],
  como: ['leather', 0.26],
  sol: ['wood', 0.28],
}
export function collection(shape, { mesh, pad, mat }) {
  const cushions = []
  if (!styles[shape]) return
  const [type, pitch] = styles[shape]
  apply(mat, type, type === 'cloth' ? 1.2 : 1)
  const finish = (color, roughness = 0.5, metalness = 0) =>
    new T.MeshStandardMaterial({ color, roughness, metalness })
  const brass = finish(0xb38548, 0.29, 0.73),
    dark = finish(0x271b15, 0.46, 0.32)
  const wood =
    type === 'wood'
      ? mat
      : apply(finish(shape === 'nori' ? 0xba8652 : 0x62351e), 'wood')
  const thread = finish(mat.color.clone().multiplyScalar(0.66), 0.87)
  const box = (x, y, z, w, h, d, m = wood, r = 0.012) =>
    pad(w, h, d, x, y, z, r, m)
  const post = (x, y, z, r, h, m = wood, b = r) =>
    mesh(new T.CylinderGeometry(r, b, h, 48), x, y, z, m)
  const sides = [-1, 1]
  function legs(x, z, h, r = 0.036, m = wood, splay = 0.07) {
    for (const i of sides)
      for (const j of sides) {
        const a = post(x * i, h / 2, z * j, r, h, m, r * 0.67)
        a.rotation.z = i * splay
        a.rotation.x = -j * splay
        post(
          i * (x + (h * splay) / 2),
          0.012,
          j * (z + (h * splay) / 2),
          r * 0.7,
          0.024,
          brass,
        )
      }
  }
  const pow = (x, p) => Math.sign(x) * Math.pow(Math.abs(x), p)
  // Upholstery with softened corners, a crowned center and a separate welt.
  function pillow(x, y, z, w, h, d, m = mat, p = 0.52, seam = true, tilt = 0) {
    const g = new T.SphereGeometry(1, 64, 36),
      pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const u = g.attributes.uv.getX(i) * tau,
        v = (g.attributes.uv.getY(i) - 0.5) * pi
      const t = pow(Math.cos(v), p)
      const wrinkle =
        0.008 *
        Math.sin(28 * u + 4 * v) *
        Math.sin(17 * u - 2 * v) *
        Math.sin(2 * v) ** 2
      pos.setXYZ(
        i,
        ((t + wrinkle) * pow(Math.cos(u), p) * w) / 2,
        (pow(Math.sin(v), p) * h) / 2,
        (-(t + wrinkle) * pow(Math.sin(u), p) * d) / 2,
      )
    }
    g.computeVertexNormals()
    const cushion = mesh(g, x, y, z, m)
    cushion.rotation.x = tilt
    cushions.push(cushion)
    if (seam) {
      const points = Array.from(
        { length: 97 },
        (_, i) =>
          new T.Vector3(
            (w / 2) * pow(Math.cos((i * tau) / 96), p),
            0,
            (d / 2) * pow(Math.sin((i * tau) / 96), p),
          ),
      )
      const welt = mesh(
        new T.TubeGeometry(
          new T.CatmullRomCurve3(points.slice(0, -1), true),
          112,
          0.0045,
          6,
          true,
        ),
        0,
        0,
        0,
        thread,
      )
      welt.position.set(x, y, z)
      welt.rotation.x = tilt
    }
  }
  function slats(x, y, z, w, h, n) {
    for (let i = 0; i < n; i++)
      box(
        x - w / 2 + ((i + 0.5) * w) / n,
        y,
        z,
        (w / n) * 0.92,
        h,
        0.039,
        mat,
        0.017,
      )
  }
  function drawer(x, y, z, w, h) {
    box(x, y, z, w, h, 0.045, mat, 0.008)
    box(x, y, z + 0.049, 0.18, 0.014, 0.017, brass, 0.005)
    for (const i of sides)
      box(x + i * 0.074, y, z + 0.033, 0.011, 0.012, 0.033, brass)
  }
  switch (shape) {
    case 'alba':
      post(0, 0.075, 0, 0.47, 0.15, wood)
      post(0, 0.158, 0, 0.455, 0.016, brass)
      pillow(0, 0.35, 0.045, 1.21, 0.41, 1.13, mat, 0.69)
      pillow(0, 0.753, -0.36, 1.29, 0.99, 0.395, mat, 0.81, true, -0.23)
      for (const s of sides)
        pillow(
          s * 0.554,
          0.53,
          0.045,
          0.333,
          0.66,
          0.99,
          mat,
          0.78,
          true,
          0.155,
        )
      break
    case 'tambour':
      legs(0.56, 0.23, 0.31, 0.048)
      box(0, 0.31, 0, 1.36, 0.085, 0.596)
      box(0, 0.915, 0, 1.32, 1.16, 0.57, dark)
      for (const i of sides) {
        box(i * 0.662, 0.91, 0, 0.053, 1.16, 0.62)
        box(0, 0.91 + i * 0.574, 0, 1.395, 0.063, 0.65)
        slats(i * 0.32, 0.91, 0.295, 0.625, 1.07, 17)
        post(i * 0.058, 0.91, 0.365, 0.013, 0.28, brass)
        for (const j of sides)
          box(i * 0.058, 0.91 + j * 0.11, 0.336, 0.016, 0.016, 0.071, brass)
      }
      box(0, 0.91, -0.296, 1.31, 1.09, 0.038)
      break
    case 'dune':
      legs(0.78, 0.325, 0.195, 0.044)
      box(0, 0.192, 0, 1.89, 0.096, 0.79, wood, 0.045)
      pillow(0, 0.357, 0, 2.06, 0.312, 0.91, mat, 0.51)
      pillow(-0.66, 0.639, -0.12, 0.85, 0.58, 0.74, mat, 0.8)
      pillow(0.018, 0.615, -0.308, 1.11, 0.428, 0.31, mat, 0.83, true, -0.27)
      break
    case 'caldera':
      for (let i = 0; i < 3; i++) {
        const x = 0.51 * Math.sin((i * tau) / 3),
          z = 0.36 * Math.cos((i * tau) / 3)
        post(x, 0.21, z, 0.187, 0.42, mat, 0.224)
        post(x, 0.412, z, 0.18, 0.033, brass)
      }
      for (const [y, r, h, m] of [
        [0.43, 0.95, 0.026, brass],
        [0.482, 1, 0.084, mat],
      ]) {
        const profile = [
          [0, -0.5],
          [0.975, -0.5],
          [0.996, -0.36],
          [1, 0],
          [0.997, 0.34],
          [0.983, 0.5],
          [0, 0.5],
        ].map(([a, b]) => new T.Vector2(a * r, b * h))
        const g = new T.LatheGeometry(profile, 100)
        const { position: P, uv } = g.attributes
        for (let i = 0; i < P.count; i++)
          uv.setXY(i, P.getX(i) * 0.5 + 0.5, P.getZ(i) * 0.5 + 0.5)
        mesh(g, 0, y, 0, m).scale.z = 0.695
      }
      break
    case 'nori':
      for (const i of sides) {
        for (const j of sides) {
          const leg = post(i * 0.52, 0.375, j * 0.39, 0.038, 0.75, wood, 0.025)
          leg.rotation.x = -j * 0.16
        }
        box(i * 0.52, 0.746, 0, 0.112, 0.063, 0.945, wood, 0.03)
        box(i * 0.52, 0.365, 0, 0.067, 0.095, 0.84)
        box(i * 0.45, 0.716, -0.437, 0.059, 0.911, 0.068).rotation.x = -0.24
      }
      for (const j of sides) box(0, 0.35, j * 0.337, 1.03, 0.08, 0.06)
      for (let i = 0; i < 6; i++)
        box(0, 0.49 + i * 0.115, -0.438 - i * 0.028, 0.92, 0.081, 0.035)
      pillow(0, 0.491, 0.025, 0.965, 0.243, 0.934)
      pillow(0, 0.865, -0.329, 0.952, 0.69, 0.236, mat, 0.48, true, -0.24)
      break

    case 'atelier':
      legs(0.887, 0.337, 0.81, 0.047)
      box(0, 0.824, 0, 2.09, 0.075, 0.92, mat, 0.032)
      box(
        0,
        0.866,
        0,
        1.805,
        0.012,
        0.72,
        apply(finish(0x50342b), 'leather'),
        0.005,
      )
      box(0, 0.707, -0.035, 1.73, 0.18, 0.692, dark)
      for (const i of [-1, 0, 1]) drawer(i * 0.572, 0.707, 0.334, 0.561, 0.16)
      break
    case 'porto':
      box(0, 0.082, 0, 2.05, 0.16, 0.825, wood, 0.035)
      pillow(0, 0.209, 0, 2.29, 0.22, 1, mat, 0.36)
      pillow(0, 0.588, -0.393, 2.29, 0.84, 0.282, mat, 0.4)
      for (const i of sides) {
        pillow(i * 0.465, 0.413, 0.11, 0.927, 0.278, 0.84, mat, 0.385)
        pillow(
          i * 0.465,
          0.799,
          -0.138,
          0.931,
          0.621,
          0.304,
          mat,
          0.48,
          true,
          -0.18,
        )
        pillow(i * 1.054, 0.524, 0.055, 0.263, 0.635, 0.965, mat, 0.48)
      }
      break
    case 'bento':
      legs(0.421, 0.292, 0.255, 0.042)
      box(0, 0.593, 0, 1, 0.758, 0.733, mat, 0.032)
      box(0, 0.59, 0.37, 0.939, 0.68, 0.025, dark)
      drawer(0, 0.815, 0.406, 0.924, 0.21)
      box(0, 0.476, 0.4, 0.912, 0.42, 0.046, mat, 0.016)
      box(
        0,
        0.476,
        0.425,
        0.808,
        0.33,
        0.012,
        apply(finish(0xe3b673), 'cane', 1),
      )
      post(0.341, 0.48, 0.459, 0.028, 0.064, brass).rotation.x = pi / 2
      break
    case 'como':
      legs(0.854, 0.304, 0.251, 0.04, dark)
      box(0, 0.249, 0, 2.032, 0.096, 0.876, wood, 0.036)
      box(0, 0.301, 0, 1.98, 0.012, 0.818, brass)
      pillow(0, 0.412, 0, 2.03, 0.236, 0.897, mat, 0.38)
      for (const i of sides) {
        const bolster = post(0.811 * i, 0.664, 0, 0.145, 0.824, mat)
        bolster.rotation.x = pi / 2
        bolster.geometry.setAttribute(
          'color',
          new T.BufferAttribute(
            new Float32Array(
              bolster.geometry.attributes.position.count * 3,
            ).fill(1),
            3,
          ),
        )
        for (const j of sides)
          mesh(
            new T.TorusGeometry(0.142, 0.005, 8, 64),
            0.811 * i,
            0.664,
            j * 0.401,
            thread,
          )
      }
      break
    case 'sol':
      post(0, 0.033, 0, 0.504, 0.066, wood, 0.536)
      post(0, 0.453, 0, 0.234, 0.801, mat, 0.421)
      for (let i = 0; i < 56; i++) {
        const a = (i * tau) / 56
        const rib = post(
          0.324 * Math.sin(a),
          0.45,
          0.324 * Math.cos(a),
          0.015,
          0.813,
          mat,
          0.026,
        )
        rib.quaternion.setFromUnitVectors(
          new T.Vector3(0, 1, 0),
          new T.Vector3(
            -0.187 * Math.sin(a),
            0.8,
            -0.187 * Math.cos(a),
          ).normalize(),
        )
      }
      post(0, 0.829, 0, 0.334, 0.059, brass)
      post(0, 0.873, 0, 0.898, 0.069, mat, 0.797)
      post(0, 0.934, 0, 0.966, 0.066, mat, 0.944)
      break
  }
  // Bake soft contact shading into the upholstery near adjacent cushions.
  for (const cushion of cushions) {
    const g = cushion.geometry,
      pos = g.attributes.position
    const shades = new Float32Array(pos.count * 3)
    g.computeBoundingBox()
    const point = new T.Vector3()
    for (let i = 0; i < pos.count; i++) {
      point
        .fromBufferAttribute(pos, i)
        .applyEuler(cushion.rotation)
        .add(cushion.position)
      let light = 1
      for (const other of cushions) {
        if (other === cushion) continue
        const p = point
          .clone()
          .sub(other.position)
          .applyAxisAngle(new T.Vector3(1, 0, 0), -other.rotation.x)
        if (!other.geometry.boundingBox) other.geometry.computeBoundingBox()
        const b = other.geometry.boundingBox.max
        const distance =
          (Math.hypot((p.x / b.x) ** 2, (p.y / b.y) ** 2, (p.z / b.z) ** 2) **
            0.5 -
            1) *
          Math.min(b.x, b.y, b.z)
        light *= 1 - 0.59 * Math.exp(-Math.max(0, distance) * 16)
      }
      shades.fill(Math.max(0.22, light), i * 3, i * 3 + 3)
    }
    g.setAttribute('color', new T.BufferAttribute(shades, 3))
    cushion.material.vertexColors = true
  }
  return {
    collection: true,
    base: mat.color.getHex(),
    original: mat.color.getHex(),
    pitch,
    yaw: -0.49,
  }
}
