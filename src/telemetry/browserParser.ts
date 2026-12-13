const BROWSER_SUFFIXES: Record<string, RegExp> = {
  'brave.exe': /\s+-\s+Brave$/i,
  'chrome.exe': /\s+-\s+Google Chrome$/i,
  'msedge.exe': /\s+-\s+Personal - Microsoft\sEdge$/i,
  'msedge.exe_fallback': /\s+-\s+Microsoft\sEdge$/i,
  'firefox.exe': /\s+—\s+Mozilla Firefox$/i,
};

export function extractTabTitle(appName: string, windowTitle: string): string {
  const key = appName.toLowerCase();
  if (!windowTitle) return '';

  if (key === 'msedge.exe') {
    return windowTitle
      .replace(/\s+-\s+(?:Work|Personal)?\s*-?\s*Microsoft\sEdge$/i, '')
      .trim();
  }

  const pattern = BROWSER_SUFFIXES[key];
  return pattern ? windowTitle.replace(pattern, '').trim() : '';
}

export function extractDomainFromAddress(rawAddress: string): string {
  const trimmed = rawAddress.trim();
  if (!trimmed) return '';

  // Address bars sometimes omit scheme, e.g. "cloud.mongodb.com/v2/..."
  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const parsed = new URL(withScheme);
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return '';
    }
    return parsed.hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return '';
  }
}