import { useCallback, useEffect, useState } from 'react'
import { Badge, Button, Card, EmptyState } from '@/components/ui'
import {
  getSignatureSupabase,
  signatureBackendConfigured,
} from '@/modules/legal/lib/supabaseSignatureClient'
import { supabaseSignatureProvider } from '@/modules/legal/lib/providers'

interface SignatureTask {
  id: string
  request_id: string
  employee_profile_id: string
  signing_order: number
  status: 'pending' | 'sent' | 'viewed' | 'signed' | 'declined' | 'voided'
  provider_status: string | null
  request: {
    id: string
    contract_id: string
    status: string
  }
  earlierSignersComplete?: boolean
}

interface DashboardNotification {
  id: string
  kind: string
  status: 'pending' | 'sent' | 'failed'
  created_at: string
}

export default function MySignatures() {
  const [signedIn, setSignedIn] = useState(false)
  const [tasks, setTasks] = useState<SignatureTask[]>([])
  const [notifications, setNotifications] = useState<DashboardNotification[]>([])
  const [loading, setLoading] = useState(false)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!signatureBackendConfigured()) return
    setLoading(true)
    setError('')
    try {
      const supabase = getSignatureSupabase()
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
      if (sessionError) throw sessionError
      if (!sessionData.session) {
        setSignedIn(false)
        setTasks([])
        setNotifications([])
        return
      }
      setSignedIn(true)
      const { data: profile, error: profileError } = await supabase
        .from('ops_employee_profiles')
        .select('id')
        .eq('auth_user_id', sessionData.session.user.id)
        .eq('active', true)
        .maybeSingle()
      if (profileError) throw profileError
      if (!profile) throw new Error('Your work account is not linked to an active employee profile.')
      const { data: signerData, error: signerError } = await supabase
        .from('legal_signature_signers')
        .select('id, request_id, employee_profile_id, signing_order, status, provider_status, request:legal_signature_requests!inner(id, contract_id, status)')
        .order('created_at', { ascending: false })
      if (signerError) throw signerError
      const allSigners = (signerData ?? []) as unknown as SignatureTask[]
      const ownTasks = allSigners
        .filter((task) => task.employee_profile_id === profile.id)
        .map((task) => ({
          ...task,
          earlierSignersComplete: allSigners
            .filter((other) =>
              other.request_id === task.request_id &&
              other.signing_order < task.signing_order,
            )
            .every((other) => other.status === 'signed'),
        }))
      setTasks(ownTasks)

      const { data: notificationData, error: notificationError } = await supabase
        .from('legal_signature_notifications')
        .select('id, kind, status, created_at')
        .order('created_at', { ascending: false })
        .limit(50)
      if (notificationError) throw notificationError
      setNotifications(notificationData ?? [])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load signing tasks.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!signatureBackendConfigured()) return
    const supabase = getSignatureSupabase()
    void load()
    const { data: listener } = supabase.auth.onAuthStateChange(() => {
      void load()
    })
    const refresh = () => void load()
    window.addEventListener('focus', refresh)
    const interval = window.setInterval(refresh, 30000)
    return () => {
      listener.subscription.unsubscribe()
      window.removeEventListener('focus', refresh)
      window.clearInterval(interval)
    }
  }, [load])

  const signIn = async () => {
    setError('')
    try {
      const { error: authError } = await getSignatureSupabase().auth.signInWithOAuth({
        provider: 'azure',
        options: { scopes: 'email', redirectTo: window.location.href },
      })
      if (authError) throw authError
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to connect your work account.')
    }
  }

  const openSigning = async (task: SignatureTask) => {
    setBusyId(task.id)
    setError('')
    try {
      const { data: sessionData, error: sessionError } =
        await getSignatureSupabase().auth.getSession()
      if (sessionError) throw sessionError
      const accessToken = sessionData.session?.access_token
      if (!accessToken) throw new Error('Sign in with your registered work account first.')
      const result = await supabaseSignatureProvider.createSigningLink(
        task.request_id,
        accessToken,
      )
      if (!/^https:\/\//i.test(result.url)) {
        throw new Error('The signature provider did not return a secure signing link.')
      }
      window.location.assign(result.url)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to open the signing session.')
    } finally {
      setBusyId('')
    }
  }

  if (!signatureBackendConfigured()) {
    return (
      <EmptyState
        title="Signature service is not configured"
        description="Ask an administrator to configure the Supabase project and deploy the signature functions."
      />
    )
  }

  return (
    <div className="space-y-6">
      {!signedIn ? (
        <Card title="Connect your work account">
          <p className="mb-4 text-sm text-ink-600">
            Sign in with your registered Ops Hub employee account to view assigned signature requests.
          </p>
          <Button onClick={signIn}>Sign in with Microsoft</Button>
        </Card>
      ) : (
        <Card title="My signature requests">
          {loading && tasks.length === 0 ? (
            <p className="text-sm text-ink-500">Loading assigned requests…</p>
          ) : tasks.length === 0 ? (
            <EmptyState
              title="No signature requests"
              description="Signature requests assigned to your registered employee profile will appear here."
            />
          ) : (
            <div className="space-y-3">
              {tasks.map((task) => {
                const currentTurn =
                  (task.status === 'sent' || task.status === 'viewed') &&
                  task.earlierSignersComplete
                return (
                  <div key={task.id} className="flex flex-col justify-between gap-3 rounded-lg border border-line p-4 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-sm font-semibold text-ink-800">
                        Contract {task.request.contract_id}
                      </p>
                      <p className="mt-1 text-xs text-ink-500">
                        Signing order {task.signing_order}
                        {task.provider_status ? ` · Provider: ${task.provider_status}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={task.status === 'signed' ? 'green' : task.status === 'declined' ? 'red' : task.status === 'voided' ? 'gray' : 'blue'}>
                        {task.status}
                      </Badge>
                      {currentTurn && (
                        <Button
                          size="sm"
                          disabled={!!busyId}
                          onClick={() => openSigning(task)}
                        >
                          {busyId === task.id ? 'Opening…' : 'Review and sign'}
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      )}

      {notifications.length > 0 && (
        <Card title="Signature notifications">
          <div className="space-y-2">
            {notifications.map((notification) => (
              <div key={notification.id} className="flex items-center justify-between gap-3 border-b border-line py-2 last:border-0">
                <div>
                  <p className="text-sm text-ink-700">
                    {notification.kind.replaceAll('_', ' ')}
                  </p>
                  <p className="text-xs text-ink-400">
                    {new Date(notification.created_at).toLocaleString()}
                  </p>
                </div>
                <Badge tone={notification.status === 'sent' ? 'green' : notification.status === 'failed' ? 'red' : 'blue'}>
                  {notification.status}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      )}

      {error && <p role="alert" className="text-sm text-tone-red">{error}</p>}
      {signedIn && (
        <div className="flex justify-end">
          <Button variant="secondary" size="sm" onClick={() => void load()}>
            Refresh status
          </Button>
        </div>
      )}
    </div>
  )
}
