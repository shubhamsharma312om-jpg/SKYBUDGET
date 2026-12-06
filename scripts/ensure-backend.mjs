/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const backendDir = path.join(rootDir, 'backend');
const pydepsDir = path.join(backendDir, '.pydeps');
const venvDir = path.join(backendDir, '.venv');
const isWin = process.platform === 'win32';
const venvPython = isWin
  ? path.join(venvDir, 'Scripts', 'python.exe')
  : path.join(venvDir, 'bin', 'python');
const venvPip = isWin
  ? path.join(venvDir, 'Scripts', 'pip.exe')
  : path.join(venvDir, 'bin', 'pip');
const requirementsPath = path.join(backendDir, 'requirements.txt');

function buildPythonPathEnv() {
  const parts = [backendDir];
  if (fs.existsSync(pydepsDir)) {
    parts.push(pydepsDir);
  }
  if (process.env.PYTHONPATH) {
    parts.push(process.env.PYTHONPATH);
  }
  return parts.join(path.delimiter);
}

function resolveSystemPython() {
  const candidates = isWin ? ['python', 'py', 'python3'] : ['python3', 'python'];
  for (const cmd of candidates) {
    try {
      execFileSync(cmd, ['--version'], { stdio: 'ignore', timeout: 5000 });
      return cmd;
    } catch {
      // Try next candidate
    }
  }
  return isWin ? 'python' : 'python3';
}

function canImportFastApi(pythonBin) {
  try {
    execFileSync(
      pythonBin,
      ['-c', 'import fastapi, uvicorn, sqlalchemy, pymysql, httpx'],
      {
        cwd: backendDir,
        env: { ...process.env, PYTHONPATH: buildPythonPathEnv() },
        stdio: 'ignore',
        timeout: 10000,
      }
    );
    return true;
  } catch {
    return false;
  }
}

async function ensureBackendPackages() {
  if (!fs.existsSync(requirementsPath)) {
    return;
  }

  if (fs.existsSync(venvPython) && canImportFastApi(venvPython)) {
    console.log('[ensure-backend] Portable Python FastAPI dependencies verified (venv).');
    return;
  }

  const sysPython = resolveSystemPython();
  if (canImportFastApi(sysPython)) {
    console.log('[ensure-backend] Portable Python FastAPI dependencies verified.');
    return;
  }

  console.log('[ensure-backend] Preparing portable Python FastAPI dependencies...');
  try {
    if (!fs.existsSync(venvPython)) {
      try {
        execFileSync(sysPython, ['-m', 'venv', venvDir], {
          cwd: backendDir,
          stdio: 'inherit',
          timeout: 30000,
        });
      } catch {
        execFileSync(sysPython, ['-m', 'venv', '--without-pip', venvDir], {
          cwd: backendDir,
          stdio: 'inherit',
          timeout: 30000,
        });
      }
    }

    if (!fs.existsSync(venvPip)) {
      const getPipPath = path.join(venvDir, 'get-pip.py');
      const response = await fetch('https://bootstrap.pypa.io/get-pip.py');
      if (!response.ok) {
        throw new Error(`Failed to download get-pip.py: HTTP ${response.status}`);
      }
      const scriptText = await response.text();
      fs.writeFileSync(getPipPath, scriptText, 'utf8');
      execFileSync(venvPython, [getPipPath, '--no-compile', 'pip'], {
        cwd: backendDir,
        stdio: 'inherit',
        timeout: 45000,
      });
    }

    fs.mkdirSync(pydepsDir, { recursive: true });
    execFileSync(
      venvPip,
      ['install', '-q', '--prefer-binary', '--no-compile', '--target', pydepsDir, '-r', requirementsPath],
      {
        cwd: backendDir,
        stdio: 'inherit',
        timeout: 60000,
      }
    );
    console.log('[ensure-backend] Python FastAPI dependencies installed successfully.');
  } catch (err) {
    console.warn('[ensure-backend] Warning during Python dependency setup:', err?.message || err);
  }
}

ensureBackendPackages();
