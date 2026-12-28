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
    for (const x of [-0.55, 0.55]) pad(0.055, 2, 0.44, x, 1, 0, 0.008)
    for (let i = 0; i <= 5; i++)
      pad(1.08, 0.045, 0.43, 0, 0.025 + i * 0.39, 0, 0.008)
  } else if (shape === 'dusk') {
    arch(1.74, 1.32, 0.12, 0, 0.07, -1.09, mat)
    pad(1.78, 0.27, 2.16, 0, 0.18, 0.03, 0.065)
    pad(1.67, 0.27, 2.04, 0, 0.427, 0.02, 0.09, cream)
    // A single linen surface rolls over both rails and the footboard.
    const quilt = new T.PlaneGeometry(2.35, 2.12, 120, 110)
    const points = quilt.attributes.position
    for (let i = 0; i < points.count; i++) {
      const u = points.getX(i),
        v = -points.getY(i) + 0.44
      const side = Math.max(0, Math.abs(u) - 0.72)
      const foot = Math.max(0, v - 0.93)
      const fold = Math.hypot(side, foot)
      const round = (d) => 0.155 * Math.tanh(d / 0.155)
      const crease =
        0.008 * Math.sin(23 * u + 2 * Math.cos(4 * v)) +
        0.005 * Math.sin(44 * v + Math.sin(9 * u))
      const ripple = 0.006 * Math.sin(27 * (u + v) + Math.sin(7 * v))
      const x = u + Math.sign(u) * (round(side) - side + ripple * side * 2)
      const z = v + round(foot) - foot + ripple * foot * 2
      const y =
        0.659 -
        (fold - round(fold)) * 0.95 -
        0.025 * u * u +
        crease +
        0.02 * Math.cos(v * 3) +
        0.022 * Math.exp(-((v + 0.54) ** 2) * 550)
      points.setXYZ(i, x, y, z)
    }
    quilt.computeVertexNormals()
    cream.side = T.DoubleSide
    mesh(quilt, 0, 0, 0, cream)
    for (const x of [-0.42, 0.42]) {
      const pillow = new T.PlaneGeometry(0.8, 0.51, 48, 30)
      const pos = pillow.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i),
          v = -pos.getY(i)
        const loft = Math.sqrt(
          Math.max(0, (1 - (u / 0.4) ** 2) * (1 - (v / 0.255) ** 2)),
        )
        pos.setXYZ(i, u, 0.15 * loft + 0.003 * Math.sin(u * 83) - v * 0.37, v)
      }
      pillow.computeVertexNormals()
      mesh(pillow, x, 0.65, -0.725, cream)
      pad(0.76, 0.12, 0.43, x, 0.615, -0.735, 0.06, cream).rotation.x = 0.22
    }
  } else if (shape === 'lido' || shape === 'credenza' || shape === 'grove') {
    const chest = shape === 'lido',
      tall = shape === 'grove'
    const width = chest ? 1.32 : tall ? 1.19 : 2.13,
      height = chest ? 1.14 : tall ? 1.87 : 0.82
    const foot = chest ? 0.12 : 0.22
    legs(width / 2 - 0.055, 0.21, foot, tall ? timber : chest ? mat : iron)
    pad(width, height, 0.54, 0, foot + height / 2, 0, 0.02)
    const count = chest ? 3 : tall ? 2 : 4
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
      else if (tall) rod(x > 0 ? 0.049 : -0.049, y, 0.331, 0.011, 0.52, brass)
      else
        for (let j = 0; j < 12; j++)
          pad(
            0.021,
            height - 0.04,
            0.019,
            x + ((j - 5.5) * w) / 12,
            y,
            0.305,
            0.008,
          )
    }
  } else if (shape === 'orbit') {
    column(0.235, 0.065, 0.033, brass)
    tube(
      [
        [-0.13, 0.06, 0],
        [-0.13, 1.5, 0],
        [-0.06, 1.83, 0],
        [0.22, 2, 0],
        [0.43, 1.93, 0],
        [0.48, 1.78, 0],
      ],
      0.016,
      brass,
    )
    ball(0.48, 1.57, 0, 0.19, 0.19, 0.19, cream)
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
    column(0.59, 0.56, 0.28, mat)
    for (let i = 0; i < 40; i++) {
      const a = (i * Math.PI) / 20
      pad(
        0.097,
        0.57,
        0.09,
        0.574 * Math.sin(a),
        0.29,
        0.574 * Math.cos(a),
        0.042,
      ).rotation.y = a
    }
    ball(0, 0.56, 0, 0.61, 0.08, 0.61)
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
