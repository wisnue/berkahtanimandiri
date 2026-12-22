import { Request, Response } from 'express';
import { persistUploadedFile } from '../middlewares/upload.middleware';

export const uploadController = {
  // Single file upload
  async uploadSingle(req: Request, res: Response) {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'Tidak ada file yang diupload',
        });
      }

      const uploadType = req.body.uploadType || 'dokumen';
      const stored = await persistUploadedFile(req.file, uploadType);

      res.json({
        success: true,
        message: 'File berhasil diupload',
        data: {
          fileName: req.file.originalname,
          filePath: stored.filePath,
          fileUrl: stored.fileUrl,
          fileSize: req.file.size.toString(),
          fileType: req.file.mimetype,
          provider: stored.provider,
        },
      });
    } catch (error) {
      console.error('Upload error:', error);
      res.status(500).json({
        success: false,
        message: 'Gagal mengupload file',
      });
    }
  },

  // Multiple files upload
  async uploadMultiple(req: Request, res: Response) {
    try {
      if (!req.files || !Array.isArray(req.files) || req.files.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Tidak ada file yang diupload',
        });
      }

      const uploadType = req.body.uploadType || 'dokumen';
      const uploadedFiles = await Promise.all(
        req.files.map(async (file) => {
          const stored = await persistUploadedFile(file, uploadType);
          return {
            fileName: file.originalname,
            filePath: stored.filePath,
            fileUrl: stored.fileUrl,
            fileSize: file.size.toString(),
            fileType: file.mimetype,
            provider: stored.provider,
          };
        })
      );

      res.json({
        success: true,
        message: `${uploadedFiles.length} file berhasil diupload`,
        data: uploadedFiles,
      });
    } catch (error) {
      console.error('Upload multiple error:', error);
      res.status(500).json({
        success: false,
        message: 'Gagal mengupload file',
      });
    }
  },

  // Upload with fields (for forms with multiple file inputs)
  async uploadFields(req: Request, res: Response) {
    try {
      if (!req.files || typeof req.files !== 'object') {
        return res.status(400).json({
          success: false,
          message: 'Tidak ada file yang diupload',
        });
      }

      const uploadType = req.body.uploadType || 'dokumen';
      const uploadedFiles: Record<string, any> = {};

      for (const fieldName of Object.keys(req.files)) {
        const files = (req.files as any)[fieldName];
        if (Array.isArray(files)) {
          uploadedFiles[fieldName] = await Promise.all(
            files.map(async (file: Express.Multer.File) => {
              const stored = await persistUploadedFile(file, uploadType);
              return {
                fileName: file.originalname,
                filePath: stored.filePath,
                fileUrl: stored.fileUrl,
                fileSize: file.size.toString(),
                fileType: file.mimetype,
                provider: stored.provider,
              };
            })
          );
        }
      }

      res.json({
        success: true,
        message: 'File berhasil diupload',
        data: uploadedFiles,
      });
    } catch (error) {
      console.error('Upload fields error:', error);
      res.status(500).json({
        success: false,
        message: 'Gagal mengupload file',
      });
    }
  },
};
