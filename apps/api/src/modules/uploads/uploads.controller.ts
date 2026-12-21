import type { Request, Response, NextFunction, RequestHandler } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import { getEnv } from '../../env.js';

// ── Storage selection ─────────────────────────────────────────────────────────
// Cloudinary is used when all three env vars are present (production).
// Local disk is used otherwise (local development without a Cloudinary account).

function isCloudinaryConfigured(): boolean {
  const env = getEnv();
  return !!(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);
}

// ── Local disk storage (dev only) ─────────────────────────────────────────────
const UPLOADS_DIR = path.join(process.cwd(), 'uploads');
fs.mkdir(UPLOADS_DIR, { recursive: true }).catch(console.error);

const diskStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => cb(null, `${randomUUID()}${path.extname(file.originalname)}`),
});

// ── Cloudinary upload (production) ───────────────────────────────────────────
function configureCloudinary() {
  const env = getEnv();
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
  });
}

function uploadToCloudinary(buffer: Buffer, mimetype: string): Promise<string> {
  configureCloudinary();
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'dealdrop/deals',
        resource_type: 'image',
        format: mimetype === 'image/gif' ? 'gif' : 'webp',
        transformation: [{ quality: 'auto', fetch_format: 'auto' }],
      },
      (error, result) => {
        if (error || !result) {
          reject(error ?? new Error('Cloudinary upload returned no result'));
        } else {
          resolve(result.secure_url);
        }
      },
    );
    stream.end(buffer);
  });
}

// ── Shared multer config ───────────────────────────────────────────────────────
const FILE_FILTER: multer.Options['fileFilter'] = (_req, file, cb) => {
  const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
  if (allowed.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed.'));
  }
};

const LIMITS: multer.Options['limits'] = { fileSize: 5 * 1024 * 1024 }; // 5 MB

// Memory storage is used for Cloudinary (buffer piped directly to upload_stream).
// Disk storage is used for local dev (file written to uploads/ folder).
// We defer the decision to request time so tests can override env vars.
const memoryUpload = multer({ storage: multer.memoryStorage(), fileFilter: FILE_FILTER, limits: LIMITS });
const diskUpload   = multer({ storage: diskStorage,            fileFilter: FILE_FILTER, limits: LIMITS });

// ── Handler ───────────────────────────────────────────────────────────────────

/**
 * POST /uploads/image
 * Accepts a multipart `image` field.
 * Returns { imageUrl } — a Cloudinary HTTPS URL in production, a local path in dev.
 */
export const upload: RequestHandler[] = [
  // Pick the right multer middleware at request time.
  (req: Request, res: Response, next: NextFunction) => {
    const handler = isCloudinaryConfigured()
      ? memoryUpload.single('image')
      : diskUpload.single('image');
    return handler(req, res, next);
  },

  async (req: Request, res: Response) => {
    if (!req.file) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'No file uploaded' } });
      return;
    }

    let imageUrl: string;

    if (isCloudinaryConfigured()) {
      // req.file.buffer is populated by memoryStorage
      imageUrl = await uploadToCloudinary(req.file.buffer, req.file.mimetype);
    } else {
      // req.file.filename is populated by diskStorage
      imageUrl = `/uploads/${req.file.filename}`;
      console.warn(
        '[uploads] Cloudinary not configured — saved to local disk. ' +
        'Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET for production.'
      );
    }

    res.json({
      imageUrl,
      size: req.file.size,
      mimetype: req.file.mimetype,
    });
  },
];
