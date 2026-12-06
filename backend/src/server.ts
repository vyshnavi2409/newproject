import { createApp } from './app';
import { env } from './config/env';
import { jobQueue } from './core/queue';
import { prisma } from './core/prisma';
import { commitImportBatch, validateAndScanBatch } from './modules/imports/imports.service';

async function bootstrap() {
  jobQueue.registerHandler('validate_import_batch', async (payload) => {
    if (typeof payload.batchId === 'string') {
      await validateAndScanBatch(payload.batchId);
    }
  });
  jobQueue.registerHandler('commit_import_batch', async (payload) => {
    if (typeof payload.batchId === 'string' && typeof payload.approvedById === 'string') {
      await commitImportBatch({
        batchId: payload.batchId,
        approvedById: payload.approvedById,
        defaultSharingEligibility: (payload.defaultSharingEligibility as any) ?? 'approved_all',
      });
    }
  });
  await jobQueue.init();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`DataIntel Backend running on http://localhost:${env.PORT}`);
    console.log(`Swagger Docs available at http://localhost:${env.PORT}/api/docs`);
  });

  const shutdown = async () => {
    server.close();
    await jobQueue.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

bootstrap().catch((err) => {
  console.error('Failed to start backend:', err);
  process.exit(1);
});
