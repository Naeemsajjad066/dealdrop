import type { Request, Response } from 'express';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { getEnv } from '../../env.js';

// Configure Cloudinary on first use
function getCloudinary() {
  const env = getEnv();
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
  });
  return cloudinary;
}

// Use memory storage — buffers the file, no temp files on disk
const multerUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed.'));
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
});

/**
 * Upload buffer to Cloudinary via upload_stream.
 * Returns the secure HTTPS URL.
 */
function uploadToCloudinary(buffer: Buffer, mimetype: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const cloud = getCloudinary();
    const stream = cloud.uploader.upload_stream(
      {
        folder: 'dealdrop/deals',
        resource_type: 'image',
        format: mimetype === 'image/gif' ? 'gif' : 'webp', // convert everything but GIFs to WebP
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

/**
 * POST /uploads/image
 * Upload a single image; returns its Cloudinary secure URL.
 */
export const upload = [
  multerUpload.single('image'),
  async (req: Request, res: Response) => {
    if (!req.file) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'No file uploaded' } });
      return;
    }

    const imageUrl = await uploadToCloudinary(req.file.buffer, req.file.mimetype);

    res.json({
      imageUrl,
      size: req.file.size,
      mimetype: req.file.mimetype,
    });
  },
];
