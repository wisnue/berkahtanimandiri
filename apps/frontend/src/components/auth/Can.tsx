import React from 'react';
import { useAuth } from '@/app/AuthContext';

export function usePermission() {
  const { user } = useAuth();

  const hasRole = (roles: string[]) => {
    if (!user?.role) return false;
    return roles.includes(user.role);
  };

  return {
    role: user?.role ?? null,
    hasRole,
    isAdmin: user?.role === 'admin',
    isKetua: user?.role === 'ketua',
    isPengurus: hasRole(['admin', 'ketua', 'sekretaris', 'bendahara']),
  };
}

interface CanProps {
  roles: string[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

/**
 * Conditionally renders UI elements only when the current user has one of `roles`.
 */
export function Can({ roles, children, fallback = null }: CanProps) {
  const { hasRole } = usePermission();
  return hasRole(roles) ? <>{children}</> : <>{fallback}</>;
}
