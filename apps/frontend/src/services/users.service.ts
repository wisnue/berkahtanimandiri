import { api } from './api';

export interface ManagedUser {
  id: string;
  nik: string;
  email: string | null;
  username: string;
  fullName: string;
  role: string;
  phone: string | null;
  isActive: boolean;
  lastLogin: string | null;
  createdAt: string;
}

export const usersService = {
  async getAll(status: 'pending' | 'active' | 'all' = 'all') {
    return api.get<ManagedUser[]>(`/users?status=${status}`);
  },

  async approve(id: string, role?: string) {
    return api.patch<ManagedUser & { linkedAnggotaId: string | null }>(
      `/users/${id}/approve`,
      role ? { role } : {}
    );
  },

  async deactivate(id: string) {
    return api.patch<void>(`/users/${id}/deactivate`, {});
  },
};
