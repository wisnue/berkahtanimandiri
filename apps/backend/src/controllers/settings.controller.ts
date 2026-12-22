/**
 * Comprehensive Settings Controller
 * Handles all system settings, organization info, backups, and audit logs
 * Audit-ready with full tracking and validation
 */

import { Request, Response, NextFunction } from 'express';
import { db } from '../config/db';
import {
  systemSettings,
  organizationSettings,
  backupHistory,
  backupSchedules,
  settingsAuditLog,
  systemHealthMetrics,
} from '../db/schema/settings';
import { eq, desc, and, sql, gte, lte, isNull } from 'drizzle-orm';
import { users } from '../db/schema/users';
import { emailService } from '../services/email.service';
import { notificationScheduler } from '../services/notificationScheduler.service';
import { autoBackupScheduler } from '../services/autoBackupScheduler.service';
import * as fs from 'fs/promises';
import * as path from 'path';

/**
 * Get all system settings grouped by category
 */
export const getAllSystemSettings = async (
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const settings = await db.select().from(systemSettings);

    // Group by category
    const grouped = settings.reduce((acc: any, setting) => {
      if (!acc[setting.settingCategory]) {
        acc[setting.settingCategory] = {};
      }
      
      // Convert value based on type
      let value: any = setting.settingValue;
      if (setting.settingType === 'boolean') {
        value = setting.settingValue === 'true';
      } else if (setting.settingType === 'number') {
        value = parseInt(setting.settingValue || '0', 10);
      } else if (setting.settingType === 'json') {
        try {
          value = JSON.parse(setting.settingValue || 'null');
        } catch {
          value = setting.settingValue;
        }
      }

      acc[setting.settingCategory][setting.settingKey] = {
        value,
        type: setting.settingType,
        description: setting.description,
        isPublic: setting.isPublic,
      };

      return acc;
    }, {});

    res.json({
      success: true,
      data: grouped,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get settings by category
 */
export const getSettingsByCategory = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { category } = req.params;

    const settings = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.settingCategory, category));

    const formatted = settings.map((setting) => {
      let value: any = setting.settingValue;
      if (setting.settingType === 'boolean') {
        value = setting.settingValue === 'true';
      } else if (setting.settingType === 'number') {
        value = parseInt(setting.settingValue || '0', 10);
      } else if (setting.settingType === 'json') {
        try {
          value = JSON.parse(setting.settingValue || 'null');
        } catch {
          value = setting.settingValue;
        }
      }

      return {
        key: setting.settingKey,
        value,
        type: setting.settingType,
        description: setting.description,
        isPublic: setting.isPublic,
      };
    });

    res.json({
      success: true,
      data: formatted,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update system settings
 */
export const updateSystemSettings = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const settings = req.body;
    const userId = req.session.userId!;
    const ipAddress = req.ip || 'unknown';
    const userAgent = req.headers['user-agent'] || 'unknown';

    // Update each setting
    for (const [key, value] of Object.entries(settings)) {
      // Get old value for audit
      const [oldSetting] = await db
        .select()
        .from(systemSettings)
        .where(eq(systemSettings.settingKey, key));

      if (!oldSetting) continue;

      // Convert value to string based on type
      let stringValue: string;
      if (typeof value === 'boolean') {
        stringValue = value ? 'true' : 'false';
      } else if (typeof value === 'object') {
        stringValue = JSON.stringify(value);
      } else {
        stringValue = String(value);
      }

      // Update setting
      await db
        .update(systemSettings)
        .set({
          settingValue: stringValue,
          updatedAt: new Date(),
        })
        .where(eq(systemSettings.id, oldSetting.id));

      // Log to audit
      await db.insert(settingsAuditLog).values({
        settingCategory: oldSetting.settingCategory,
        settingKey: key,
        oldValue: oldSetting.settingValue,
        newValue: stringValue,
        changeType: 'update',
        changedBy: Number(userId),
        ipAddress,
        userAgent,
      });
    }

    res.json({
      success: true,
      message: 'Pengaturan sistem berhasil diperbarui',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get organization settings
 */
export const getOrganizationSettings = async (
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const [org] = await db
      .select()
      .from(organizationSettings)
      .limit(1);

    if (!org) {
      return res.status(404).json({
        success: false,
        message: 'Organization settings not found',
      });
    }

    res.json({
      success: true,
      data: org,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update organization settings
 */
export const updateOrganizationSettings = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const orgData = req.body;
    const userId = req.session.userId!;
    const ipAddress = req.ip || 'unknown';
    const userAgent = req.headers['user-agent'] || 'unknown';

    // Get existing settings
    const [existing] = await db
      .select()
      .from(organizationSettings)
      .limit(1);

    if (existing) {
      // Update
      await db
        .update(organizationSettings)
        .set({
          ...orgData,
          updatedAt: new Date(),
        })
        .where(eq(organizationSettings.id, existing.id));

      // Log to audit
      await db.insert(settingsAuditLog).values({
        settingCategory: 'organization',
        oldValue: JSON.stringify(existing),
        newValue: JSON.stringify(orgData),
        changeType: 'update',
        changedBy: Number(userId),
        ipAddress,
        userAgent,
      });
    } else {
      // Insert
      await db.insert(organizationSettings).values(orgData);

      await db.insert(settingsAuditLog).values({
        settingCategory: 'organization',
        newValue: JSON.stringify(orgData),
        changeType: 'create',
        changedBy: Number(userId),
        ipAddress,
        userAgent,
      });
    }

    res.json({
      success: true,
      message: 'Pengaturan organisasi berhasil diperbarui',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Create manual backup
 */
export const createBackup = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.session.userId!;

    const result = await autoBackupScheduler.executeBackup(null, 'manual', Number(userId));

    if (result.success) {
      res.json({
        success: true,
        message: 'Backup berhasil dibuat',
        data: {
          filename: result.filename,
        },
      });
    } else {
      res.status(500).json({
        success: false,
        message: result.error || 'Gagal membuat backup',
      });
    }
  } catch (error) {
    next(error);
  }
};

/**
 * Get backup history
 */
export const getBackupHistory = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;

    const backups = await autoBackupScheduler.getBackupHistory(limit, offset);

    // Get total count
    const [{ count }] = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(backupHistory)
      .where(isNull(backupHistory.deletedAt));

    res.json({
      success: true,
      data: {
        backups,
        total: Number(count),
        limit,
        offset,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Download backup file
 */
export const downloadBackup = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;

    const [backup] = await db
      .select()
      .from(backupHistory)
      .where(
        and(
          eq(backupHistory.id, parseInt(id)),
          isNull(backupHistory.deletedAt),
          eq(backupHistory.status, 'success')
        )
      );

    if (!backup) {
      return res.status(404).json({
        success: false,
        message: 'Backup file not found',
      });
    }

    // Security check
    if (backup.filename.includes('..') || !backup.filename.endsWith('.sql')) {
      return res.status(400).json({
        success: false,
        message: 'Invalid filename',
      });
    }

    res.download(backup.filePath, backup.filename);
  } catch (error) {
    next(error);
  }
};

/**
 * Restore database from backup
 */
export const restoreBackup = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;
    const userId = req.session.userId!;
    const ipAddress = req.ip || 'unknown';
    const userAgent = req.headers['user-agent'] || 'unknown';

    const [backup] = await db
      .select()
      .from(backupHistory)
      .where(eq(backupHistory.id, parseInt(id)));

    if (!backup) {
      return res.status(404).json({
        success: false,
        message: 'Backup file not found',
      });
    }

    // TODO: Implement restore logic
    // This is a critical operation and should be implemented carefully
    // For now, just log the attempt

    await db.insert(settingsAuditLog).values({
      settingCategory: 'backup',
      settingKey: 'restore',
      newValue: `Restore from ${backup.filename}`,
      changeType: 'restore',
      changedBy: Number(userId),
      ipAddress,
      userAgent,
    });

    res.status(501).json({
      success: false,
      message: 'Fitur restore database lokal dinonaktifkan pada deployment serverless. Gunakan Point-in-Time Recovery / Backup di dashboard Supabase.',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete backup file
 */
export const deleteBackup = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;
    const userId = req.session.userId!;

    const [backup] = await db
      .select()
      .from(backupHistory)
      .where(eq(backupHistory.id, parseInt(id)));

    if (!backup) {
      return res.status(404).json({
        success: false,
        message: 'Backup not found',
      });
    }

    // Mark as deleted
    await db
      .update(backupHistory)
      .set({
        deletedAt: new Date(),
      })
      .where(eq(backupHistory.id, parseInt(id)));

    // Delete actual file
    try {
      await fs.unlink(backup.filePath);
    } catch (error) {
      console.error('Failed to delete backup file:', error);
    }

    res.json({
      success: true,
      message: 'Backup berhasil dihapus',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get backup statistics
 */
export const getBackupStatistics = async (
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const stats = await autoBackupScheduler.getBackupStatistics();

    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get backup schedules
 */
export const getBackupSchedules = async (
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const schedules = await db
      .select()
      .from(backupSchedules)
      .orderBy(backupSchedules.scheduleName);

    res.json({
      success: true,
      data: schedules,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update backup schedule
 */
export const updateBackupSchedule = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params;
    const scheduleData = req.body;

    await db
      .update(backupSchedules)
      .set({
        ...scheduleData,
        updatedAt: new Date(),
      })
      .where(eq(backupSchedules.id, parseInt(id)));

    // Reload scheduler
    const [updated] = await db
      .select()
      .from(backupSchedules)
      .where(eq(backupSchedules.id, parseInt(id)));

    if (updated) {
      // Cast needed because DB type has isEnabled: boolean | null but service expects boolean
      await autoBackupScheduler.updateSchedule(updated as any);
    }

    res.json({
      success: true,
      message: 'Jadwal backup berhasil diperbarui',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get settings audit log
 */
export const getSettingsAuditLog = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;
    const category = req.query.category as string;

    let query = db.select().from(settingsAuditLog);

    if (category) {
      query = query.where(eq(settingsAuditLog.settingCategory, category)) as any;
    }

    const logs = await query
      .orderBy(desc(settingsAuditLog.createdAt))
      .limit(limit)
      .offset(offset);

    // Get total count
    const countQuery = category
      ? db.select({ count: sql<number>`COUNT(*)` }).from(settingsAuditLog).where(eq(settingsAuditLog.settingCategory, category))
      : db.select({ count: sql<number>`COUNT(*)` }).from(settingsAuditLog);

    const [{ count }] = await countQuery;

    res.json({
      success: true,
      data: {
        logs,
        total: Number(count),
        limit,
        offset,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get system health metrics
 */
export const getSystemHealthMetrics = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const hours = parseInt(req.query.hours as string) || 24;
    const since = new Date(Date.now() - hours * 60 * 60 * 1000);

    const metrics = await db
      .select()
      .from(systemHealthMetrics)
      .where(gte(systemHealthMetrics.createdAt, since))
      .orderBy(desc(systemHealthMetrics.createdAt));

    res.json({
      success: true,
      data: metrics,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Record system health metric
 */
export const recordSystemHealthMetric = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { metricType, metricValue, metricUnit } = req.body;

    await db.insert(systemHealthMetrics).values({
      metricType,
      metricValue: Number(metricValue),
      metricUnit,
    });

    res.json({
      success: true,
      message: 'Metric recorded successfully',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Run backup cleanup manually
 */
export const runBackupCleanup = async (
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const deletedCount = await autoBackupScheduler.cleanupOldBackups();

    res.json({
      success: true,
      message: `Cleanup completed: ${deletedCount} old backups removed`,
      data: {
        deletedCount,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ============================================
// BACKWARD COMPATIBILITY ALIASES
// ============================================

/**
 * Alias for getAllSystemSettings (for backward compatibility)
 */
export const getSystemSettings = getAllSystemSettings;

/**
 * Alias for createBackup (for backward compatibility)
 */
export const backupDatabase = createBackup;

/**
 * Alias for restoreBackup (for backward compatibility)
 */
export const restoreDatabase = restoreBackup;

// ============================================
// STUB FUNCTIONS (TO BE IMPLEMENTED)
// ============================================

/**
 * Get all roles
 */
export const getRoles = async (
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const counts = await db
      .select({
        role: users.role,
        userCount: sql<number>`count(*)::int`,
      })
      .from(users)
      .where(isNull(users.deletedAt))
      .groupBy(users.role);

    const countMap = new Map(counts.map((c) => [c.role.toLowerCase(), Number(c.userCount)]));

    const roles = [
      { id: 1, key: 'admin', name: 'Admin', permissions: ['all'], userCount: countMap.get('admin') || 0 },
      { id: 2, key: 'ketua', name: 'Ketua', permissions: ['view', 'create', 'edit', 'verify', 'delete'], userCount: countMap.get('ketua') || 0 },
      { id: 3, key: 'sekretaris', name: 'Sekretaris', permissions: ['anggota', 'lahan', 'dokumen', 'kegiatan'], userCount: countMap.get('sekretaris') || 0 },
      { id: 4, key: 'bendahara', name: 'Bendahara', permissions: ['keuangan', 'buku_kas', 'pnbp', 'aset'], userCount: countMap.get('bendahara') || 0 },
      { id: 5, key: 'anggota', name: 'Anggota', permissions: ['view_own'], userCount: countMap.get('anggota') || 0 },
    ];
    
    res.json({
      success: true,
      data: roles,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Create new role (disabled — system uses fixed RBAC matrix)
 */
export const createRole = async (
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    res.status(501).json({
      success: false,
      message: 'Manajemen role dinamis belum diaktifkan. Sistem saat ini menggunakan 5 role RBAC tetap.',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update role (disabled — system uses fixed RBAC matrix)
 */
export const updateRole = async (
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    res.status(501).json({
      success: false,
      message: 'Manajemen role dinamis belum diaktifkan. Sistem saat ini menggunakan 5 role RBAC tetap.',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete role (disabled — system uses fixed RBAC matrix)
 */
export const deleteRole = async (
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    res.status(501).json({
      success: false,
      message: 'Manajemen role dinamis belum diaktifkan. Sistem saat ini menggunakan 5 role RBAC tetap.',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Test email configuration
 */
export const testEmail = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const targetEmail = req.body?.to || req.user?.email;
    if (!targetEmail || typeof targetEmail !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Alamat email tujuan wajib diisi',
      });
    }

    const sent = await emailService.sendTestEmail(targetEmail);
    if (!sent) {
      return res.status(503).json({
        success: false,
        message: 'Email gagal dikirim. Pastikan EMAIL_HOST, EMAIL_USER, dan EMAIL_PASS sudah dikonfigurasi dengan benar.',
      });
    }

    res.json({
      success: true,
      message: `Email pengujian berhasil dikirim ke ${targetEmail}`,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Trigger expiry notifications manually
 */
export const triggerExpiryNotifications = async (
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    await notificationScheduler.triggerManualCheck();
    res.json({
      success: true,
      message: 'Pemeriksaan dokumen akan kadaluarsa berhasil dijalankan',
    });
  } catch (error) {
    next(error);
  }
};
