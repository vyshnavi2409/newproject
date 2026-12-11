import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { swaggerDocument } from './config/swagger';
import { prisma } from './core/prisma';
import { authRouter } from './modules/auth/auth.routes';
import { taxonomyRouter } from './modules/taxonomy/taxonomy.routes';
import { collegesRouter } from './modules/colleges/colleges.routes';
import { studentsRouter } from './modules/students/students.routes';
import { companiesRouter } from './modules/companies/companies.routes';
import { hrRouter } from './modules/hr/hr.routes';
import { candidatesRouter } from './modules/candidates/candidates.routes';
import { importsRouter } from './modules/imports/imports.routes';
import { verificationRouter } from './modules/verification/verification.routes';
import { searchRouter } from './modules/search/search.routes';
import { customersRouter } from './modules/customers/customers.routes';
import { ordersRouter } from './modules/orders/orders.routes';
import { exportsRouter } from './modules/exports/exports.routes';
import { analyticsRouter } from './modules/analytics/analytics.routes';
import { cleaningRouter } from './modules/cleaning/cleaning.routes';

function createLoginRateLimiter() {
  const hits = new Map<string, { count: number; resetAt: number }>();
  const windowMs = 15 * 60 * 1000;
  const maxAttempts = 25;

  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (env.NODE_ENV === 'test') {
      next();
      return;
    }
    const key = req.ip || 'unknown';
    const now = Date.now();
    const record = hits.get(key);
    if (!record || record.resetAt < now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    record.count += 1;
    if (record.count > maxAttempts) {
      res.status(429).json({ error: 'Too many login attempts. Please try again in 15 minutes.' });
      return;
    }
    next();
  };
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Swagger API Docs
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

  const api = express.Router();
  api.get('/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: 'ok', db: 'connected', service: 'dataintel-api', timestamp: new Date().toISOString() });
    } catch {
      res.status(503).json({ status: 'degraded', db: 'unreachable', service: 'dataintel-api' });
    }
  });

  const authRateLimiter = createLoginRateLimiter();
  api.use('/auth/login', authRateLimiter);
  api.use('/auth/signup', authRateLimiter);
  api.use('/auth/google', authRateLimiter);
  api.use('/auth', authRouter);
  api.use('/taxonomy', taxonomyRouter);
  api.use('/colleges', collegesRouter);
  api.use('/students', studentsRouter);
  api.use('/companies', companiesRouter);
  api.use('/hr', hrRouter);
  api.use('/talent', candidatesRouter);
  api.use('/imports', importsRouter);
  api.use('/verification', verificationRouter);
  api.use('/search', searchRouter);
  api.use('/customers', customersRouter);
  api.use('/orders', ordersRouter);
  api.use('/exports', exportsRouter);
  api.use('/analytics', analyticsRouter);
  api.use('/cleaning', cleaningRouter);

  app.use('/api/v1', api);

  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[API Error]', err);
    const status = err.status ?? 500;
    const message =
      env.NODE_ENV === 'production' && status >= 500
        ? 'Internal server error'
        : err.message ?? 'Internal server error';
    res.status(status).json({ error: message });
  });

  return app;
}
