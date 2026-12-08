import { Request } from 'express';

export interface RequestMeta {
  ipAddress: string;
  userAgent: string;
  path: string;
  method: string;
}

export function extractRequestMeta(req: Request): RequestMeta {
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === 'string'
      ? forwarded.split(',')[0]?.trim()
      : req.ip || req.socket?.remoteAddress || 'unknown';

  const userAgentHeader = req.headers['user-agent'];
  const userAgent =
    typeof userAgentHeader === 'string'
      ? userAgentHeader.slice(0, 256)
      : 'unknown';

  return {
    ipAddress: rawIp || 'unknown',
    userAgent,
    path: req.originalUrl || req.url,
    method: req.method,
  };
}
