import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] ?? character)
}

async function graphAccessToken() {
  const tenantId = Deno.env.get('MS_GRAPH_TENANT_ID')
  const clientId = Deno.env.get('MS_GRAPH_CLIENT_ID')
  const clientSecret = Deno.env.get('MS_GRAPH_CLIENT_SECRET')
  if (!tenantId || !clientId || !clientSecret) {
    throw new Error('Microsoft Graph mail credentials are not configured.')
  }
  const response = await fetch(
    `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        scope: 'https://graph.microsoft.com/.default',
        grant_type: 'client_credentials',
      }),
    },
  )
  if (!response.ok) throw new Error(`Microsoft Graph token request failed (${response.status}).`)
  const payload = await response.json() as { access_token: string }
  return payload.access_token
}

export async function sendSignatureEmail(
  supabase: SupabaseClient,
  input: {
    requestId: string
    userId: string
    employeeEmail: string
    kind: 'signature_required' | 'signature_completed'
    contractId: string
  },
) {
  const { data: existing, error: existingError } = await supabase
    .from('legal_signature_notifications')
    .select('id, status')
    .eq('request_id', input.requestId)
    .eq('user_id', input.userId)
    .eq('kind', input.kind)
    .eq('channel', 'email')
    .maybeSingle()
  if (existingError) throw existingError
  if (existing?.status === 'sent') return

  const { data: notification, error: notificationError } = await supabase
    .from('legal_signature_notifications')
    .upsert({
      request_id: input.requestId,
      user_id: input.userId,
      kind: input.kind,
      channel: 'email',
      status: 'pending',
    }, { onConflict: 'request_id,user_id,kind,channel' })
    .select('id')
    .single()
  if (notificationError) throw notificationError
  if (existing?.status === 'sent') return

  try {
    const sender = Deno.env.get('MS_GRAPH_SENDER_USER_ID')
    if (!sender) throw new Error('MS_GRAPH_SENDER_USER_ID is not configured.')
    const token = await graphAccessToken()
    const appUrl = (Deno.env.get('OPS_HUB_APP_URL') ?? '').replace(/\/$/, '')
    if (!appUrl) throw new Error('OPS_HUB_APP_URL is not configured.')
    const isRequest = input.kind === 'signature_required'
    const subject = isRequest
      ? `Signature required: contract ${input.contractId}`
      : `Contract signed: ${input.contractId}`
    const link = isRequest
      ? `${appUrl}/legal/signatures`
      : `${appUrl}/legal/contracts/${encodeURIComponent(input.contractId)}`
    const message = isRequest
      ? `A contract is awaiting your signature. Sign in to Ops Hub to review it: ${link}`
      : `All internal signatories have completed signing contract ${input.contractId}. View the executed contract in Ops Hub: ${link}`
    const response = await fetch(
      `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(sender)}/sendMail`,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          message: {
            subject,
            body: {
              contentType: 'HTML',
              content: `<p>${escapeHtml(message)}</p>`,
            },
            toRecipients: [{
              emailAddress: { address: input.employeeEmail },
            }],
          },
          saveToSentItems: true,
        }),
      },
    )
    if (!response.ok) throw new Error(`Microsoft Graph email delivery failed (${response.status}).`)
    const { error: updateError } = await supabase
      .from('legal_signature_notifications')
      .update({ status: 'sent', sent_at: new Date().toISOString() })
      .eq('id', notification.id)
    if (updateError) throw updateError
  } catch (error) {
    await supabase
      .from('legal_signature_notifications')
      .update({ status: 'failed' })
      .eq('id', notification.id)
    throw error
  }
}

export async function addDashboardNotification(
  supabase: SupabaseClient,
  input: {
    requestId: string
    userId: string
    kind: 'signature_required' | 'signature_completed'
  },
) {
  const { error } = await supabase
    .from('legal_signature_notifications')
    .upsert({
      request_id: input.requestId,
      user_id: input.userId,
      kind: input.kind,
      channel: 'dashboard',
      status: 'pending',
    }, { onConflict: 'request_id,user_id,kind,channel' })
  if (error) throw error
}
