const STORAGE_KEY = 'studio-finance-pw';

async function hash(password: string): Promise<string> {
  const enc = new TextEncoder().encode(password);
  const buf = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function setPassword(password: string): Promise<void> {
  localStorage.setItem(STORAGE_KEY, await hash(password));
}

export async function verifyPassword(password: string): Promise<boolean> {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) return false;
  return (await hash(password)) === stored;
}

export function isPasswordSet(): boolean {
  return !!localStorage.getItem(STORAGE_KEY);
}
