import * as T from '/vendor/three.module.js'

export function furniture(
  shape,
  { mesh, pad, ball, tube, column, mat, chrome, timber },
) {
  const finish = (color, roughness = 0.65, metalness = 0) =>
    new T.MeshStandardMaterial({ color, roughness, metalness })
  const brass = finish(0xbc863c, 0.32, 0.68)
  const iron = finish(0x242322, 0.52, 0.42)
  const cream = finish(0xf3e9d9)
  const straw = finish(0xd2a670)
  const half = Math.PI / 2
  const rod = (x, y, z, r, h, m) =>
    mesh(new T.CylinderGeometry(r, r, h, 20), x, y, z, m)
  const legs = (width, depth, height, m, thickness = 0.045) => {
    for (const x of [-width, width])
      for (const z of [-depth, depth])
        pad(thickness, height, thickness, x, height / 2, z, 0.008, m)
  }
  const arch = (width, height, thickness, x, y, z, m) => {
    const outline = new T.Shape()
    const radius = width / 2
    outline.moveTo(-radius, 0)
    outline.lineTo(-radius, height - radius)
    outline.absarc(0, height - radius, radius, Math.PI, 0, true)
    outline.lineTo(radius, 0)
    return mesh(
      new T.ExtrudeGeometry(outline, {
        depth: thickness,
        bevelSize: 0.012,
        bevelThickness: 0.012,
        bevelSegments: 3,
      }),
      x,
      y,
      z,
      m,
    )
  }
  if (shape === 'folio') {
    // The photograph has five open bays and six shelves set between full stiles.
    const oak = mat.clone()
    oak.userData.finish = true
    oak.userData.grain = 'cross'
    for (const x of [-0.435, 0.435]) pad(0.034, 2, 0.34, x, 1, 0, 0.003)
    for (let i = 0; i < 6; i++) {
      const y = 0.038 + i * 0.387
      pad(0.84, 0.036, 0.328, 0, y, 0, 0.003, oak)
      pad(0.832, 0.008, 0.311, 0, y - 0.017, -0.004, 0.002, oak)
    }
    pad(0.832, 0.023, 0.287, 0, 0.012, 0, 0.002, oak)
  } else if (shape === 'credenza') {
    const w = 2.08,
      h = 0.84,
      base = 0.235,
      depth = 0.49
    const gap = finish(0x211f12)
    pad(w - 0.016, h - 0.025, depth - 0.035, 0, base + h / 2, -0.02, 0.006)
    for (const y of [base + 0.011, base + h - 0.011])
      pad(w, 0.022, depth, 0, y, 0, 0.003)
    for (const x of [-1.03, 1.03])
      pad(0.02, h - 0.042, depth, x, base + h / 2, 0, 0.002)
    pad(2.04, h - 0.044, 0.015, 0, base + h / 2, 0.215, 0.001, gap)
    // Four recessed doors with 16 rounded vertical reeds each.
    for (let i = 0; i < 4; i++) {
      const cx = (i - 1.5) * 0.509
      pad(0.501, 0.79, 0.013, cx, base + h / 2, 0.226, 0.002)
      for (let j = 0; j < 16; j++) {
        const rib = rod(
          cx + (j - 7.5) * 0.03145,
          base + h / 2,
          0.233,
          0.0125,
          0.787,
          mat,
        )
        rib.scale.z = 0.83
      }
    }
    for (const x of [-0.925, 0.925]) {
      for (const z of [-0.174, 0.174]) rod(x, base / 2, z, 0.015, base, iron)
      pad(0.033, 0.025, 0.38, x, base - 0.012, 0, 0.003, iron)
    }
    for (const z of [-0.174, 0.174])
      pad(1.85, 0.025, 0.024, 0, base - 0.012, z, 0.003, iron)
  } else if (shape === 'dusk') {
    // Elliptical crown, piped perimeter, recessed black plinth and velvet rails.
    pad(1.67, 0.055, 2.06, 0, 0.0275, 0, 0.009, iron)
    pad(1.8, 0.296, 2.15, 0, 0.19, 0.027, 0.038)
    const crown = new T.Shape()
    crown.moveTo(-0.89, 0.04)
    crown.lineTo(-0.89, 0.92)
    crown.absellipse(0, 0.92, 0.89, 0.67, Math.PI, 0, true, 0)
    crown.lineTo(0.89, 0.04)
    crown.closePath()
    mesh(
      new T.ExtrudeGeometry(crown, {
        depth: 0.095,
        curveSegments: 56,
        bevelSegments: 8,
        bevelSize: 0.021,
        bevelThickness: 0.022,
      }),
      0,
      0,
      -1.14,
      mat,
    )
    const piping = [
      [-0.891, 0.05, -1.023],
      [-0.891, 0.75, -1.023],
    ]
    for (let i = 0; i <= 32; i++) {
      const a = (Math.PI * i) / 32
      piping.push([-0.891 * Math.cos(a), 0.92 + 0.67 * Math.sin(a), -1.023])
    }
    piping.push([0.891, 0.75, -1.023], [0.891, 0.05, -1.023])
    tube(piping, 0.006, mat)
    const linen = finish(0xf9e6d2, 0.94)
    linen.userData.linen = true
    linen.side = T.DoubleSide
    pad(1.725, 0.322, 2.05, 0, 0.485, 0.01, 0.071, linen)
    // Map cloth coordinates around the two side rolls and over the foot.
    // Diagonal excess is gathered at each hanging corner.
    const fold = (d) => 0.149 * Math.tanh(d / 0.149)
    function drape(u, v) {
      const side = Math.max(0, Math.abs(u) - 0.757),
        end = Math.max(0, v - 0.955)
      const d = Math.hypot(side, end)
      const corner = Math.min(side, end)
      const ripple =
        0.008 * Math.sin(26 * v + 5 * u) +
        0.004 * Math.sin(67 * v + 19 * u) +
        0.004 * Math.sin(41 * u + 7 * v)
      const tuck = corner * 0.093 * Math.sin((side - end) * 28)
      const x =
        u + Math.sign(u) * (fold(side) - side + side * ripple * 3 + tuck)
      const z = v + fold(end) - end + end * ripple * 2 - tuck
      const edge =
        0.008 * Math.sin(17 * u + 3 * v) * Math.exp(-Math.abs(v - 0.94) * 9)
      const y =
        0.786 -
        0.046 * u * u -
        0.014 * v * v -
        (d - fold(d)) * 0.94 +
        ripple * (0.3 + d) +
        edge +
        0.036 * Math.exp(-((v + 0.49) ** 2) * 520) +
        0.009 * Math.sin(7 * v + u)
      return [x, y, z]
    }
    const surface = (nx, ny, f, m) => {
      const geo = new T.PlaneGeometry(1, 1, nx, ny)
      const { position, uv } = geo.attributes
      for (let i = 0; i < position.count; i++)
        position.setXYZ(i, ...f(uv.getX(i), 1 - uv.getY(i)))
      geo.computeVertexNormals()
      return mesh(geo, 0, 0, 0, m)
    }
    surface(
      144,
      128,
      (a, b) => drape((a - 0.5) * 2.48, b * 2.043 - 0.57),
      linen,
    )
    for (const edge of [-1, 1]) {
      tube(
        Array.from({ length: 42 }, (_, i) =>
          drape(edge * 1.24, -0.57 + (i * 2.043) / 41),
        ),
        0.006,
        linen,
      )
    }
    for (const z of [-0.57, 1.473])
      tube(
        Array.from({ length: 43 }, (_, i) => drape((i / 42 - 0.5) * 2.48, z)),
        0.006,
        linen,
      )
    // Closed, slightly asymmetric knife-edge cushions with a sewn welt.
    for (const sign of [-1, 1]) {
      const pillow = (a, b, face) => {
        const u = a * 2 - 1,
          v = b * 2 - 1
        const bulge = Math.max(0, (1 - u * u) * (1 - v * v)) ** 0.56
        const x =
          sign * 0.413 + u * (0.393 + 0.018 * v * v) + 0.009 * Math.sin(3 * v)
        const z = -0.768 + v * (0.257 + 0.018 * u * u) + sign * u * 0.014
        const y =
          0.771 -
          v * 0.075 +
          face * bulge * 0.153 +
          0.007 * Math.sin(18 * u + sign * 3 * v) * Math.abs(v) ** 4 +
          0.009 * sign * u
        return [x, y, z]
      }
      for (const face of [-1, 1])
        surface(56, 32, (a, b) => pillow(a, b, face), linen)
      for (const edge of [0, 1]) {
        tube(
          Array.from({ length: 24 }, (_, i) => pillow(i / 23, edge, 0)),
          0.005,
          linen,
        )
        tube(
          Array.from({ length: 24 }, (_, i) => pillow(edge, i / 23, 0)),
          0.005,
          linen,
        )
      }
    }
  } else if (shape === 'lido' || shape === 'grove') {
    const chest = shape === 'lido',
      tall = !chest
    const width = chest ? 1.32 : 1.19,
      height = chest ? 1.14 : 1.87
    const foot = chest ? 0.12 : 0.22
    legs(width / 2 - 0.055, 0.21, foot, tall ? timber : mat)
    pad(width, height, 0.54, 0, foot + height / 2, 0, 0.02)
    const count = chest ? 3 : 2
    for (let i = 0; i < count; i++) {
      const x = chest ? 0 : ((i - (count - 1) / 2) * (width - 0.04)) / count
      const y = foot + (chest ? ((i + 0.5) * height) / count : height / 2)
      const w = chest ? width - 0.06 : (width - 0.04) / count - 0.01
      pad(
        w,
        (chest ? height / count : height) - 0.022,
        0.045,
        x,
        y,
        0.277,
        0.008,
      )
      if (chest) ball(0, y, 0.33, 0.034, 0.034, 0.034, brass)
      else rod(x > 0 ? 0.049 : -0.049, y, 0.331, 0.011, 0.52, brass)
    }
  } else if (shape === 'orbit') {
    mat.metalness = 0.74
    mat.roughness = 0.25
    rod(-0.125, 0.008, 0, 0.225, 0.016, iron)
    rod(-0.125, 0.037, 0, 0.236, 0.052, mat)
    rod(-0.125, 0.065, 0, 0.23, 0.007, mat)
    rod(-0.278, 0.778, 0, 0.019, 1.427, mat)
    rod(-0.278, 1.494, 0, 0.015, 0.033, mat)
    const arc = new T.CubicBezierCurve3(
      new T.Vector3(-0.278, 1.5, 0),
      new T.Vector3(-0.278, 2.053, 0),
      new T.Vector3(0.307, 2.075, 0),
      new T.Vector3(0.307, 1.794, 0),
    )
    mesh(new T.TubeGeometry(arc, 72, 0.011, 20), 0, 0, 0, mat)
    rod(0.307, 1.78, 0, 0.026, 0.051, mat)
    mesh(new T.CylinderGeometry(0.032, 0.079, 0.031, 40), 0.307, 1.755, 0, mat)
    cream.emissive.setHex(0xffc27d)
    cream.emissiveIntensity = 0.44
    ball(0.307, 1.575, 0, 0.179, 0.179, 0.179, cream)
  } else if (shape === 'ridge') {
    for (const x of [-0.55, 0.55])
      for (const z of [-0.31, 0.31])
        pad(0.056, 1.87, 0.056, x, 0.91, z * 0.5, 0.007).rotation.x = -z * 1.04
    pad(1.1, 0.06, 0.5, 0, 0.31, 0, 0.01)
    rod(0, 1.78, 0, 0.022, 1.12, brass).rotation.z = half
  } else if (shape === 'cane' || shape === 'draft') {
    const desk = shape === 'draft'
    const h = desk ? 0.82 : 0.45,
      d = desk ? 0.72 : 0.45
    legs(0.96, d / 2 - 0.03, h, desk ? iron : mat)
    pad(2, 0.09, d, 0, h, 0, 0.012)
    if (desk) {
      for (const x of [-0.48, 0.48]) {
        pad(0.94, 0.16, d - 0.04, x, h - 0.11, 0, 0.01)
        pad(0.31, 0.023, 0.035, x, h - 0.1, d / 2, 0.005, iron)
      }
    } else {
      pad(1.86, 0.028, d - 0.09, 0, h + 0.043, 0, 0.012, straw)
      for (let i = -18; i <= 18; i++)
        pad(0.014, 0.012, d - 0.1, i * 0.05, h + 0.057, 0, 0.005, cream)
    }
  } else if (shape === 'puff') {
    column(0.526, 0.04, 0.02, iron)
    // Continuous channel tufting follows the rounded top and bottom edges.
    const profile = [
      [0, 0.031],
      [0.49, 0.031],
      [0.55, 0.039],
      [0.58, 0.06],
      [0.598, 0.1],
      [0.605, 0.17],
      [0.605, 0.5],
      [0.599, 0.565],
      [0.582, 0.61],
      [0.565, 0.629],
      [0.51, 0.647],
      [0.38, 0.664],
      [0.19, 0.677],
      [0, 0.68],
    ]
    const body = new T.LatheGeometry(
      profile.map((p) => new T.Vector2(...p)),
      640,
    )
    const pos = body.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const a = (Math.floor(i / profile.length) * 2 * Math.PI) / 640
      const indent = (1 - Math.cos(a * 64)) * 0.5
      const fade = Math.min(
        1,
        Math.max(0, (pos.getY(i) - 0.04) * 22),
        Math.max(0, (0.64 - pos.getY(i)) * 23),
      )
      const r = profile[i % profile.length][0] - 0.016 * fade * indent ** 3
      pos.setXYZ(i, r * Math.sin(a), pos.getY(i), r * Math.cos(a))
    }
    body.computeVertexNormals()
    mesh(body, 0, 0, 0, mat)
    mesh(
      new T.TorusGeometry(0.567, 0.005, 10, 128),
      0,
      0.629,
      0,
      mat,
    ).rotation.x = half
  } else if (shape === 'ova') {
    const points = []
    for (let i = 0; i <= 64; i++) {
      const a = (i * Math.PI) / 32
      points.push([0.36 * Math.sin(a), 0.99 + 0.97 * Math.cos(a), 0.08])
    }
    tube(points, 0.019, mat)
    const glass = finish(0xc8c3b8, 0.15, 0.28)
    mesh(new T.CircleGeometry(1, 64).scale(0.36, 0.97, 1), 0, 0.99, 0.08, glass)
    tube(
      [
        [0, 1.45, 0.04],
        [0, 0.7, -0.22],
        [0, 0.02, -0.49],
      ],
      0.024,
      mat,
    )
    rod(0, 0.1, -0.21, 0.017, 0.55, mat).rotation.x = half
  } else if (shape === 'screen') {
    for (const x of [-0.61, 0, 0.61]) {
      const a = x === 0 ? 0.45 : -0.45
      const z = Math.abs(x) * 0.45
      const panel = arch(0.69, 1.91, 0.03, x, 0.05, z, timber)
      panel.rotation.y = a
      const woven = arch(0.61, 1.83, 0.02, x, 0.09, z + 0.034, mat)
      woven.rotation.y = a
      for (const offset of [-0.34, 0.34])
        rod(
          x + offset * Math.cos(a),
          0.77,
          z - offset * Math.sin(a),
          0.021,
          1.54,
          timber,
        )
    }
  } else if (shape === 'loop') {
    for (const x of [-0.36, 0.36])
      for (const z of [-0.34, 0.34]) {
        const leg = rod(x, 0.3, z, 0.035, 0.62, mat)
        leg.rotation.z = x * 0.32
        leg.rotation.x = -z * 0.25
      }
    column(0.44, 0.11, 0.61, straw)
    for (const x of [-0.31, 0.31]) rod(x, 0.85, -0.3, 0.035, 0.44, mat)
    tube(
      [
        [-0.44, 1.08, 0],
        [-0.31, 1.08, -0.3],
        [0, 1.1, -0.42],
        [0.31, 1.08, -0.3],
        [0.44, 1.08, 0],
      ],
      0.066,
      mat,
    )
  } else if (shape === 'riva') {
    for (const x of [-0.58, 0.58])
      for (const z of [-0.31, 0.31]) {
        rod(x, 0.58, z, 0.021, 1, chrome)
        rod(x, 0.084, z, 0.082, 0.048, iron).rotation.z = half
      }
    for (const y of [0.23, 1.02]) {
      pad(1.2, 0.055, 0.66, 0, y, 0, 0.015)
      for (const z of [-0.31, 0.31])
        pad(1.2, 0.088, 0.025, 0, y + 0.05, z, 0.01)
      for (const x of [-0.58, 0.58])
        pad(0.025, 0.088, 0.63, x, y + 0.05, 0, 0.01)
    }
    tube(
      [
        [0.58, 1, -0.31],
        [0.58, 1.28, -0.3],
        [0.58, 1.31, 0],
        [0.58, 1.28, 0.3],
        [0.58, 1, 0.31],
      ],
      0.02,
      chrome,
    )
  } else if (shape === 'shore') {
    legs(0.91, 0.33, 0.14, timber, 0.12)
    pad(2.16, 0.55, 0.93, 0, 0.4, 0, 0.24)
    pad(1.91, 0.23, 0.91, 0.08, 0.68, 0, 0.11)
    ball(-0.85, 0.78, 0, 0.28, 0.61, 0.46)
    ball(-0.59, 0.85, -0.29, 0.54, 0.47, 0.22)
  } else if (shape === 'amphora') {
    const silhouette = [
      [0, 0],
      [0.25, 0],
      [0.3, 0.14],
      [0.39, 0.47],
      [0.34, 0.73],
      [0.16, 0.97],
      [0.15, 1.68],
      [0.26, 1.87],
      [0.23, 1.87],
      [0.13, 1.68],
      [0.13, 0.96],
      [0.32, 0.73],
      [0.36, 0.47],
      [0.23, 0.05],
      [0, 0.05],
    ]
    mesh(
      new T.LatheGeometry(
        silhouette.map((p) => new T.Vector2(...p)),
        64,
      ),
      0,
      0,
      0,
    )
    for (const x of [-1, 1])
      tube(
        [
          [0.15 * x, 1.41, 0],
          [0.34 * x, 1.38, 0],
          [0.38 * x, 1.15, 0],
          [0.18 * x, 0.9, 0],
        ],
        0.032,
        mat,
      )
  }
}
