import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;
export const onlineAvailable = supabase !== null;

export function getPlayerId(): string {
  try {
    let id = localStorage.getItem('jass.playerId');
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem('jass.playerId', id);
    }
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

export function getStoredName(): string {
  try {
    return localStorage.getItem('jass.name') ?? '';
  } catch {
    return '';
  }
}

export function storeName(name: string) {
  try {
    localStorage.setItem('jass.name', name);
  } catch {
    /* ignore */
  }
}

export function randomRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  const buf = new Uint32Array(5);
  crypto.getRandomValues(buf);
  for (const n of buf) code += chars[n % chars.length];
  return code;
}
