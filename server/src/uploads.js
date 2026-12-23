/* File uploads. Images are re-encoded to WebP (which also strips anything hidden in the
   file) and served publicly. CVs are checked by their first bytes, stored outside the
   public folder and only downloadable by signed-in staff. */
import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import multer from 'multer';
import sharp from 'sharp';
import { config } from './config.js';
import { bad } from './util.js';

export const IMAGE_DIR = join(config.uploadDir, 'images');
export const CV_DIR = join(config.uploadDir, 'cv');
await mkdir(IMAGE_DIR, { recursive: true });
await mkdir(CV_DIR, { recursive: true });

const memory = (maxMb) => multer({ storage: multer.memoryStorage(), limits: { fileSize: maxMb * 1024 * 1024, files: 1, fields: 30, fieldSize: 20000 } });
export const imageUpload = memory(8).single('file');
// Vercel forwards request bodies up to about 4.5 MB, so CVs stay under 4 MB
export const cvUpload = memory(4).single('cv');

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];

// jpeg = for share images: LinkedIn and some apps do not show WebP previews
export async function saveImage(file, { jpeg = false } = {}) {
  if (!file) throw bad('Choose an image to upload', { file: 'Required' });
  if (!IMAGE_TYPES.includes(file.mimetype)) throw bad('Use a JPG, PNG, WebP, GIF or AVIF image', { file: 'Unsupported type' });
  let img;
  try {
    img = sharp(file.buffer, { failOn: 'error' }).rotate().resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true });
  } catch { throw bad('That file is not a readable image', { file: 'Unreadable' }); }
  const out = jpeg ? img.flatten({ background: '#ffffff' }).jpeg({ quality: 86, mozjpeg: true }) : img.webp({ quality: 78 });
  const { data, info } = await out.toBuffer({ resolveWithObject: true }).catch(() => { throw bad('That file is not a readable image', { file: 'Unreadable' }); });
  const name = `${Date.now().toString(36)}-${randomBytes(6).toString('hex')}.${jpeg ? 'jpg' : 'webp'}`;
  await writeFile(join(IMAGE_DIR, name), data);
  return { file: name, mime: jpeg ? 'image/jpeg' : 'image/webp', size: data.length, width: info.width, height: info.height };
}

// first bytes of PDF, DOCX (zip) and DOC (OLE) files
const CV_SIGS = [
  ['pdf', [0x25, 0x50, 0x44, 0x46]],
  ['docx', [0x50, 0x4b, 0x03, 0x04]],
  ['doc', [0xd0, 0xcf, 0x11, 0xe0]],
];

export async function saveCv(file) {
  if (!file) return null;
  const sig = CV_SIGS.find(([, b]) => b.every((x, i) => file.buffer[i] === x));
  if (!sig) throw bad('Upload your CV as a PDF or Word file', { cv: 'PDF or Word only' });
  const name = `${Date.now().toString(36)}-${randomBytes(8).toString('hex')}.${sig[0]}`;
  await writeFile(join(CV_DIR, name), file.buffer);
  const original = String(file.originalname || `cv.${sig[0]}`).replace(/[^\w .()-]/g, '_').slice(0, 120);
  return { file: name, name: original };
}

export const removeFile = (dir, name) => unlink(join(dir, String(name).replace(/[^a-z0-9._-]/gi, ''))).catch(() => {});
