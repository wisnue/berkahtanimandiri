import { Request, Response } from 'express';
import { and, eq, gte, isNotNull, isNull, lte, sql } from 'drizzle-orm';
import { db } from '../config/db';
import { users, pnbp, keuangan, dokumenOrganisasi, anggota } from '../db/schema';

export interface NotificationItem {
  id: string;
  type: 'warning' | 'info' | 'danger' | 'success';
  title: string;
  message: string;
  count: number;
  link: string;
}

export const NotificationsController = {
  /**
   * Real-time operational notification summary scoped by user role.
   */
  async getSummary(req: Request, res: Response) {
    try {
      const role = req.user?.role || 'anggota';
      const userId = req.user?.id;
      const items: NotificationItem[] = [];

      // 1. Pending user registrations (admin & ketua only)
      if (role === 'admin' || role === 'ketua') {
        const [{ count: pendingUsersCount }] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(users)
          .where(and(eq(users.isActive, false), isNull(users.deletedAt)));

        if (pendingUsersCount > 0) {
          items.push({
            id: 'pending-users',
            type: 'info',
            title: 'Persetujuan Akun',
            message: `${pendingUsersCount} akun baru menunggu verifikasi & aktivasi`,
            count: pendingUsersCount,
            link: '/users',
          });
        }
      }

      // 2. Unpaid / overdue PNBP (scoped for anggota)
      const pnbpConditions = [eq(pnbp.statusBayar, 'belum')];
      if (role === 'anggota' && userId) {
        const [owned] = await db
          .select({ id: anggota.id })
          .from(anggota)
          .where(eq(anggota.userId, userId))
          .limit(1);
        if (owned) {
          pnbpConditions.push(eq(pnbp.anggotaId, owned.id));
        } else {
          pnbpConditions.push(sql`1 = 0`);
        }
      }

      const [{ count: unpaidPnbpCount }] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(pnbp)
        .where(and(...pnbpConditions));

      if (unpaidPnbpCount > 0) {
        items.push({
          id: 'unpaid-pnbp',
          type: 'warning',
          title: 'Tagihan PNBP',
          message:
            role === 'anggota'
              ? `Anda memiliki ${unpaidPnbpCount} tagihan PNBP belum lunas`
              : `Terdapat ${unpaidPnbpCount} tagihan PNBP yang belum dibayar`,
          count: unpaidPnbpCount,
          link: '/pnbp',
        });
      }

      // 3. Pending keuangan verifications (pengurus & admin)
      if (['admin', 'ketua', 'bendahara'].includes(role)) {
        const [{ count: pendingKeuanganCount }] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(keuangan)
          .where(eq(keuangan.statusVerifikasi, 'pending'));

        if (pendingKeuanganCount > 0) {
          items.push({
            id: 'pending-keuangan',
            type: 'warning',
            title: 'Verifikasi Keuangan',
            message: `${pendingKeuanganCount} transaksi keuangan menunggu verifikasi`,
            count: pendingKeuanganCount,
            link: '/keuangan',
          });
        }
      }

      // 4. Expiring organization documents within 30 days (admin, ketua, sekretaris)
      if (['admin', 'ketua', 'sekretaris'].includes(role)) {
        const today = new Date();
        const in30Days = new Date();
        in30Days.setDate(today.getDate() + 30);

        const [{ count: expiringDocsCount }] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(dokumenOrganisasi)
          .where(
            and(
              isNull(dokumenOrganisasi.deletedAt),
              isNotNull(dokumenOrganisasi.tanggalKadaluarsa),
              eq(dokumenOrganisasi.statusDokumen, 'aktif'),
              gte(dokumenOrganisasi.tanggalKadaluarsa, today.toISOString()),
              lte(dokumenOrganisasi.tanggalKadaluarsa, in30Days.toISOString())
            )
          );

        if (expiringDocsCount > 0) {
          items.push({
            id: 'expiring-docs',
            type: 'danger',
            title: 'Dokumen Akan Kedaluwarsa',
            message: `${expiringDocsCount} dokumen organisasi berakhir dalam 30 hari`,
            count: expiringDocsCount,
            link: '/dokumen-organisasi',
          });
        }
      }

      const totalCount = items.reduce((sum, item) => sum + item.count, 0);

      return res.json({
        success: true,
        data: {
          items,
          totalItems: items.length,
          totalCount,
        },
      });
    } catch (error) {
      console.error('Get notifications summary error:', error);
      return res.status(500).json({
        success: false,
        message: 'Gagal memuat ringkasan notifikasi',
      });
    }
  },
};
