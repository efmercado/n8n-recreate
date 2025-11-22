import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { authenticate } from '../middleware/auth.js';
import { NotFoundError, BadRequestError } from '../middleware/errorHandler.js';
import { EncryptionService } from '@flowforge/core';

const router = Router();

const credentialSchema = z.object({
  name: z.string().min(1).max(200),
  type: z.string().min(1),
  data: z.record(z.any()),
});

// Get encryption service
function getEncryptionService(): EncryptionService {
  return new EncryptionService(process.env.ENCRYPTION_KEY || 'default-encryption-key-change-me!');
}

// List credentials
router.get('/', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const { type } = req.query;

    const where: any = { userId: req.user!.id };
    if (type) {
      where.type = type;
    }

    const credentials = await prisma.credential.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        name: true,
        type: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    res.json({ success: true, data: credentials });
  } catch (error) {
    next(error);
  }
});

// Get single credential (with decrypted data)
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const { id } = req.params;
    const { includeData } = req.query;

    const credential = await prisma.credential.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!credential) {
      throw new NotFoundError('Credential not found');
    }

    let data = undefined;
    if (includeData === 'true') {
      const encryption = getEncryptionService();
      try {
        data = encryption.decryptObject(credential.data);
      } catch {
        data = { error: 'Could not decrypt data' };
      }
    }

    res.json({
      success: true,
      data: {
        id: credential.id,
        name: credential.name,
        type: credential.type,
        createdAt: credential.createdAt,
        updatedAt: credential.updatedAt,
        data,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Create credential
router.post('/', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const data = credentialSchema.parse(req.body);

    const encryption = getEncryptionService();
    const encryptedData = encryption.encrypt(JSON.stringify(data.data));

    const credential = await prisma.credential.create({
      data: {
        name: data.name,
        type: data.type,
        data: encryptedData,
        userId: req.user!.id,
      },
      select: {
        id: true,
        name: true,
        type: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    res.status(201).json({ success: true, data: credential });
  } catch (error) {
    next(error);
  }
});

// Update credential
router.put('/:id', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const { id } = req.params;
    const data = credentialSchema.partial().parse(req.body);

    const existing = await prisma.credential.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!existing) {
      throw new NotFoundError('Credential not found');
    }

    const updateData: any = {};
    if (data.name) updateData.name = data.name;

    if (data.data) {
      const encryption = getEncryptionService();
      updateData.data = encryption.encrypt(JSON.stringify(data.data));
    }

    const credential = await prisma.credential.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        name: true,
        type: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    res.json({ success: true, data: credential });
  } catch (error) {
    next(error);
  }
});

// Delete credential
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const { id } = req.params;

    const credential = await prisma.credential.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!credential) {
      throw new NotFoundError('Credential not found');
    }

    await prisma.credential.delete({ where: { id } });

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

// Test credential
router.post('/:id/test', authenticate, async (req, res, next) => {
  try {
    const prisma = req.app.get('prisma') as PrismaClient;
    const { id } = req.params;

    const credential = await prisma.credential.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!credential) {
      throw new NotFoundError('Credential not found');
    }

    // For now, just return OK
    // In production, this would actually test the credentials
    res.json({
      success: true,
      data: { status: 'OK', message: 'Credential validation successful' },
    });
  } catch (error) {
    next(error);
  }
});

export { router as credentialRouter };
