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

    const body = await request.json() as { requestId?: string }
    if (!body.requestId) throw new Error('Signature request ID is required.')

    const { data: profile, error: profileError } = await supabase
      .from('ops_employee_profiles')
      .select('id, name, email')
      .eq('auth_user_id', auth.user.id)
      .eq('active', true)
      .maybeSingle()
    if (profileError) throw profileError
    if (!profile) throw Object.assign(new Error('Registered employee account required.'), { status: 403 })

    const { data: signer, error: signerError } = await supabase
      .from('legal_signature_signers')
      .select('id, provider_recipient_id, signing_order, status')
      .eq('request_id', body.requestId)
      .eq('employee_profile_id', profile.id)
      .maybeSingle()
    if (signerError) throw signerError
    if (!signer) throw Object.assign(new Error('This employee is not assigned to the signature request.'), { status: 403 })
    if (!['sent', 'viewed'].includes(signer.status)) {
      throw new Error(`Signing is not available while status is ${signer.status}.`)
    }
    const { data: earlierSigners, error: earlierError } = await supabase
      .from('legal_signature_signers')
      .select('status')
      .eq('request_id', body.requestId)
      .lt('signing_order', signer.signing_order)
    if (earlierError) throw earlierError
    if (earlierSigners.some((earlier) => earlier.status !== 'signed')) {
      throw Object.assign(new Error('An earlier signer must complete signing first.'), { status: 403 })
    }

    const { data: signatureRequest, error: requestError } = await supabase
      .from('legal_signature_requests')
      .select('provider_envelope_id')
      .eq('id', body.requestId)
      .maybeSingle()
    if (requestError) throw requestError
    if (!signatureRequest?.provider_envelope_id) {
      throw new Error('DocuSign envelope is not available.')
    }

    const docusign = await docusignJwtAccessToken()
    const response = await fetch(
      `${docusignApiBase(docusign.apiBase, docusign.accountId)}/envelopes/${signatureRequest.provider_envelope_id}/views/recipient`,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${docusign.accessToken}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          userName: profile.name,
          email: profile.email,
          recipientId: signer.provider_recipient_id,
          clientUserId: profile.id,
          authenticationMethod: 'login',
          returnUrl: `${Deno.env.get('OPS_HUB_APP_URL')?.replace(/\/$/, '')}/legal/signatures?requestId=${encodeURIComponent(body.requestId)}`,
        }),
      },
    )
    if (!response.ok) {
      throw new Error(`Unable to create the DocuSign signing view (${response.status}).`)
    }
    const payload = await response.json() as { url: string }

    await supabase
      .from('legal_signature_signers')
      .update({ status: 'viewed', provider_status: 'viewed' })
      .eq('id', signer.id)

    return new Response(JSON.stringify({
      url: payload.url,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    }), {
      status: 200,
      headers: { ...corsHeaders, 'content-type': 'application/json' },
    })
  } catch (error) {
    const status =
      error instanceof Error && 'status' in error
        ? Number((error as Error & { status?: number }).status ?? 500)
        : 500
    return new Response(JSON.stringify({
      error: error instanceof Error ? error.message : 'Unable to open signing.',
    }), {
      status,
      headers: { ...corsHeaders, 'content-type': 'application/json' },
    })
  }
})
