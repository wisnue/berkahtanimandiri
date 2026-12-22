import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { config } from '../config/env';
import { storageService } from '../services/storage.service';

// Use memory storage so uploads work on read-only serverless filesystems (Vercel)
// and can be persisted directly to Supabase Storage (with local disk fallback in dev).
const storage = multer.memoryStorage();

// File filter
const fileFilter = (_req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  // Allowed file types
  const allowedMimes = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/gif',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ];

  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Tipe file tidak didukung. Hanya gambar, PDF, Word, dan Excel yang diperbolehkan.'));
  }
};

// Upload middleware configurations
export const uploadConfig = {
  storage,
  fileFilter,
  limits: {
    fileSize: config.upload.maxFileSize || 5 * 1024 * 1024, // Default from env config
  },
};

// Single file upload
export const uploadSingle = multer(uploadConfig).single('file');

// Multiple files upload (max 5)
export const uploadMultiple = multer(uploadConfig).array('files', 5);

// Fields upload (for multiple different fields)
export const uploadFields = multer(uploadConfig).fields([
  { name: 'fotoKTP', maxCount: 1 },
  { name: 'fotoAnggota', maxCount: 1 },
  { name: 'petaLahan', maxCount: 1 },
  { name: 'skKhdpk', maxCount: 1 },
  { name: 'buktiBayar', maxCount: 1 },
  { name: 'buktiTransaksi', maxCount: 1 },
  { name: 'fotoAset', maxCount: 1 },
  { name: 'buktiPerolehan', maxCount: 1 },
  { name: 'dokumentasiFoto', maxCount: 5 },
  { name: 'laporanKegiatan', maxCount: 1 },
]);

/**
 * Persist an in-memory Multer file via storageService (Supabase Storage or local disk fallback).
 */
export async function persistUploadedFile(file: Express.Multer.File, uploadType: string = 'dokumen') {
  return storageService.uploadFile(file.buffer, uploadType, file.originalname, file.mimetype);
}

// Helper function to delete file (supports Supabase Storage or legacy local paths)
export const deleteFile = (filePath: string): void => {
  void storageService.deleteFile(filePath);
  const fullPath = path.join(process.cwd(), filePath);
  if (fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // Ignore on read-only serverless filesystems
    }
  }
};

// Helper function to get file URL
export const getFileUrl = (filePath: string): string => {
  if (filePath.startsWith('http://') || filePath.startsWith('https://')) {
    return filePath;
  }
  return `/uploads/${filePath.replace(/\\/g, '/')}`;
};
