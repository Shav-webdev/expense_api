import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import type { Request } from 'express';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

function isAuthDebugEnabled(): boolean {
  if (process.env.AUTH_DEBUG === 'false') {
    return false;
  }
  if (process.env.AUTH_DEBUG === 'true') {
    return true;
  }
  return process.env.NODE_ENV !== 'production';
}

function sanitizeBody(body: unknown): unknown {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return body;
  }
  const b = { ...(body as Record<string, unknown>) };
  if ('password' in b) {
    b.password = '[REDACTED]';
  }
  if ('refresh_token' in b) {
    b.refresh_token = '[REDACTED]';
  }
  return b;
}

function sanitizeResponse(data: unknown): unknown {
  if (data === undefined || data === null) {
    return data;
  }
  if (typeof data !== 'object' || Array.isArray(data)) {
    return data;
  }
  const d = { ...(data as Record<string, unknown>) };
  if ('access_token' in d) {
    d.access_token = '[REDACTED]';
  }
  if ('refresh_token' in d) {
    d.refresh_token = '[REDACTED]';
  }
  return d;
}

/**
 * Logs auth HTTP requests/responses with secrets redacted.
 * On when NODE_ENV !== production unless AUTH_DEBUG=false; force on with AUTH_DEBUG=true.
 */
@Injectable()
export class AuthDebugLoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('AuthDebug');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (!isAuthDebugEnabled()) {
      return next.handle();
    }

    const req = context.switchToHttp().getRequest<Request>();
    const method = req.method;
    const path = req.originalUrl?.split('?')[0] ?? req.url;
    const bodyUnknown: unknown = req.body;

    this.logger.log(`→ ${method} ${path} body=${JSON.stringify(sanitizeBody(bodyUnknown))}`);

    const started = Date.now();
    return next.handle().pipe(
      tap({
        next: (data: unknown) => {
          const ms = Date.now() - started;
          const payload = data === undefined ? '(no body)' : JSON.stringify(sanitizeResponse(data));
          this.logger.log(`← ${method} ${path} ${ms}ms response=${payload}`);
        },
        error: (err: Error & { status?: number }) => {
          const ms = Date.now() - started;
          this.logger.warn(
            `← ${method} ${path} ${ms}ms error=${err?.message ?? String(err)} status=${err?.status ?? '?'}`,
          );
        },
      }),
    );
  }
}
