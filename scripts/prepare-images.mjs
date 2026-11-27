import { writeFile } from "node:fs/promises";
import sharp from "sharp";

const directory = "public/images";
const original = (file) => sharp("images/" + file);

async function removeCheckerboard(file, output) {
  const { data, info } = await original(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const visited = new Uint8Array(width * height);
  const queue = [];
  function visit(pixel) {
    if (visited[pixel]) return;
    visited[pixel] = 1;
    const offset = pixel * 4;
    const colors = data.subarray(offset, offset + 3);
    if (Math.min(...colors) < 184 || Math.max(...colors) - Math.min(...colors) > 20) return;
    data[offset + 3] = 0;
    queue.push(pixel);
  }
  for (let x = 0; x < width; x++) {
    visit(x);
    visit((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    visit(y * width);
    visit(y * width + width - 1);
  }
  for (let index = 0; index < queue.length; index++) {
    const pixel = queue[index];
    const x = pixel % width;
    if (x) visit(pixel - 1);
    if (x < width - 1) visit(pixel + 1);
    if (pixel >= width) visit(pixel - width);
    if (pixel < width * (height - 1)) visit(pixel + width);
  }
  cleanFringe(data, info, true);
  return sharp(data, { raw: info }).trim({ background: "#00000000", threshold: 5 })
    .resize({ width: 720, withoutEnlargement: true }).webp({ quality: 86, alphaQuality: 92 }).toFile(directory + "/" + output);
}

// Estimate the foreground color of contaminated edge pixels from the nearest solid interior.
function cleanFringe(pixels, { width, height }, trimOpaqueEdge = false) {
  const source = Buffer.from(pixels);
  const neighbors = [-4, 4, -width * 4, width * 4];
  const luma = (i) => source[i] * .21 + source[i + 1] * .72 + source[i + 2] * .07;
  for (let y = 3; y < height - 3; y++) {
    for (let x = 3; x < width - 3; x++) {
      const i = (y * width + x) * 4;
      const alpha = source[i + 3];
      if (alpha === 0 || (!trimOpaqueEdge && alpha >= 230)) continue;
      const exposed = neighbors.filter((delta) => source[i + delta + 3] < 32).length;
      if (!exposed) continue;

      let interior = -1;
      for (const delta of neighbors) {
        const candidate = i + 2 * delta;
        if (source[candidate + 3] >= 230 && neighbors.every((edge) => source[candidate + edge + 3] >= 200)) {
          interior = candidate;
          break;
        }
      }
      if (interior !== -1) {
        const rgb = source.subarray(i, i + 3);
        const paleSpill = luma(i) - luma(interior) > 24 && Math.max(...rgb) - Math.min(...rgb) < 36;
        if (paleSpill) {
          pixels.set(source.subarray(interior, interior + 3), i);
          pixels[i + 3] = Math.round(alpha * (trimOpaqueEdge ? .55 : .8));
          continue;
        }
      }
      if (trimOpaqueEdge) pixels[i + 3] = Math.min(alpha, exposed >= 2 ? 175 : 220);
    }
  }
}

const tina = await original("tina-goldstein.jpg").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
cleanFringe(tina.data, tina.info, true);
await sharp(tina.data, { raw: tina.info })
  .flop()
  .extract({ left: 0, top: 0, width: 600, height: 880 })
  .resize(480)
  .webp({ quality: 84, alphaQuality: 95 })
  .toFile(directory + "/tina.webp");

const newt = await original("newt-main-page.png").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
for (let i = 3; i < newt.data.length; i += 4) {
  newt.data[i] = Math.max(0, (newt.data[i] - 24) * 255 / 231);
}
cleanFringe(newt.data, newt.info);
await sharp(newt.data, { raw: newt.info }).webp({ quality: 84 }).toFile(directory + "/newt.webp");

const scene = await original("newt-scene.png").extract({ left: 1424, top: 0, width: 1340, height: 1555 })
  .raw().toBuffer({ resolveWithObject: true });
const sceneWidth = scene.info.width;
const distance = new Uint8Array(sceneWidth * scene.info.height);
for (let i = 0; i < distance.length; i++) distance[i] = scene.data[i * 4 + 3] < 32 ? 0 : 16;
for (let i = 0; i < distance.length; i++) {
  if (i >= sceneWidth) distance[i] = Math.min(distance[i], distance[i - sceneWidth] + 1);
  if (i % sceneWidth) distance[i] = Math.min(distance[i], distance[i - 1] + 1);
}
for (let i = distance.length - 1; i >= 0; i--) {
  if (i + sceneWidth < distance.length) distance[i] = Math.min(distance[i], distance[i + sceneWidth] + 1);
  if (i % sceneWidth < sceneWidth - 1) distance[i] = Math.min(distance[i], distance[i + 1] + 1);
  const offset = i * 4;
  const [red, green, blue] = scene.data.subarray(offset, offset + 3);
  if (distance[i] < 12 && red > 177 && green > 149 && (blue > 145 || green > blue + 24)) {
    scene.data[offset + 3] *= Math.min(1, distance[i] / 11);
  }
}
cleanFringe(scene.data, scene.info);
await sharp(scene.data, { raw: scene.info }).resize(1250)
  .webp({ quality: 81, alphaQuality: 88 }).toFile(directory + "/newt-scene.webp");

await Promise.all([
  removeCheckerboard("niffler-fantastic-beasts.png", "niffler.webp"),
  removeCheckerboard("gellert-wand.png", "elder-wand.webp"),
  original("gellert.webp").resize({ height: 800 }).webp({ quality: 84 }).toFile(directory + "/world-grindelwald.webp"),
  original("logo.png").resize(1900).webp({ quality: 88, alphaQuality: 95 }).toFile(directory + "/film.webp"),
  original("dumbeldor.png").extract({ left: 0, top: 0, width: 421, height: 690 }).webp({ quality: 82 }).toFile(directory + "/dumbledore.webp"),
  original("gellert.webp").extract({ left: 0, top: 0, width: 625, height: 660 }).webp({ quality: 82 }).toFile(directory + "/grindelwald.webp"),
]);
const textureWidth = 1000;
const textureHeight = 500;
let seed = 7715;
const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);

function noise(cell) {
  const columns = Math.ceil(textureWidth / cell) + 1;
  const rows = Math.ceil(textureHeight / cell) + 1;
  const values = Array.from({ length: columns * rows }, random);
  return (x, y) => {
    const column = Math.floor(x / cell);
    const row = Math.floor(y / cell);
    const smooth = (fraction) => fraction * fraction * (3 - 2 * fraction);
    const u = smooth(x / cell - column);
    const v = smooth(y / cell - row);
    const i = row * columns + column;
    const mix = (a, b, amount) => a + (b - a) * amount;
    return mix(mix(values[i], values[i + 1], u), mix(values[i + columns], values[i + columns + 1], u), v);
  };
}

const broad = noise(132);
const medium = noise(49);
const fine = noise(17);
const detail = noise(6);
const clouds = Buffer.alloc(textureWidth * textureHeight * 4);
const sparks = Buffer.alloc(clouds.length);
for (let y = 0; y < textureHeight; y++) {
  for (let x = 0; x < textureWidth; x++) {
    const i = (y * textureWidth + x) * 4;
    const density = broad(x, y) * .48 + medium(x, y) * .28 + fine(x, y) * .16 + detail(x, y) * .08;
    clouds[i] = 166;
    clouds[i + 1] = 155;
    clouds[i + 2] = 127;
    clouds[i + 3] = Math.min(150, Math.max(0, density - .34) ** 1.55 * (y / textureHeight) ** 1.25 * 740);
    if (random() < .0011 && y > 70) {
      sparks[i] = 219;
      sparks[i + 1] = 202;
      sparks[i + 2] = 150;
      sparks[i + 3] = 32 + random() * 145;
    }
  }
}


// Subdivide each segment with perpendicular offsets for continuous, irregular branches.
function fracture(start, end, depth, roughness) {
  if (depth === 0) return [start, end];
  const [x, y] = start;
  const dx = end[0] - x;
  const dy = end[1] - y;
  const offset = (random() - .5) * roughness;
  const middle = [x + dx * .5 - dy * offset, y + dy * .5 + dx * offset];
  return [...fracture(start, middle, depth - 1, roughness).slice(0, -1), ...fracture(middle, end, depth - 1, roughness)];
}

const veins = [];
function bolt(start, end, depth, width, opacity, branches = 0) {
  const points = fracture(start, end, depth, .46);
  const line = points.map((point) => point.map((coordinate) => coordinate.toFixed(1)).join(",")).join(" ");
  veins.push(`<polyline points="${line}" stroke-width="${width}" opacity="${opacity}"/>`);
  const angle = Math.atan2(end[1] - start[1], end[0] - start[0]);
  for (let i = 1; i <= branches; i++) {
    const origin = points[Math.floor((points.length - 1) * (i / (branches + 1)))];
    const direction = angle + (i % 2 ? 1 : -1) * (.35 + random() * 1.05);
    const reach = Math.hypot(end[0] - start[0], end[1] - start[1]) * (.15 + random() * .24);
    const tip = [origin[0] + Math.cos(direction) * reach, origin[1] + Math.sin(direction) * reach];
    bolt(origin, tip, depth - 2, width * .62, opacity * .57, depth > 5 ? 2 : 0);
  }
}

bolt([104, 498], [36, 245], 7, 1.05, .61, 5);
bolt([206, 510], [290, 238], 7, 1.13, .68, 6);
bolt([352, 492], [323, 332], 6, .65, .47, 3);
bolt([485, 504], [534, 259], 7, .83, .57, 5);
bolt([655, 506], [709, 308], 6, .84, .51, 4);
bolt([830, 492], [908, 214], 7, 1.08, .65, 6);
bolt([971, 497], [950, 345], 6, .69, .44, 3);

const lightning = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${textureWidth}" height="${textureHeight}"><g fill="none" stroke="#c7b994" stroke-linejoin="round" stroke-linecap="round">${veins.join("")}</g></svg>`);
const glow = await sharp(lightning).blur(1.9).png().toBuffer();
const litVeins = await sharp(glow).composite([{ input: lightning }]).png().toBuffer();
const light = await sharp(litVeins).resize(textureWidth, 330, { fit: "fill" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
for (let i = 0; i < light.data.length; i += 4) {
  light.data.set([190, 174, 135], i);
  light.data[i + 3] &= 252;
}
const raw = { width: textureWidth, height: textureHeight, channels: 4 };
await Promise.all([
  sharp(clouds, { raw }).webp({ quality: 85 }).toFile(directory + "/mist.webp"),
  sharp(sparks, { raw }).webp({ lossless: true }).toFile(directory + "/embers.webp"),
  sharp(light.data, { raw: light.info }).webp({ lossless: true }).toFile(directory + "/lightning.webp"),
]);



const faviconSize = 32;
const icon = Buffer.alloc(faviconSize * faviconSize * 4);
for (let y = 0; y < faviconSize; y++) {
  for (let x = 0; x < faviconSize; x++) {
    const distance = Math.abs(x - 15.5) + Math.abs(y - 15.5);
    const champagne = distance >= 10 && distance <= 13;
    const offset = (y * faviconSize + x) * 4;
    icon.set(champagne ? [221, 210, 176, 255] : [16, 14, 26, 255], offset);
  }
}
const png = await sharp(icon, { raw: { width: faviconSize, height: faviconSize, channels: 4 } }).png().toBuffer();
const icoHeader = Buffer.from([0, 0, 1, 0, 1, 0, faviconSize, faviconSize, 0, 0, 1, 0, 32, 0, 0, 0, 0, 0, 22, 0, 0, 0]);
icoHeader.writeUInt32LE(png.length, 14);
await writeFile("app/favicon.ico", Buffer.concat([icoHeader, png]));


