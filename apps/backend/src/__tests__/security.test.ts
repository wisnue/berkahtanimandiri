import { Request, Response, NextFunction } from 'express';
import { sanitizeInput } from '../middlewares/sanitization.middleware';
import { requireRole, authorize } from '../middlewares/auth.middleware';
import { csrfProtection } from '../middlewares/csrf.middleware';

function mockRes() {
  const res: Partial<Response> = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res as Response;
}

describe('Security Middleware', () => {
  describe('sanitizeInput', () => {
    it('preserves special characters in passwords and tokens', () => {
      const req = {
        body: {
          email: '  admin@kthbtm.id  ',
          password: "P@ss<&>'word! 123",
          newPassword: '  A&B<C>123!  ',
          fullName: '  Budi & Santoso\0  ',
        },
        query: {},
        params: {},
      } as unknown as Request;
      const res = mockRes();
      const next = jest.fn() as NextFunction;

      sanitizeInput(req, res, next);

      expect(req.body.email).toBe('admin@kthbtm.id');
      expect(req.body.password).toBe("P@ss<&>'word! 123");
      expect(req.body.newPassword).toBe('  A&B<C>123!  ');
      expect(req.body.fullName).toBe('Budi & Santoso');
      expect(next).toHaveBeenCalledTimes(1);
    });
  });

  describe('requireRole / authorize', () => {
    it('supports both array and variadic arguments', async () => {
      const req = { user: { id: 'u1', role: 'admin', email: 'a@b.c', fullName: 'Admin', isActive: true } } as unknown as Request;
      const res = mockRes();
      const next = jest.fn() as NextFunction;

      await requireRole(['admin', 'ketua'])(req, res, next);
      expect(next).toHaveBeenCalledTimes(1);

      await authorize(['ketua', 'bendahara'])(req, res, next);
      expect(res.status).toHaveBeenCalledWith(403);
    });

    it('rejects unauthenticated requests with 401', async () => {
      const req = {} as Request;
      const res = mockRes();
      const next = jest.fn() as NextFunction;

      await requireRole('admin', 'ketua')(req, res, next);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('csrfProtection', () => {
    it('allows safe GET requests without token', () => {
      const req = { method: 'GET', path: '/api/anggota', session: { userId: 'u1' }, headers: {}, body: {} } as unknown as Request;
      const res = mockRes();
      const next = jest.fn() as NextFunction;

      csrfProtection(req, res, next);
      expect(next).toHaveBeenCalledTimes(1);
    });

    it('rejects authenticated POST without CSRF token', () => {
      const req = {
        method: 'POST',
        path: '/api/anggota',
        session: { userId: 'u1', csrfToken: 'valid-token' },
        headers: {},
        body: {},
      } as unknown as Request;
      const res = mockRes();
      const next = jest.fn() as NextFunction;

      csrfProtection(req, res, next);
      expect(res.status).toHaveBeenCalledWith(403);
      expect(next).not.toHaveBeenCalled();
    });

    it('allows authenticated POST with valid CSRF token', () => {
      const req = {
        method: 'POST',
        path: '/api/anggota',
        session: { userId: 'u1', csrfToken: 'valid-token' },
        headers: { 'x-csrf-token': 'valid-token' },
        body: {},
      } as unknown as Request;
      const res = mockRes();
      const next = jest.fn() as NextFunction;

      csrfProtection(req, res, next);
      expect(next).toHaveBeenCalledTimes(1);
    });
  });
});
