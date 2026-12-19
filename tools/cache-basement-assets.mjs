import { mkdir, writeFile } from 'node:fs/promises';

const outputRoot = new URL('../public/assets/polyhaven/models/', import.meta.url);
const assetIds = ['power_box_01', 'industrial_caged_sconce', 'barrel_03'];
const resolutions = ['1k', '2k', '4k'];

async function fetchResponse(url) {
  const response = await fetch(url, { headers: { 'User-Agent': 'Plant-Revenge-Basement-Asset-Cache/1.0' } });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}: ${url}`);
  return response;
}

async function save(url, bytes) {
  await mkdir(new URL('./', url), { recursive: true });
  await writeFile(url, bytes);
}

async function cacheModel(id) {
  const manifestResponse = await fetchResponse(`https://api.polyhaven.com/files/${encodeURIComponent(id)}`);
  const manifest = await manifestResponse.json();
  const pack = resolutions.map((resolution) => manifest.gltf?.[resolution]?.gltf).find(Boolean);
  if (!pack?.url) throw new Error(`No downloadable glTF package found for ${id}`);

  const destination = new URL(`${id}/`, outputRoot);
  const modelResponse = await fetchResponse(pack.url);
  const modelBytes = new Uint8Array(await modelResponse.arrayBuffer());
  await save(new URL(`${id}_1k.gltf`, destination), modelBytes);

  for (const [relativePath, dependency] of Object.entries(pack.include || {})) {
    if (!dependency?.url) continue;
    const safePath = relativePath.replaceAll('\\', '/').replace(/^\/+/, '');
    const dependencyResponse = await fetchResponse(dependency.url);
    await save(new URL(safePath, destination), new Uint8Array(await dependencyResponse.arrayBuffer()));
  }

  const gltf = JSON.parse(new TextDecoder().decode(modelBytes));
  const requiredFiles = [...(gltf.buffers || []), ...(gltf.images || [])]
    .map((file) => file.uri)
    .filter((uri) => uri && !uri.startsWith('data:'));
  const included = new Set(Object.keys(pack.include || {}).map((path) => path.replaceAll('\\', '/')));
  const missing = requiredFiles.filter((uri) => !included.has(uri));
  if (missing.length) throw new Error(`${id} package is missing glTF dependencies: ${missing.join(', ')}`);
  console.log(`Cached ${id} (${requiredFiles.length} glTF dependencies).`);
}

for (const id of assetIds) await cacheModel(id);
