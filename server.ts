/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import 'dotenv/config';
import { execFileSync, spawn, type ChildProcess } from 'child_process';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_FASTAPI_PORT = 8001;
const UPSTREAM_TIMEOUT_MS = 52000;

function resolveExternalFastApiUrl(): string | null {
  const raw = (process.env.FASTAPI_BACKEND_URL || '').trim();
  if (!raw) return null;
  const normalized = raw.replace(/\/+$/, '');
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return normalized;
    }
  } catch {
    // Ignore invalid URL and fall back to local managed FastAPI process
  }
  return null;
}

function isLocalFastApiUrl(url: string | null): boolean {
  if (!url) return true;
  try {
    const { hostname } = new URL(url);
    return hostname === '127.0.0.1' || hostname === 'localhost' || hostname === '0.0.0.0';
  } catch {
    return false;
  }
}

function resolveFastApiPort(): number {
  const parsed = Number.parseInt((process.env.FASTAPI_PORT || String(DEFAULT_FASTAPI_PORT)).trim(), 10);
  if (Number.isInteger(parsed) && parsed > 0 && parsed < 65536 && parsed !== 8000 && parsed !== 3000) {
    return parsed;
  }
  return DEFAULT_FASTAPI_PORT;
}

function canImportFastApiDeps(pythonBin: string): boolean {
  try {
    execFileSync(
      pythonBin,
      ['-c', 'import fastapi, uvicorn, sqlalchemy, pymysql, httpx'],
      { stdio: 'ignore', timeout: 8000 }
    );
    return true;
  } catch {
    return false;
  }
}

function ensurePythonExecutable(backendDir: string): string {
  const venvDir = path.join(backendDir, '.venv');
  const venvPython = path.join(venvDir, 'bin', 'python');
  const venvPip = path.join(venvDir, 'bin', 'pip');
  const requirementsPath = path.join(backendDir, 'requirements.txt');

  if (fs.existsSync(venvPython) && canImportFastApiDeps(venvPython)) {
    return venvPython;
  }
  if (canImportFastApiDeps('python3')) {
    return 'python3';
  }

  console.log('[FastAPI] Bootstrapping Python virtual environment in backend/.venv...');
  try {
    if (!fs.existsSync(venvPython)) {
      execFileSync('python3', ['-m', 'venv', '--without-pip', venvDir], {
        cwd: backendDir,
        stdio: 'inherit',
        timeout: 20000,
      });
    }
    if (!fs.existsSync(venvPip)) {
      const getPipScript = path.join(venvDir, 'get-pip.py');
      execFileSync('curl', ['-sSL', 'https://bootstrap.pypa.io/get-pip.py', '-o', getPipScript], {
        cwd: backendDir,
        stdio: 'inherit',
        timeout: 30000,
      });
      execFileSync(venvPython, [getPipScript], {
        cwd: backendDir,
        stdio: 'inherit',
        timeout: 45000,
      });
    }
    execFileSync(venvPip, ['install', '-q', '-r', requirementsPath], {
      cwd: backendDir,
      stdio: 'inherit',
      timeout: 60000,
    });
    return venvPython;
  } catch (err: any) {
    console.error('[FastAPI] Failed to bootstrap backend/.venv:', err?.message || err);
    return fs.existsSync(venvPython) ? venvPython : 'python3';
  }
}

