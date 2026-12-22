import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from '../_shared/cors.ts'
import { docusignApiBase, docusignJwtAccessToken } from '../_shared/docusign.ts'

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'content-type': 'application/json' },
    })
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )
    const token = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data: auth, error: authError } = await supabase.auth.getUser(token)
    if (authError || !auth.user) {
      throw Object.assign(new Error('Authentication required.'), { status: 401 })
    }
    const { data: profile, error: profileError } = await supabase
      .from('ops_employee_profiles')
      .select('department, active')
      .eq('auth_user_id', auth.user.id)
      .maybeSingle()
    if (profileError) throw profileError
    if (
      !profile?.active ||
      (auth.user.app_metadata?.role !== 'admin' &&
        auth.user.app_metadata?.role !== 'legal' &&
        profile.department !== 'Legal')
    ) {
      throw Object.assign(new Error('Only Legal employees can configure signature requests.'), { status: 403 })
    }
    const body = await request.json() as { requestId?: string }
    if (!body.requestId) throw new Error('Signature request ID is required.')
    const { data: signatureRequest, error: requestError } = await supabase
      .from('legal_signature_requests')
      .select('id, provider_envelope_id, status')
      .eq('id', body.requestId)
      .maybeSingle()
    if (requestError) throw requestError
    if (
      !signatureRequest?.provider_envelope_id ||
      signatureRequest.status !== 'draft'
    ) {
      throw new Error('Only a prepared draft envelope can be configured by Legal.')
    }

    const docusign = await docusignJwtAccessToken()
    const response = await fetch(
      `${docusignApiBase(docusign.apiBase, docusign.accountId)}/envelopes/${signatureRequest.provider_envelope_id}/views/sender`,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${docusign.accessToken}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          returnUrl: `${Deno.env.get('OPS_HUB_APP_URL')?.replace(/\/$/, '')}/legal/contracts`,
        }),
      },
    )
    if (!response.ok) {
      throw new Error(`Unable to open the DocuSign sender view (${response.status}).`)
    }
    const payload = await response.json() as { url: string }
    return new Response(JSON.stringify({ url: payload.url }), {
      status: 200,
      headers: { ...corsHeaders, 'content-type': 'application/json' },
    })
  } catch (error) {
    const status =
      error instanceof Error && 'status' in error
        ? Number((error as Error & { status?: number }).status ?? 500)
        : 500
    return new Response(JSON.stringify({
      error: error instanceof Error ? error.message : 'Unable to open DocuSign sender view.',
    }), {
      status,
      headers: { ...corsHeaders, 'content-type': 'application/json' },
    })
  }
})
