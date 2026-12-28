import { readFile } from 'node:fs/promises'
const files = {
  'GLTFExporter.js': 'three/examples/jsm/exporters/GLTFExporter.js',
  'RoundedBoxGeometry.js':
    'three/examples/jsm/geometries/RoundedBoxGeometry.js',
  'three.module.js': 'three/build/three.module.js',
  'three.core.js': 'three/build/three.core.js',
  'lucide.js': 'lucide/dist/umd/lucide.min.js',
}
export async function GET(_, { params }) {
  const { file } = await params
  if (!Object.hasOwn(files, file)) return new Response(null, { status: 404 })
  const source = await readFile('node_modules/' + files[file], 'utf8')
  return new Response(
    source.replace("from 'three'", "from './three.module.js'"),
    { headers: { 'content-type': 'text/javascript' } },
  )
}