async function waitForFastApiReady(baseUrl: string, timeoutMs = 15000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1500);
      const response = await fetch(`${baseUrl}/health`, {
        method: 'GET',
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));
      if (response.ok) {
        return true;
      }
    } catch {
      // Wait for uvicorn startup
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return false;
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = UPSTREAM_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function startServer() {
  const backendDir = path.resolve(__dirname, 'backend');
  const externalFastApiUrl = resolveExternalFastApiUrl();
  const fastApiPort = resolveFastApiPort();
  const fastApiBaseUrl = externalFastApiUrl || `http://127.0.0.1:${fastApiPort}`;
  const shouldManageLocal = isLocalFastApiUrl(externalFastApiUrl);

  let fastApiChild: ChildProcess | null = null;
  let isShuttingDown = false;

  const stopFastApi = () => {
    isShuttingDown = true;
    if (fastApiChild && !fastApiChild.killed) {
      fastApiChild.kill('SIGTERM');
    }
  };

  process.on('SIGINT', () => {
    stopFastApi();
    process.exit(0);
  });
  process.on('SIGTERM', () => {
    stopFastApi();
    process.exit(0);
  });
  process.on('exit', () => {
    if (fastApiChild && !fastApiChild.killed) {
      fastApiChild.kill('SIGTERM');
    }
  });

  if (shouldManageLocal) {
    const alreadyRunning = await waitForFastApiReady(fastApiBaseUrl, 500);
    if (!alreadyRunning) {
      const pythonBin = ensurePythonExecutable(backendDir);
      const existingPythonPath = process.env.PYTHONPATH ? `${backendDir}:${process.env.PYTHONPATH}` : backendDir;

      const launchFastApi = () => {
        fastApiChild = spawn(
          pythonBin,
          [
            '-m',
            'uvicorn',
            'app.main:app',
            '--host',
            '127.0.0.1',
            '--port',
            String(fastApiPort),
            '--log-level',
            'info',
          ],
          {
            cwd: backendDir,
            env: {
              ...process.env,
              PYTHONPATH: existingPythonPath,
              FASTAPI_PORT: String(fastApiPort),
            },
            stdio: ['ignore', 'pipe', 'pipe'],
          }
        );

        fastApiChild.stdout?.on('data', (chunk: Buffer) => {
          process.stdout.write(`[FastAPI] ${chunk.toString()}`);
        });
        fastApiChild.stderr?.on('data', (chunk: Buffer) => {
          process.stderr.write(`[FastAPI] ${chunk.toString()}`);
        });
        fastApiChild.on('exit', (code, signal) => {
          console.warn(`[FastAPI] Process exited (code=${code}, signal=${signal})`);
          fastApiChild = null;
          if (!isShuttingDown) {
            setTimeout(() => {
              if (!isShuttingDown && !fastApiChild) {
                console.log('[FastAPI] Restarting uvicorn worker...');
                launchFastApi();
              }
            }, 1000);
          }
        });
      };

      launchFastApi();
      const ready = await waitForFastApiReady(fastApiBaseUrl, 15000);
      if (!ready) {
        console.error(`[FastAPI] Timed out waiting for uvicorn readiness at ${fastApiBaseUrl}`);
      } else {
        console.log(`[FastAPI] Ready at ${fastApiBaseUrl}`);
      }
    } else {
      console.log(`[FastAPI] Reusing running backend at ${fastApiBaseUrl}`);
    }
  } else {
    console.log(`[FastAPI] Using external FASTAPI_BACKEND_URL=${fastApiBaseUrl}`);
  }

  const app = express();

  // Proxy all /api/* requests directly to Python FastAPI
  app.use(
    '/api',
    express.raw({ type: () => true, limit: '256kb' }),
    async (req: Request, res: Response) => {
      try {
        const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
        const rawBody = hasBody && Buffer.isBuffer(req.body) && req.body.length > 0 ? req.body : undefined;
        const incomingContentType = req.headers['content-type'];

        const headers: Record<string, string> = {
          Accept: typeof req.headers.accept === 'string' ? req.headers.accept : 'application/json',
        };
        if (hasBody) {
          headers['Content-Type'] =
            typeof incomingContentType === 'string' && incomingContentType.trim()
              ? incomingContentType
              : 'application/json';
        }

        const response = await fetchWithTimeout(`${fastApiBaseUrl}${req.originalUrl}`, {
          method: req.method,
          headers,
          body: rawBody ? new Uint8Array(rawBody) : undefined,
        });

        const contentType = response.headers.get('content-type') || 'application/json';
        const text = await response.text();
        res.status(response.status).setHeader('Content-Type', contentType);
        return res.send(text);
      } catch (error: any) {
        const isTimeout = error?.name === 'AbortError';
        console.error('[FastAPI Proxy Error]', error?.message || error);
        return res.status(isTimeout ? 504 : 503).json({
          error: isTimeout
            ? 'Request timed out waiting for the FastAPI backend service.'
            : 'Unable to reach the SKYBUDGET FastAPI backend service.',
        });
      }
    }
  );

  const distDir = path.resolve(__dirname, 'dist');
  const distIndex = path.join(distDir, 'index.html');
  const isProduction = process.env.NODE_ENV === 'production';

  if (isProduction && fs.existsSync(distIndex)) {
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method === 'GET') {
        return res.sendFile(distIndex);
      }
      return next();
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(
      `SKYBUDGET frontend proxy running on http://0.0.0.0:${port} (${isProduction ? 'production' : 'development'}) -> FastAPI ${fastApiBaseUrl}`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start SKYBUDGET server:', err);
  process.exit(1);
});
