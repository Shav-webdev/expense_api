import type { IncomingMessage, ServerResponse } from 'http';
import type { Options } from 'pino-http';

type Req = IncomingMessage & { id?: string | number };
type Res = ServerResponse;

function pathFromUrl(req: Req): string {
  const raw = req.url ?? '';
  const i = raw.indexOf('?');
  return i === -1 ? raw : raw.slice(0, i);
}

/**
 * Compact HTTP access logs (no full headers / req-res blobs).
 * @see https://github.com/pinojs/pino-http#pinohttpopts-stream
 */
export function buildHttpAccessLogOptions(): Pick<
  Options,
  | 'quietReqLogger'
  | 'quietResLogger'
  | 'customSuccessMessage'
  | 'customSuccessObject'
  | 'customErrorMessage'
  | 'customErrorObject'
  | 'customLogLevel'
> {
  return {
    quietReqLogger: true,
    quietResLogger: true,

    customLogLevel(req, res, err) {
      if (err || res.statusCode >= 500) {
        return 'error';
      }
      if (res.statusCode >= 400) {
        return 'warn';
      }
      return 'info';
    },

    customSuccessMessage(req, res, responseTime) {
      const r = req as Req;
      return `${r.method ?? '?'} ${pathFromUrl(r)} ${res.statusCode} ${responseTime}ms`;
    },

    customSuccessObject(req, res, val: { res?: Res; responseTime?: number }) {
      const r = req as Req;
      return {
        reqId: r.id,
        method: r.method,
        path: pathFromUrl(r),
        status: res.statusCode,
        ms: val.responseTime,
      };
    },

    customErrorMessage(req, res, err) {
      const r = req as Req;
      return `${r.method ?? '?'} ${pathFromUrl(r)} ${res.statusCode} ${err.message}`;
    },

    customErrorObject(req, res, err, val: { responseTime?: number }) {
      const r = req as Req;
      return {
        reqId: r.id,
        method: r.method,
        path: pathFromUrl(r),
        status: res.statusCode,
        ms: val.responseTime,
        err: err.message,
      };
    },
  };
}
