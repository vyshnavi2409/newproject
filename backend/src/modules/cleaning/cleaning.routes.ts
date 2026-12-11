import { Router, Response } from 'express';
import multer from 'multer';
import { AuthenticatedRequest, requireAuth, requirePermission } from '../../core/auth';
import {
  analyzeAndCleanDataset,
  buildCleanedWorkbookBuffer,
  getCleaningJob,
} from './cleaning.service';

export const cleaningRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

// Upload Excel (.xlsx/.xls), CSV (.csv), or pass a Google Sheets URL to segregate & clean automatically
cleaningRouter.post(
  '/analyze',
  requireAuth,
  requirePermission('imports:manage'),
  upload.single('file'),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const googleSheetUrl = typeof req.body?.googleSheetUrl === 'string' ? req.body.googleSheetUrl.trim() : undefined;
      const result = await analyzeAndCleanDataset({
        buffer: req.file?.buffer,
        fileName: req.file?.originalname,
        googleSheetUrl: googleSheetUrl || undefined,
      });

      res.json({
        jobId: result.jobId,
        fileName: result.fileName,
        createdAt: result.createdAt,
        summary: result.summary,
        entityClusters: result.entityClusters,
        corrections: result.corrections,
        sheets: result.sheets.map((s) => ({
          originalSheetName: s.originalSheetName,
          category: s.category,
          rawRowCount: s.rawRowCount,
          cleanRowCount: s.cleanRowCount,
          duplicatesRemoved: s.duplicatesRemoved,
          columns: s.columns,
          previewRows: s.previewRows,
        })),
      });
    } catch (err: any) {
      res.status(400).json({ error: err?.message ?? 'Failed to analyze and clean dataset' });
    }
  }
);

// Download the segregated, cleaned multi-tab Excel workbook (.xlsx)
cleaningRouter.get(
  '/:jobId/download',
  requireAuth,
  requirePermission('imports:manage'),
  async (req: AuthenticatedRequest, res: Response) => {
    const jobId = String(req.params.jobId);
    const job = getCleaningJob(jobId);
    if (!job) {
      res.status(404).json({ error: 'Cleaning session expired. Please re-run analysis on your file.' });
      return;
    }

    const buffer = await buildCleanedWorkbookBuffer(job);
    const safeBase = job.fileName.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${safeBase}_cleaned_segregated.xlsx"`);
    res.send(buffer);
  }
);
