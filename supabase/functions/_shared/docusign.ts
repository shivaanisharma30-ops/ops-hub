function base64Url(value: ArrayBuffer | Uint8Array) {
  const bytes = value instanceof Uint8Array ? value : new Uint8Array(value)
  let binary = ''
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte)
  })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function textBase64Url(text: string) {
  return base64Url(new TextEncoder().encode(text))
}

function pemToBytes(pem: string) {
  const body = pem
    .replace('-----BEGIN PRIVATE KEY-----', '')
    .replace('-----END PRIVATE KEY-----', '')
    .replace('-----BEGIN RSA PRIVATE KEY-----', '')
    .replace('-----END RSA PRIVATE KEY-----', '')
    .replace(/\s/g, '')
  const binary = atob(body)
  return Uint8Array.from(binary, (character) => character.charCodeAt(0))
}

export async function docusignJwtAccessToken() {
  const integrationKey = Deno.env.get('DOCUSIGN_INTEGRATION_KEY')
  const userId = Deno.env.get('DOCUSIGN_USER_ID')
  const accountId = Deno.env.get('DOCUSIGN_ACCOUNT_ID')
  const privateKey = Deno.env.get('DOCUSIGN_RSA_PRIVATE_KEY')
  const authorizationServer = Deno.env.get('DOCUSIGN_AUTH_SERVER')
  const apiBase = Deno.env.get('DOCUSIGN_API_BASE')
  if (!integrationKey || !userId || !accountId || !privateKey || !authorizationServer || !apiBase) {
    throw new Error(
      'DocuSign is not configured. Set DOCUSIGN_INTEGRATION_KEY, DOCUSIGN_USER_ID, DOCUSIGN_ACCOUNT_ID, DOCUSIGN_RSA_PRIVATE_KEY, DOCUSIGN_AUTH_SERVER, and DOCUSIGN_API_BASE.',
    )
  }

  const now = Math.floor(Date.now() / 1000)
  const header = textBase64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const claims = textBase64Url(JSON.stringify({
    iss: integrationKey,
    sub: userId,
    aud: authorizationServer,
    iat: now,
    exp: now + 3600,
    scope: 'signature',
  }))
  const input = `${header}.${claims}`
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToBytes(privateKey),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(input),
  )
  const assertion = `${input}.${base64Url(signature)}`

  const response = await fetch(`https://${authorizationServer}/oauth/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  })
  if (!response.ok) {
    throw new Error(`DocuSign authentication failed (${response.status}).`)
  }
  const payload = await response.json() as { access_token: string }
  return {
    accessToken: payload.access_token,
    accountId,
    apiBase,
  }
}

export function docusignApiBase(apiBase: string, accountId: string) {
  return `${apiBase.replace(/\/$/, '')}/restapi/v2.1/accounts/${accountId}`
}
