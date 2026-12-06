import { Router, Response } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../../core/prisma';
import { AuthenticatedRequest, requireAuth, requirePermission } from '../../core/auth';
import { executeStructuredSearch, FilterGroup, translateNaturalLanguageToAst } from './search.service';

export const searchRouter = Router();

const filterAstSchema: z.ZodType<FilterGroup, z.ZodTypeDef, unknown> = z.lazy(() =>
  z.object({
    logic: z.enum(['AND', 'OR']).default('AND'),
    conditions: z.array(
      z.union([
        z.object({
          field: z.string(),
          op: z.enum(['eq', 'neq', 'in', 'contains', 'gte', 'lte', 'is_null', 'is_not_null']).default('eq'),
          value: z.union([z.string(), z.number(), z.boolean(), z.array(z.union([z.string(), z.number()]))]).optional(),
        }),
        filterAstSchema,
      ])
    ),
  })
);

searchRouter.post('/query', requireAuth, requirePermission('master_db:read'), async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    entity: z.enum(['student', 'hr_contact', 'company', 'college', 'candidate']),
    filterAst: filterAstSchema,
    excludeDuplicates: z.boolean().default(true),
    page: z.number().int().min(1).default(1),
    limit: z.number().int().min(1).max(200).default(25),
    onlyApprovedForSharing: z.boolean().default(false),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const result = await executeStructuredSearch(parsed.data, req.user);
  res.json(result);
});

// Natural Language Search -> returns editable AST only (never invents data)
searchRouter.post('/nl-translate', requireAuth, requirePermission('master_db:read'), (req, res: Response) => {
  const schema = z.object({ query: z.string().min(2).max(500) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const translated = translateNaturalLanguageToAst(parsed.data.query);
  res.json({
    ...translated,
    notice: 'Filters translated from natural language. Review or edit conditions before executing database query.',
  });
});

// Saved Searches
searchRouter.get('/saved', requireAuth, requirePermission('master_db:read'), async (_req, res: Response) => {
  const saved = await prisma.savedSearch.findMany({ orderBy: { createdAt: 'desc' }, take: 50 });
  res.json({ saved });
});

searchRouter.post('/saved', requireAuth, requirePermission('master_db:read'), async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    name: z.string().min(2).max(150),
    entityType: z.enum(['student', 'hr_contact', 'company', 'college', 'candidate']),
    filterAstJson: filterAstSchema,
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const created = await prisma.savedSearch.create({
    data: {
      name: parsed.data.name,
      entityType: parsed.data.entityType,
      filterAstJson: parsed.data.filterAstJson as unknown as Prisma.InputJsonValue,
      createdById: req.user!.id,
    },
  });
  res.status(201).json({ savedSearch: created });
});
