import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, UserCheck, UserX, Clock, ShieldCheck } from 'lucide-react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/DataTableState';
import { usersService, type ManagedUser } from '@/services/users.service';
import { useAuth } from '@/app/AuthContext';
import toast from 'react-hot-toast';

const ROLE_OPTIONS = [
  { value: 'anggota', label: 'Anggota' },
  { value: 'sekretaris', label: 'Sekretaris' },
  { value: 'bendahara', label: 'Bendahara' },
  { value: 'ketua', label: 'Ketua' },
  { value: 'admin', label: 'Admin' },
];

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<'pending' | 'active' | 'all'>('pending');
  const [selectedRoles, setSelectedRoles] = useState<Record<string, string>>({});

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['users', statusFilter],
    queryFn: async () => {
      const res = await usersService.getAll(statusFilter);
      if (!res.success) throw new Error(res.message || 'Gagal memuat daftar pengguna');
      return res.data;
    },
  });

  const approveMutation = useMutation({
    mutationFn: ({ id, role }: { id: string; role?: string }) => usersService.approve(id, role),
    onSuccess: (res) => {
      if (!res.success) {
        toast.error(res.message || 'Gagal mengaktifkan akun');
        return;
      }
      toast.success(res.message || 'Akun berhasil diaktifkan');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: () => toast.error('Terjadi kesalahan saat mengaktifkan akun'),
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => usersService.deactivate(id),
    onSuccess: (res) => {
      if (!res.success) {
        toast.error(res.message || 'Gagal menonaktifkan akun');
        return;
      }
      toast.success('Akun pengguna dinonaktifkan');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: () => toast.error('Terjadi kesalahan saat menonaktifkan akun'),
  });

  const users: ManagedUser[] = data || [];
  const availableRoleOptions =
    currentUser?.role === 'admin'
      ? ROLE_OPTIONS
      : ROLE_OPTIONS.filter((r) => r.value !== 'admin');

  return (
    <MainLayout>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-lg font-display font-bold text-secondary-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              Persetujuan & Manajemen Akun
            </h1>
            <p className="text-sm text-secondary-600 mt-0.5">
              Verifikasi pendaftar baru berdasarkan NIK. Akun yang disetujui otomatis terhubung ke data anggota yang cocok.
            </p>
          </div>
          <div className="flex gap-1.5 bg-gray-100 p-1 rounded-lg self-start">
            {[
              { id: 'pending' as const, label: 'Menunggu' },
              { id: 'active' as const, label: 'Aktif' },
              { id: 'all' as const, label: 'Semua' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  statusFilter === tab.id
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-4">
                <TableSkeleton rows={5} columns={5} />
              </div>
            ) : isError ? (
              <ErrorState message="Gagal memuat daftar pengguna." onRetry={() => refetch()} />
            ) : users.length === 0 ? (
              <EmptyState
                icon={<Clock className="w-6 h-6" />}
                title={
                  statusFilter === 'pending'
                    ? 'Tidak ada akun menunggu persetujuan'
                    : 'Belum ada data pengguna'
                }
                description={
                  statusFilter === 'pending'
                    ? 'Semua pendaftar baru telah diverifikasi.'
                    : 'Pengguna akan muncul di sini setelah mendaftar.'
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b border-gray-200 text-xs text-gray-600 uppercase">
                    <tr>
                      <th className="px-4 py-3 text-left">Pengguna</th>
                      <th className="px-4 py-3 text-left">NIK</th>
                      <th className="px-4 py-3 text-left">Role</th>
                      <th className="px-4 py-3 text-left">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {users.map((u) => {
                      const assignedRole = selectedRoles[u.id] || u.role || 'anggota';
                      const isSelf = currentUser?.id === u.id;
                      return (
                        <tr key={u.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3">
                            <p className="font-medium text-gray-900">{u.fullName}</p>
                            <p className="text-xs text-gray-500">{u.email || '-'}</p>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-gray-700">{u.nik}</td>
                          <td className="px-4 py-3">
                            {!u.isActive ? (
                              <select
                                value={assignedRole}
                                onChange={(e) =>
                                  setSelectedRoles((prev) => ({ ...prev, [u.id]: e.target.value }))
                                }
                                className="border border-gray-300 rounded-md px-2 py-1 text-xs bg-white"
                              >
                                {availableRoleOptions.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 capitalize">
                                {u.role}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {u.isActive ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700">
                                <CheckCircle2 className="w-3 h-3" /> Aktif
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700">
                                <Clock className="w-3 h-3" /> Menunggu
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              {!u.isActive ? (
                                <Button
                                  variant="primary"
                                  size="sm"
                                  isLoading={approveMutation.isPending}
                                  onClick={() => approveMutation.mutate({ id: u.id, role: assignedRole })}
                                >
                                  <UserCheck className="w-3.5 h-3.5 mr-1" />
                                  Setujui
                                </Button>
                              ) : (
                                !isSelf && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    isLoading={deactivateMutation.isPending}
                                    onClick={() => deactivateMutation.mutate(u.id)}
                                  >
                                    <UserX className="w-3.5 h-3.5 mr-1" />
                                    Nonaktifkan
                                  </Button>
                                )
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
