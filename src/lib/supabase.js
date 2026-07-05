import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

// Give every visitor a persistent (anonymous) identity so their memory is keyed
// to a stable user id -- without asking a non-technical person to sign up.
// The session is stored in localStorage by the Supabase client, so it survives
// closing the app. (A future upgrade can link an email for cross-device memory.)
export async function ensureSession() {
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session;
  const { data: signIn, error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
  return signIn.session;
}
