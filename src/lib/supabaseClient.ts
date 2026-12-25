import { createClient, SupabaseClient } from '@supabase/supabase-js';

// The project address is not a secret. No API key is written into the source: on the Docker /
// Node server the gateway supplies it, and static hosting must set VITE_SUPABASE_ANON_KEY.
const DEFAULT_SUPABASE_URL = 'https://kxikojvpcyprfbyxsdaa.supabase.co';

const env = (import.meta as any).env || {};
// Sent instead of the real key when the server gateway is in use; the server swaps in the real one.
const GATEWAY_KEY_PLACEHOLDER = 'sd-gateway-key';

const win = typeof window !== 'undefined' ? (window as any) : {};

const directSupabaseUrl: string =
  env.VITE_SUPABASE_URL ||
  win.__VITE_SUPABASE_URL__ ||
  DEFAULT_SUPABASE_URL;

/**
 * Browser traffic goes through this app's own domain (https://<domain>/supabase/...),
 * which the Express server forwards to Supabase, so the network tab never shows the
 * *.supabase.co host. Static Amplify previews have no server to forward, so they keep
 * the direct URL unless VITE_SUPABASE_PROXY=on is set (with a /supabase rewrite rule).
 * VITE_SUPABASE_PROXY=off forces the direct URL everywhere.
 */
function resolveSupabaseUrl(): string {
  const mode = String(env.VITE_SUPABASE_PROXY || '').toLowerCase();
  if (typeof window === 'undefined' || mode === 'off') return directSupabaseUrl;
  const proxyUrl = `${window.location.origin}/supabase`;
  if (proxyIsAvailable(proxyUrl)) {
    usingGateway = true;
    return proxyUrl;
  }
  return directSupabaseUrl;
}

/**
 * Hosts without the Express server (static hosting) answer /supabase/* with HTML or a
 * redirect, which would break every page with "invalid JSON". Probe once at startup and
 * only use the proxy when it really returns Supabase JSON; otherwise connect directly.
 */
function proxyIsAvailable(proxyUrl: string): boolean {
  try {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', `${proxyUrl}/auth/v1/health`, false);
    xhr.setRequestHeader('apikey', GATEWAY_KEY_PLACEHOLDER);
    xhr.send();
    const type = xhr.getResponseHeader('content-type') || '';
    // A 200 proves the server swapped in the real key; anything else means connect directly.
    return xhr.status === 200 && /json/i.test(type);
  } catch {
    return false;
  }
}

let usingGateway = false;

const projectKey: string =
  env.VITE_SUPABASE_ANON_KEY ||
  env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  win.__VITE_SUPABASE_ANON_KEY__ ||
  win.__VITE_SUPABASE_PUBLISHABLE_KEY__ ||
  '';

const supabaseUrl: string = resolveSupabaseUrl();
const supabaseAnonKey: string = usingGateway ? GATEWAY_KEY_PLACEHOLDER : projectKey;

let supabaseClientInstance: SupabaseClient | null = null;

export function getBrowserSupabaseClient(): SupabaseClient | null {
  if (typeof window === 'undefined') return null;
  
  if (!supabaseClientInstance && supabaseUrl && supabaseAnonKey) {
    try {
      supabaseClientInstance = createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          // supabase-js derives the default key from the URL host. Pin it to the project's key so
          // existing sessions survive switching between the direct and /supabase proxy URLs.
          storageKey: `sb-${new URL(directSupabaseUrl).hostname.split('.')[0]}-auth-token`,
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      });
    } catch (err) {
      console.error('Failed to create browser Supabase client:', err);
    }
  }
  return supabaseClientInstance;
}

export const supabase = getBrowserSupabaseClient();

