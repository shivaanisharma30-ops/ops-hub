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
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!supabaseUrl || !serviceRoleKey) {
      throw new Error('Supabase service configuration is missing.')
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey)
    const authorization = request.headers.get('authorization') ?? ''
    const token = authorization.replace(/^Bearer\s+/i, '')
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token)
    if (authError || !user) {
      throw Object.assign(new Error('Authentication required.'), { status: 401 })
    }
    const { data: actorProfile, error: actorError } = await supabase
      .from('ops_employee_profiles')
      .select('department, active')
      .eq('auth_user_id', user.id)
      .maybeSingle()
    if (actorError) throw actorError
    const role = user.app_metadata?.role
    if (
      role !== 'admin' &&
      role !== 'legal' &&
      !(actorProfile?.active && actorProfile.department === 'Legal')
    ) {
      throw Object.assign(new Error('Only Legal employees can create signature requests.'), { status: 403 })
    }

    const body = await request.json() as {
      contractId?: string
      contractOwnerEmployeeId?: string
      originalDocumentPath?: string
      signatories?: Array<{ employeeId: string; order: number }>
    }
    if (
      !body.contractId ||
      !body.contractOwnerEmployeeId ||
      !body.originalDocumentPath ||
      !body.signatories?.length
    ) {
      throw new Error('Contract, owner, original document, and signatories are required.')
    }
    if (!body.originalDocumentPath.startsWith(`${body.contractId}/`)) {
      throw new Error('Original document path is invalid for this contract.')
    }
    if (
      new Set(body.signatories.map((signer) => signer.employeeId)).size !== body.signatories.length ||
      new Set(body.signatories.map((signer) => signer.order)).size !== body.signatories.length ||
      body.signatories.some((signer) => !Number.isInteger(signer.order) || signer.order < 1)
    ) {
      throw new Error('Signatories must be unique and have a unique sequential order.')
    }

    const profiles = await supabase
      .from('ops_employee_profiles')
      .select('id, employee_id, name, email, active, auth_user_id')
      .in('employee_id', body.signatories.map((signer) => signer.employeeId))
    if (profiles.error) throw profiles.error
    if (profiles.data?.length !== body.signatories.length) {
      throw new Error('Every signatory must be an active registered employee.')
    }
    if (profiles.data.some((profile) => !profile.active)) {
      throw new Error('Inactive employees cannot sign.')
    }
    if (profiles.data.some((profile) => !profile.auth_user_id)) {
      throw new Error('Every signer must be linked to an authenticated employee account.')
    }
    const ownerProfile = await supabase
      .from('ops_employee_profiles')
      .select('id, auth_user_id, active')
      .eq('employee_id', body.contractOwnerEmployeeId)
      .eq('active', true)
      .maybeSingle()
    if (ownerProfile.error) throw ownerProfile.error
    if (!ownerProfile.data?.auth_user_id) {
      throw new Error('Contract owner must be linked to an active authenticated employee profile.')
    }

    const { data: requestRow, error: requestError } = await supabase
      .from('legal_signature_requests')
      .insert({
        contract_id: body.contractId,
        original_document_path: body.originalDocumentPath,
        provider: 'docusign',
        status: 'draft',
        requested_by: user.id,
        contract_owner: ownerProfile.data.auth_user_id,
      })
      .select()
      .single()
    if (requestError) throw requestError

    const profileByEmployeeId = new Map(
      profiles.data.map((profile) => [profile.employee_id, profile]),
    )
    const signerRows = body.signatories.map((signer) => {
      const profile = profileByEmployeeId.get(signer.employeeId)!
      return {
        request_id: requestRow.id,
        employee_profile_id: profile.id,
        employee_id: profile.employee_id,
        signing_order: signer.order,
        status: 'pending',
      }
    })
    const { error: signerError } = await supabase
      .from('legal_signature_signers')
      .insert(signerRows)
    if (signerError) throw signerError

    const doc = await supabase.storage
      .from('contract-originals')
      .download(body.originalDocumentPath)
    if (doc.error) throw doc.error
    if (doc.data.size > 30 * 1024 * 1024) {
      throw new Error('The original contract PDF exceeds the 30 MB signing limit.')
    }
    const pdfBytes = new Uint8Array(await doc.data.arrayBuffer())
    if (
      pdfBytes.length < 5 ||
      new TextDecoder().decode(pdfBytes.slice(0, 5)) !== '%PDF-'
    ) {
      throw new Error('The uploaded original is not a valid PDF.')
    }

    let binary = ''
    pdfBytes.forEach((byte) => {
      binary += String.fromCharCode(byte)
    })
    const pdfBase64 = btoa(binary)

    const docusign = await docusignJwtAccessToken()
    const envelopeResponse = await fetch(
      `${docusignApiBase(docusign.apiBase, docusign.accountId)}/envelopes`,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${docusign.accessToken}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          emailSubject: `Signature required: contract ${body.contractId}`,
          status: 'created',
          documents: [{
            documentBase64: pdfBase64,
            name: 'Contract.pdf',
            fileExtension: 'pdf',
            documentId: '1',
          }],
          recipients: {
            signers: body.signatories
              .slice()
              .sort((a, b) => a.order - b.order)
              .map((signer, index) => {
                const profile = profileByEmployeeId.get(signer.employeeId)!
                return {
                  name: profile.name,
                  email: profile.email,
                  recipientId: String(index + 1),
                  routingOrder: String(signer.order),
                  clientUserId: profile.id,
                }
              }),
          },
        }),
      },
    )
    if (!envelopeResponse.ok) {
      throw new Error(`DocuSign envelope creation failed (${envelopeResponse.status}).`)
    }
    const envelope = await envelopeResponse.json() as { envelopeId: string }

    const { error: updateError } = await supabase
      .from('legal_signature_requests')
      .update({
        provider_envelope_id: envelope.envelopeId,
        status: 'draft',
      })
      .eq('id', requestRow.id)
    if (updateError) throw updateError

    for (const [index, signer] of body.signatories
      .slice()
      .sort((a, b) => a.order - b.order)
      .entries()) {
      const { error: updateSignerError } = await supabase
        .from('legal_signature_signers')
        .update({ provider_recipient_id: String(index + 1) })
        .eq('request_id', requestRow.id)
        .eq('employee_profile_id', profileByEmployeeId.get(signer.employeeId)?.id)
      if (updateSignerError) throw updateSignerError
    }

    const { error: auditError } = await supabase
      .from('legal_audit_events')
      .insert({
        contract_id: body.contractId,
        request_id: requestRow.id,
        actor_id: user.id,
        action: 'signature_request_sent',
        detail: {
          provider: 'docusign',
          envelopeId: envelope.envelopeId,
          signerCount: body.signatories.length,
        },
      })
    if (auditError) throw auditError

    const senderViewResponse = await fetch(
      `${docusignApiBase(docusign.apiBase, docusign.accountId)}/envelopes/${envelope.envelopeId}/views/sender`,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${docusign.accessToken}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          returnUrl: `${Deno.env.get('OPS_HUB_APP_URL')?.replace(/\/$/, '')}/legal/contracts/${encodeURIComponent(body.contractId)}`,
        }),
      },
    )
    if (!senderViewResponse.ok) {
      throw new Error(`Unable to open DocuSign sender view (${senderViewResponse.status}).`)
    }
    const senderView = await senderViewResponse.json() as { url: string }

    return new Response(JSON.stringify({
      requestId: requestRow.id,
      providerEnvelopeId: envelope.envelopeId,
      senderViewUrl: senderView.url,
      status: 'draft',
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
      error: error instanceof Error ? error.message : 'Signature request failed.',
    }), {
      status,
      headers: { ...corsHeaders, 'content-type': 'application/json' },
    })
  }
})
