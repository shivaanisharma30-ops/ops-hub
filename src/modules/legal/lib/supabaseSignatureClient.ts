import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export interface CreateSignatureRequestInput {
  contractId: string
  signatories: Array<{
    employeeId: string
    name: string
    email: string
    order: number
  }>
}

let client: SupabaseClient | null = null

export function signatureBackendConfigured() {
  return Boolean(
    (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() &&
    (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim(),
  )
}

export function getSignatureSupabase() {
  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim()
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim()
  if (!url || !anonKey) {
    throw new Error(
      'Supabase signature integration is not configured. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
    )
  }
  if (!client) {
    client = createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  }
  return client
}

export async function invokeSignatureFunction(
  name:
    | 'create-signature-request'
    | 'get-signing-link'
    | 'get-sender-view'
    | 'void-signature-request',
  body: Record<string, unknown>,
  accessToken: string,
) {
  const { data, error } = await getSignatureSupabase().functions.invoke(name, {
    body,
    headers: { authorization: `Bearer ${accessToken}` },
  })
  if (error) throw new Error(error.message || 'Signature request failed.')
  return data
}
