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
    const body = await request.json() as { requestId?: string; reason?: string }
    if (!body.requestId) throw new Error('Signature request ID is required.')

    const { data: profile, error: profileError } = await supabase
      .from('ops_employee_profiles')
      .select('department')
      .eq('auth_user_id', auth.user.id)
      .eq('active', true)
      .maybeSingle()
    if (profileError) throw profileError
    const metadataRole = auth.user.app_metadata?.role
    if (metadataRole !== 'admin' && metadataRole !== 'legal' && profile?.department !== 'Legal') {
      throw Object.assign(new Error('Only Legal or an administrator can void a signature request.'), { status: 403 })
    }

    const { data: signatureRequest, error: requestError } = await supabase
      .from('legal_signature_requests')
      .select('*')
      .eq('id', body.requestId)
      .maybeSingle()
    if (requestError) throw requestError
    if (!signatureRequest?.provider_envelope_id) {
      throw new Error('DocuSign envelope was not created.')
    }

    const docusign = await docusignJwtAccessToken()
    const response = await fetch(
      `${docusignApiBase(docusign.apiBase, docusign.accountId)}/envelopes/${signatureRequest.provider_envelope_id}`,
      {
        method: 'PUT',
        headers: {
          authorization: `Bearer ${docusign.accessToken}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          status: 'voided',
          voidedReason: body.reason?.trim() || 'Voided by Legal',
        }),
      },
    )
    if (!response.ok) {
      throw new Error(`DocuSign void failed (${response.status}).`)
    }

    await supabase
      .from('legal_signature_requests')
      .update({ status: 'voided', updated_at: new Date().toISOString() })
      .eq('id', body.requestId)
    await supabase
      .from('legal_signature_signers')
      .update({ status: 'voided', provider_status: 'voided' })
      .eq('request_id', body.requestId)
    await supabase
      .from('legal_audit_events')
      .insert({
        contract_id: signatureRequest.contract_id,
        request_id: body.requestId,
        actor_id: auth.user.id,
        action: 'signature_request_voided',
        detail: { reason: body.reason?.trim() || 'Voided by Legal' },
      })

    return new Response(JSON.stringify({ status: 'voided' }), {
      status: 200,
      headers: { ...corsHeaders, 'content-type': 'application/json' },
    })
  } catch (error) {
    const status =
      error instanceof Error && 'status' in error
        ? Number((error as Error & { status?: number }).status ?? 500)
        : 500
    return new Response(JSON.stringify({
      error: error instanceof Error ? error.message : 'Unable to void signature request.',
    }), {
      status,
      headers: { ...corsHeaders, 'content-type': 'application/json' },
    })
  }
})
