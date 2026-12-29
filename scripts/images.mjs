import { mkdir, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

// Vite fingerprints the generated files. The public originals remain available at full resolution.
export async function prepareImages() {
  const root = 'public/temple';
  const output = 'src/generated/temple';
  await mkdir(output, { recursive: true });
  const version = (await stat('scripts/images.mjs')).mtimeMs;

  async function encode(name, width) {
    const input = join(root, name);
    const target = join(output, name.split('/').pop().replace(/\.\w+$/, '') + '-' + width + '.webp');
    const cached = await stat(target).catch(() => null);
    if (cached?.size && cached.mtimeMs >= Math.max(version, (await stat(input)).mtimeMs)) return;
    const image = sharp(input);
    if (width) {
      const quality = name === 'tower/niches.png' ? 82 :
        ({216:76, 384:88, 432:76, 720:75, 960:81, 1152:80, 1440:83})[width] ?? 89;
      await image.resize({ width, withoutEnlargement: true }).webp({ quality, smartSubsample: true }).toFile(target);
    } else {
      await image.webp({ lossless: true, effort: 3 }).toFile(target);
    }
  }

  const atlas='src/temple/attendants.webp';
  const preview=join(output,'attendants-512.webp');
  const previous=await stat(preview).catch(()=>null);
  if (!previous || previous.mtimeMs<Math.max(version,(await stat(atlas)).mtimeMs)) {
    await sharp(atlas).resize(512).webp({quality:86}).toFile(preview);
  }

  const jobs = [576,864,1440].map(width => ['tower/niches.png',width]);
  for (const name of await readdir(root)) {
    if (name.startsWith('visitor-')) jobs.push([name, 240]);
    else if (name==='burner.png'||name==='censer.png') jobs.push([name, 384], [name, 0]);
    else if (/^(gate|pool|mahavira|maitreya|guanyin|wenshu|yaoshi|dizang|.+-yard)\.jpg$/.test(name)) jobs.push([name, 216], [name, 432]);
    else if (name === 'offerings.png') jobs.push([name, 540]);
    else if (name.endsWith('.png') && name !== 'wash-hands-basin.png') jobs.push([name, 0]);
    if (name.startsWith('pov-incense-')) jobs.push([name, 640]);
    if (name.endsWith('.jpg')) {
      const { width } = await sharp(join(root, name)).metadata();
      if (name === 'panorama.jpg') jobs.push([name, 960]);
      else if (width === 1280 || width === 2560) jobs.push([name, 720], [name, 960]);
      else if (name === 'bigan.jpg' || name === 'weituo.jpg') jobs.push([name, 640]);
      if (width === 1280) jobs.push([name, 1280]);
      if (width === 2560) jobs.push([name, 1440], [name, 1920]);
    }
  }
  for (const name of await readdir(join(root, 'poses'))) {
    if (/-(stand|kneel|settle)\.webp$/.test(name)) jobs.push(['poses/' + name, 1152]);
    if (/-(bow|kneel|kowtow)\.jpg$/.test(name)) jobs.push(['poses/' + name, 480]);
  }
  for (let i = 0; i < jobs.length; i += 4) {
    await Promise.all(jobs.slice(i, i + 4).map(([name, width]) => encode(name, width)));
  }
}
