// 连通性探测：Overpass / Wikimedia Commons / AWS 地形瓦片
const H = { 'User-Agent': 'victoria-harbour-3d/1.0 (hobby 3D scene of Hong Kong)' };
const strip = (t) => t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 400);
const probe = async (name, url, parse) => {
  try { const r = await fetch(url, { headers: H }); const t = await r.text(); console.log(name, r.status, await parse(r, t)); }
  catch (e) { console.log(name, 'ERR', e.message); }
};
const lon = 114.17, lat = 22.295, z = 12;
const x = Math.floor(((lon + 180) / 360) * 2 ** z);
const y = Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z);
await probe('OVERPASS', 'https://overpass-api.de/api/status', async (r, t) => strip(t));
await probe('COMMONS', 'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=' + encodeURIComponent('Victoria Harbour skyline night') + '&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=url&iiurlwidth=1200&format=json', async (r, t) => {
  const j = JSON.parse(t); return Object.values(j.query?.pages || {}).map((p) => p.title + ' | ' + (p.imageinfo?.[0]?.thumburl || '')).join('\n');
});
await probe('TERRAIN', `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`, async (r, t) => `z${z}/${x}/${y} bytes=${t.length}`);
await probe('WIKIPEIA', 'https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=' + encodeURIComponent('List of tallest buildings in Hong Kong') + '&format=json', async (r, t) => JSON.parse(t).query?.search?.[0]?.title || t.slice(0, 200));
