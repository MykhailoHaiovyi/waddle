import { createSupabaseBrowserClient } from '@/lib/supabase/client';

// Single instance shared across all stores. Never call createSupabaseBrowserClient() directly in store files.
export const supabaseBrowser = createSupabaseBrowserClient();
