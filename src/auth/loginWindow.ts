import path from 'path';
import { BrowserWindow, ipcMain } from 'electron';
import { saveSession, type StoredSession } from './authStore.js';

let loginWin: BrowserWindow | null = null;
let ipcRegistered = false;

const LOGIN_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Agent Sign In</title>
  <style>
    body {
      font-family: Segoe UI, sans-serif;
      background: #111827;
      color: #f9fafb;
      display: flex;
      align-items: center;
      justify-content: center;
      height: 100vh;
      margin: 0;
    }
    .card {
      width: 320px;
      background: #1f2937;
      padding: 24px;
      border-radius: 10px;
      box-shadow: 0 10px 25px rgba(0,0,0,0.4);
    }
    h2 { margin: 0 0 16px; font-size: 18px; }
    label { display: block; font-size: 12px; color: #9ca3af; margin-top: 12px; }
    input {
      width: 100%;
      box-sizing: border-box;
      margin-top: 6px;
      padding: 9px 10px;
      border-radius: 6px;
      border: 1px solid #374151;
      background: #111827;
      color: #fff;
    }
    button {
      width: 100%;
      margin-top: 18px;
      padding: 10px;
      border: none;
      border-radius: 6px;
      background: #2563eb;
      color: #fff;
      font-weight: 600;
      cursor: pointer;
    }
    button:disabled { opacity: 0.6; cursor: not-allowed; }
    .error { color: #f87171; font-size: 12px; margin-top: 10px; min-height: 16px; }
  </style>
</head>
<body>
  <div class="card">
    <h2>System Monitor Login</h2>
    <form id="loginForm">
      <label for="email">Email</label>
      <input id="email" type="email" required placeholder="admin@company.local" />

      <label for="password">Password</label>
      <input id="password" type="password" required placeholder="••••••••" />

      <button id="submitBtn" type="submit">Sign In</button>
      <div id="errorMsg" class="error"></div>
    </form>
  </div>

  <script>
    const form = document.getElementById('loginForm');
    const errorMsg = document.getElementById('errorMsg');
    const submitBtn = document.getElementById('submitBtn');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errorMsg.textContent = '';
      submitBtn.disabled = true;

      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;

      const result = await window.monitorAuth.login({ email, password });
      submitBtn.disabled = false;

      if (!result.ok) {
        errorMsg.textContent = result.message || 'Login failed';
      }
    });
  </script>
</body>
</html>`;

export function openLoginWindow(
  apiBaseUrl: string,
  onAuthenticated: (session: StoredSession) => void,
): void {
  if (!ipcRegistered) {
    ipcRegistered = true;
    ipcMain.handle(
      'auth:login',
      async (
        _event,
        credentials: { email: string; password: string },
      ): Promise<{ ok: boolean; message?: string }> => {
        try {
          const res = await fetch(`${apiBaseUrl}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(credentials),
          });

          if (!res.ok) {
            return { ok: false, message: 'Invalid email or password' };
          }

          const data = (await res.json()) as {
            accessToken: string;
            role: string;
          };

          const session: StoredSession = {
            accessToken: data.accessToken,
            role: data.role,
            email: credentials.email,
          };

          saveSession(session);
          onAuthenticated(session);

          if (loginWin && !loginWin.isDestroyed()) {
            loginWin.close();
          }

          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            message: (err as Error).message || 'Cannot reach server',
          };
        }
      },
    );
  }

  if (loginWin && !loginWin.isDestroyed()) {
    loginWin.focus();
    return;
  }

  loginWin = new BrowserWindow({
    width: 400,
    height: 460,
    resizable: false,
    minimizable: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'loginPreload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  loginWin.setMenuBarVisibility(false);
  void loginWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(LOGIN_HTML)}`);

  loginWin.once('ready-to-show', () => {
    loginWin?.show();
  });

  loginWin.on('closed', () => {
    loginWin = null;
  });
}