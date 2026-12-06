import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { AuthenticatedRequest } from './auth';

export async function recordAudit(params: {
  req?: Request | AuthenticatedRequest;
  actorUserId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  details?: Record<string, unknown>;
}): Promise<void> {
  const authReq = params.req as AuthenticatedRequest | undefined;
  const actorId = params.actorUserId ?? authReq?.user?.id ?? null;
  const ip = params.req?.ip ?? null;

  await prisma.auditLog.create({
    data: {
      actorUserId: actorId,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId ?? null,
      detailsJson: (params.details ?? {}) as Prisma.InputJsonValue,
      ipAddress: ip,
    },
  });
}
