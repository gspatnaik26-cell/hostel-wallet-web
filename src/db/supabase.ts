import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const URL_STORAGE_KEY = 'hw_web_supabase_url';
const KEY_STORAGE_KEY = 'hw_web_supabase_anon_key';

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export function getSupabaseConfig(): SupabaseConfig {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '';
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? '';

  const storedUrl = localStorage.getItem(URL_STORAGE_KEY) ?? '';
  const storedKey = localStorage.getItem(KEY_STORAGE_KEY) ?? '';

  return {
    url: (storedUrl || envUrl).trim(),
    anonKey: (storedKey || envKey).trim(),
  };
}

export function saveSupabaseConfig(url: string, anonKey: string): void {
  localStorage.setItem(URL_STORAGE_KEY, url.trim());
  localStorage.setItem(KEY_STORAGE_KEY, anonKey.trim());
  cachedClient = null;
  cachedKey = '';
}

export function getSupabaseClient(): SupabaseClient | null {
  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey || !url.startsWith('http')) {
    return null;
  }

  const key = `${url}::${anonKey}`;
  if (cachedClient && cachedKey === key) {
    return cachedClient;
  }

  cachedClient = createClient(url, anonKey, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
    },
  });
  cachedKey = key;
  return cachedClient;
}
