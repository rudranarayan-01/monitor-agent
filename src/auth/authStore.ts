import fs from 'fs';
import path from 'path';
import { app, safeStorage } from 'electron';

export interface StoredSession {
  accessToken: string;
  refreshToken?: string;
  role: string;
  email: string;
}

const SESSION_FILE = 'session.enc';

function getSessionFilePath(): string {
  return path.join(app.getPath('userData'), SESSION_FILE);
}

export function saveSession(session: StoredSession): void {
  const filePath = getSessionFilePath();
  const payload = JSON.stringify(session);

  if (safeStorage.isEncryptionAvailable()) {
    const encrypted = safeStorage.encryptString(payload);
    fs.writeFileSync(filePath, encrypted);
  } else {
    fs.writeFileSync(
      filePath,
      Buffer.from(payload, 'utf8').toString('base64'),
      'utf8',
    );
  }
}

export function loadSession(): StoredSession | null {
  const filePath = getSessionFilePath();
  if (!fs.existsSync(filePath)) {
    return null;
  }

  try {
    const raw = fs.readFileSync(filePath);
    let jsonText: string;

    if (safeStorage.isEncryptionAvailable()) {
      jsonText = safeStorage.decryptString(raw);
    } else {
      jsonText = Buffer.from(raw.toString('utf8'), 'base64').toString('utf8');
    }

    const parsed = JSON.parse(jsonText) as StoredSession;
    if (!parsed.accessToken) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  const filePath = getSessionFilePath();
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}