// ✅ supabaseClient.js - Versione sicura contro duplicati
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

if (!window._supabaseClient) {
  window._supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false },
    global: { headers: { 'X-Client-Info': 'wedding-gallery-mvp' } }
  });
}

export const supabase = window._supabaseClient;