import { createClient } from 'npm:@supabase/supabase-js@2'
import { addDashboardNotification, sendSignatureEmail } from '../_shared/notifications.ts'
import { corsHeaders } from '../_shared/cors.ts'
import { docusignApiBase, docusignJwtAccessToken } from '../_shared/docusign.ts'

async function verifySignature(body: string, signatures: string[]) {
  const secret = Deno.env.get('DOCUSIGN_WEBHOOK_SECRET')
  if (!secret) throw new Error('DOCUSIGN_WEBHOOK_SECRET is not configured.')
  if (signatures.length === 0) throw new Error('Missing DocuSign webhook signature.')
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body))
  const expected = btoa(String.fromCharCode(...new Uint8Array(mac)))
  if (!signatures.includes(expected)) throw new Error('Invalid DocuSign webhook signature.')
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'content-type': 'application/json' },
  })
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405)

  try {
    const rawBody = await request.text()
    await verifySignature(
      rawBody,
      [1, 2, 3, 4, 5]
        .map((index) => request.headers.get(`x-docusign-signature-${index}`))
        .filter((value): value is string => !!value),
    )
    const payload = JSON.parse(rawBody) as {
      envelopeId?: string
      data?: {
        envelopeId?: string
        envelopeSummary?: { envelopeId?: string }
      }
    }
    const envelopeId =
      payload.envelopeId ??
      payload.data?.envelopeId ??
      payload.data?.envelopeSummary?.envelopeId
    if (!envelopeId) throw new Error('Webhook did not include an envelope ID.')

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )
    const { data: signatureRequest, error: requestError } = await supabase
      .from('legal_signature_requests')
      .select('*')
      .eq('provider_envelope_id', envelopeId)
      .maybeSingle()
    if (requestError) throw requestError
    if (!signatureRequest) throw new Error('Unknown DocuSign envelope.')

    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(rawBody))
    const eventId = [...new Uint8Array(digest)]
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')
    const { error: eventError } = await supabase
      .from('legal_signature_events')
      .upsert({
        request_id: signatureRequest.id,
        provider_event_id: eventId,
        event_type: 'webhook_received',
        provider_payload: { envelopeId },
      }, { onConflict: 'provider_event_id', ignoreDuplicates: true })
    if (eventError) throw eventError

    const docusign = await docusignJwtAccessToken()
    const apiBase = docusignApiBase(docusign.apiBase, docusign.accountId)
    const envelopeResponse = await fetch(`${apiBase}/envelopes/${envelopeId}`, {
      headers: { authorization: `Bearer ${docusign.accessToken}` },
    })
    if (!envelopeResponse.ok) {
      throw new Error(`Unable to retrieve DocuSign envelope status (${envelopeResponse.status}).`)
    }
    const envelope = await envelopeResponse.json() as { status?: string }
    const recipientsResponse = await fetch(`${apiBase}/envelopes/${envelopeId}/recipients`, {
      headers: { authorization: `Bearer ${docusign.accessToken}` },
    })
    if (!recipientsResponse.ok) {
      throw new Error(`Unable to retrieve DocuSign recipient status (${recipientsResponse.status}).`)
    }
    const recipients = await recipientsResponse.json() as {
      signers?: Array<{
        recipientId?: string
        status?: string
        signedDateTime?: string
        declinedDateTime?: string
      }>
    }

    const normalizeSignerStatus = (status: string | undefined) => {
      switch (status?.toLowerCase()) {
        case 'completed': return 'signed'
        case 'declined': return 'declined'
        case 'sent': return 'sent'
        case 'delivered': return 'viewed'
        case 'voided': return 'voided'
        default: return null
      }
    }
    for (const signer of recipients.signers ?? []) {
      const status = normalizeSignerStatus(signer.status)
      if (!status || !signer.recipientId) continue
      const { error } = await supabase
        .from('legal_signature_signers')
        .update({
          status,
          provider_status: signer.status ?? null,
          signed_at: status === 'signed'
            ? signer.signedDateTime ?? new Date().toISOString()
            : null,
          declined_at: status === 'declined'
            ? signer.declinedDateTime ?? new Date().toISOString()
            : null,
          updated_at: new Date().toISOString(),
        })
        .eq('request_id', signatureRequest.id)
        .eq('provider_recipient_id', signer.recipientId)
      if (error) throw error
    }

    const providerStatus = (envelope.status ?? '').toLowerCase()
    const requestStatus =
      providerStatus === 'completed' ? 'completed'
        : providerStatus === 'declined' ? 'declined'
          : providerStatus === 'voided' ? 'voided'
            : providerStatus === 'delivered' ? 'viewed'
              : providerStatus === 'sent' ? 'sent'
                : 'draft'
    const { error: statusError } = await supabase
      .from('legal_signature_requests')
      .update({
        status: requestStatus,
        updated_at: new Date().toISOString(),
        sent_at: requestStatus === 'sent' && !signatureRequest.sent_at
          ? new Date().toISOString()
          : signatureRequest.sent_at,
        completed_at: requestStatus === 'completed'
          ? signatureRequest.completed_at ?? new Date().toISOString()
          : null,
      })
      .eq('id', signatureRequest.id)
    if (statusError) throw statusError

    if (requestStatus === 'sent' || requestStatus === 'viewed' || requestStatus === 'completed') {
      const { data: signerRows, error: signerRowsError } = await supabase
        .from('legal_signature_signers')
        .select('employee_profile_id')
        .eq('request_id', signatureRequest.id)
    if (signerRowsError) throw signerRowsError
      const { data: profiles, error: profilesError } = await supabase
        .from('ops_employee_profiles')
        .select('auth_user_id, email')
        .in('id', signerRows.map((row) => row.employee_profile_id))
      if (profilesError) throw profilesError
      for (const profile of profiles) {
        if (!profile.auth_user_id || !profile.email) continue
        await addDashboardNotification(supabase, {
          requestId: signatureRequest.id,
          userId: profile.auth_user_id,
          kind: 'signature_required',
        })
        try {
          await sendSignatureEmail(supabase, {
            requestId: signatureRequest.id,
            userId: profile.auth_user_id,
            employeeEmail: profile.email,
            kind: 'signature_required',
            contractId: signatureRequest.contract_id,
          })
        } catch (error) {
          console.error('Could not deliver signer email notification', error)
        }
      }
    }

    if (requestStatus === 'completed') {
      const { data: signers, error: signersError } = await supabase
        .from('legal_signature_signers')
        .select('status')
        .eq('request_id', signatureRequest.id)
      if (signersError) throw signersError
      if (!signers.length || signers.some((signer) => signer.status !== 'signed')) {
        throw new Error('DocuSign envelope completed but not all internal signers are verified as signed.')
      }

      const { data: existingDocuments, error: documentCheckError } = await supabase
        .from('legal_signature_documents')
        .select('id')
        .eq('request_id', signatureRequest.id)
        .maybeSingle()
      if (documentCheckError) throw documentCheckError
      if (!existingDocuments) {
        const [signedResponse, evidenceResponse] = await Promise.all([
          fetch(`${apiBase}/envelopes/${envelopeId}/documents/combined`, {
            headers: { authorization: `Bearer ${docusign.accessToken}` },
          }),
          fetch(`${apiBase}/envelopes/${envelopeId}/documents/certificate`, {
            headers: { authorization: `Bearer ${docusign.accessToken}` },
          }),
        ])
        if (!signedResponse.ok || !evidenceResponse.ok) {
          throw new Error('Completed document or signing evidence could not be downloaded.')
        }
        const signedBytes = new Uint8Array(await signedResponse.arrayBuffer())
        const evidenceBytes = new Uint8Array(await evidenceResponse.arrayBuffer())
        const signedPath = `${signatureRequest.id}/signed-combined.pdf`
        const evidencePath = `${signatureRequest.id}/signing-certificate.pdf`
        const signedUpload = await supabase.storage
          .from('contract-signed')
          .upload(signedPath, signedBytes, {
            contentType: 'application/pdf',
            upsert: true,
          })
        if (signedUpload.error) throw signedUpload.error
        const evidenceUpload = await supabase.storage
          .from('contract-evidence')
          .upload(evidencePath, evidenceBytes, {
            contentType: 'application/pdf',
            upsert: true,
          })
        if (evidenceUpload.error) throw evidenceUpload.error

        const hashBuffer = await crypto.subtle.digest('SHA-256', signedBytes)
        const sha256 = [...new Uint8Array(hashBuffer)]
          .map((byte) => byte.toString(16).padStart(2, '0'))
          .join('')
        const { error: saveDocumentsError } = await supabase
          .from('legal_signature_documents')
          .upsert({
            request_id: signatureRequest.id,
            signed_document_path: signedPath,
            evidence_document_path: evidencePath,
            sha256,
            stored_at: new Date().toISOString(),
          })
        if (saveDocumentsError) throw saveDocumentsError
      }

      const notificationRecipients = new Set<string>()
      if (signatureRequest.requested_by) notificationRecipients.add(signatureRequest.requested_by)
      if (signatureRequest.contract_owner) notificationRecipients.add(signatureRequest.contract_owner)
      for (const userId of notificationRecipients) {
        const { data: profile, error: profileError } = await supabase
          .from('ops_employee_profiles')
          .select('email')
          .eq('auth_user_id', userId)
          .maybeSingle()
        if (profileError) throw profileError
        await addDashboardNotification(supabase, {
          requestId: signatureRequest.id,
          userId,
          kind: 'signature_completed',
        })
        if (profile?.email) {
          try {
            await sendSignatureEmail(supabase, {
              requestId: signatureRequest.id,
              userId,
              employeeEmail: profile.email,
              kind: 'signature_completed',
              contractId: signatureRequest.contract_id,
            })
          } catch (error) {
            console.error('Could not deliver completion email notification', error)
          }
        }
      }
    }

    return jsonResponse({ received: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Webhook processing failed.'
    console.error('DocuSign webhook processing failed', error)
    return jsonResponse({ error: message }, message.startsWith('Invalid') ? 401 : 400)
  }
})
