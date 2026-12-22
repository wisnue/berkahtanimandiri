import { Request, Response } from 'express';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { db } from '../config/db';
import { users } from '../db/schema/users';
import { anggota } from '../db/schema/anggota';
import { auditTrailService } from '../services/auditTrail.service';

const ALLOWED_ROLES = ['admin', 'ketua', 'sekretaris', 'bendahara', 'anggota'];

export const UsersController = {
  /**
   * List users (supports ?status=pending|active|all)
   */
  async getAll(req: Request, res: Response) {
    try {
      const status = String(req.query.status || 'all');
      const conditions = [isNull(users.deletedAt)];

      if (status === 'pending') {
        conditions.push(eq(users.isActive, false));
      } else if (status === 'active') {
        conditions.push(eq(users.isActive, true));
      }

      const data = await db
        .select({
          id: users.id,
          nik: users.nik,
          email: users.email,
          username: users.username,
          fullName: users.fullName,
          role: users.role,
          phone: users.phone,
          isActive: users.isActive,
          lastLogin: users.lastLogin,
          createdAt: users.createdAt,
        })
        .from(users)
        .where(and(...conditions))
        .orderBy(desc(users.createdAt));

      return res.json({
        success: true,
        data,
      });
    } catch (error) {
      console.error('Get users error:', error);
      return res.status(500).json({
        success: false,
        message: 'Gagal memuat daftar pengguna',
      });
    }
  },

  /**
   * Approve/activate a pending user and optionally link to an anggota record by NIK.
   */
  async approve(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const requestedRole = req.body?.role;

      if (requestedRole && !ALLOWED_ROLES.includes(requestedRole)) {
        return res.status(400).json({
          success: false,
          message: 'Role tidak valid',
        });
      }

      // Only admin may assign admin role
      if (requestedRole === 'admin' && req.user?.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Hanya Admin yang dapat menetapkan role admin',
        });
      }

      const [existing] = await db
        .select()
        .from(users)
        .where(and(eq(users.id, id), isNull(users.deletedAt)))
        .limit(1);

      if (!existing) {
        return res.status(404).json({
          success: false,
          message: 'Pengguna tidak ditemukan',
        });
      }

      const [updated] = await db
        .update(users)
        .set({
          isActive: true,
          ...(requestedRole ? { role: requestedRole } : {}),
          updatedAt: new Date(),
        })
        .where(eq(users.id, id))
        .returning({
          id: users.id,
          nik: users.nik,
          email: users.email,
          fullName: users.fullName,
          role: users.role,
          isActive: users.isActive,
        });

      // Automatically link to matching anggota record by NIK if unlinked
      let linkedAnggotaId: string | null = null;
      if (existing.nik) {
        const [matchedAnggota] = await db
          .select({ id: anggota.id, userId: anggota.userId })
          .from(anggota)
          .where(eq(anggota.nik, existing.nik))
          .limit(1);

        if (matchedAnggota && !matchedAnggota.userId) {
          await db
            .update(anggota)
            .set({ userId: existing.id, updatedAt: new Date() })
            .where(eq(anggota.id, matchedAnggota.id));
          linkedAnggotaId = matchedAnggota.id;
        }
      }

      if (req.user?.id) {
        await auditTrailService.logUpdate(
          req.user.id,
          'users',
          id,
          { isActive: existing.isActive, role: existing.role },
          { isActive: updated.isActive, role: updated.role, linkedAnggotaId },
          req,
          'Approve & activate user account'
        );
      }

      return res.json({
        success: true,
        message: linkedAnggotaId
          ? 'Akun berhasil diaktifkan dan otomatis terhubung ke data anggota.'
          : 'Akun berhasil diaktifkan.',
        data: { ...updated, linkedAnggotaId },
      });
    } catch (error) {
      console.error('Approve user error:', error);
      return res.status(500).json({
        success: false,
        message: 'Gagal mengaktifkan akun pengguna',
      });
    }
  },

  /**
   * Deactivate / reject a user account (soft deactivation, preserves audit history).
   */
  async deactivate(req: Request, res: Response) {
    try {
      const { id } = req.params;

      if (req.user?.id === id) {
        return res.status(400).json({
          success: false,
          message: 'Tidak dapat menonaktifkan akun sendiri',
        });
      }

      const [existing] = await db
        .select()
        .from(users)
        .where(and(eq(users.id, id), isNull(users.deletedAt)))
        .limit(1);

      if (!existing) {
        return res.status(404).json({
          success: false,
          message: 'Pengguna tidak ditemukan',
        });
      }

      if (existing.role === 'admin' && req.user?.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Hanya Admin yang dapat menonaktifkan akun admin',
        });
      }

      await db
        .update(users)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(users.id, id));

      if (req.user?.id) {
        await auditTrailService.logUpdate(
          req.user.id,
          'users',
          id,
          { isActive: existing.isActive },
          { isActive: false },
          req,
          'Deactivate user account'
        );
      }

      return res.json({
        success: true,
        message: 'Akun pengguna berhasil dinonaktifkan',
      });
    } catch (error) {
      console.error('Deactivate user error:', error);
      return res.status(500).json({
        success: false,
        message: 'Gagal menonaktifkan akun pengguna',
      });
    }
  },
};
