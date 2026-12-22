import { Request, Response, NextFunction } from 'express';
import { db } from '../config/db';
import { activityLogs } from '../db/schema';

const SENSITIVE_KEYS = new Set([
  'password',
  'currentpassword',
  'oldpassword',
  'newpassword',
  'confirmpassword',
  'token',
  'resettoken',
  'otp',
  'totp',
  'secret',
  'twofactorsecret',
  'backupcode',
  'backupcodes',
  '_csrf',
  'csrftoken',
  'authorization',
  'cookie',
]);

function redactSensitiveData(value: any): any {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map((item) => redactSensitiveData(item));
  if (typeof value === 'object') {
    const clean: Record<string, any> = {};
    for (const key of Object.keys(value)) {
      if (SENSITIVE_KEYS.has(key.toLowerCase())) {
        clean[key] = '[REDACTED]';
      } else {
        clean[key] = redactSensitiveData(value[key]);
      }
    }
    return clean;
  }
  return value;
}

export async function auditLog(req: Request, res: Response, next: NextFunction) {
  // Store original res.json
  const originalJson = res.json.bind(res);

  // Override res.json
  res.json = function (body: any) {
    // Log activity after response is sent
    setImmediate(async () => {
      try {
        const action = `${req.method} ${req.path}`;
        const module = req.path.split('/')[2] || 'unknown';
        
        await db.insert(activityLogs).values({
          userId: req.user?.id || null,
          action,
          module,
          description: `${req.user?.fullName || 'Anonymous'} melakukan ${req.method} pada ${req.path}`,
          ipAddress: req.ip || req.socket.remoteAddress || 'unknown',
          userAgent: req.get('user-agent') || 'unknown',
          requestMethod: req.method,
          requestUrl: req.originalUrl,
          statusCode: res.statusCode.toString(),
          errorMessage: body && !body.success ? JSON.stringify(body.message) : null,
          metadata: JSON.stringify({
            body: redactSensitiveData(req.body),
            query: redactSensitiveData(req.query),
            params: redactSensitiveData(req.params),
          }),
        });
      } catch (error) {
        console.error('Failed to log activity:', error);
      }
    });

    return originalJson(body);
  };

  next();
}

// Specific audit logger untuk aksi penting
export async function logActivity(
  userId: string | null,
  action: string,
  module: string,
  description: string,
  metadata?: any
) {
  try {
    await db.insert(activityLogs).values({
      userId,
      action,
      module,
      description,
      metadata: metadata ? JSON.stringify(metadata) : null,
    });
  } catch (error) {
    console.error('Failed to log activity:', error);
  }
}
