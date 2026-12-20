// Deletes the signed-in person's account. Called from Settings with their own session, and only
// ever deletes that one account. Saved chats and calls never reach the server, so there's
// nothing else to remove here.
import { createClient } from 'npm:@supabase/supabase-js@2';

const url = Deno.env.get('SUPABASE_URL')!;

/** The project's secret key: the new `SUPABASE_SECRET_KEYS`, or the legacy service-role key. */
function secretKey(): string {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (keys) {
    const parsed = JSON.parse(keys) as Record<string, string>;
    const first = parsed.default ?? Object.values(parsed)[0];
    if (first) {
      return first;
    }
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

Deno.serve(async (request) => {
  if (request.method !== 'POST') {
    return json(405, { error: 'method_not_allowed' });
  }
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) {
    return json(401, { error: 'not_signed_in' });
  }

  const admin = createClient(url, secretKey(), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  // The token decides whose account this is, never anything in the request body.
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) {
    return json(401, { error: 'not_signed_in' });
  }

  const deleted = await admin.auth.admin.deleteUser(data.user.id);
  if (deleted.error) {
    return json(500, { error: 'not_deleted' });
  }
  return json(200, { deleted: true });
});
