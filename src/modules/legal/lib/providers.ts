import { uid } from '@/core/utils'
import { useContracts, type Contract, type ContractSignatory } from '@/modules/legal/data'

export interface SignatureProvider {
  send(contract: Contract, signatories: ContractSignatory[]): Promise<{ envelopeId: string }>
  status(envelopeId: string): Promise<ContractSignatory['status']>
  void(envelopeId: string): Promise<void>
}

export interface DocumentStore {
  upload(contractId: string, url: string): Promise<void>
  getUrl(contractId: string): Promise<string | undefined>
}

export interface MetadataSuggestions {
  startDate?: string
  endDate?: string
  renewalDate?: string
  noticePeriodDays?: number
  governingLaw?: string
}

export interface MetadataExtractor {
  extract(text: string): MetadataSuggestions
}

// Typed or drawn signatures are simple electronic signatures; check legal sufficiency per jurisdiction.

const manualEnvelopes = new Map<string, ContractSignatory['status']>()

export const manualSignatureProvider: SignatureProvider = {
  async send(_contract, _signatories) {
    const envelopeId = `manual-${uid()}`
    manualEnvelopes.set(envelopeId, 'pending')
    return { envelopeId }
  },
  async status(envelopeId) {
    const status = manualEnvelopes.get(envelopeId)
    if (!status) throw new Error('Manual signature envelope was not found.')
    return status
  },
  async void(envelopeId) {
    if (!manualEnvelopes.has(envelopeId)) {
      throw new Error('Manual signature envelope was not found.')
    }
    manualEnvelopes.set(envelopeId, 'declined')
  },
}

export const manualDocumentStore: DocumentStore = {
  async upload(contractId, url) {
    let documentUrl: URL
    try {
      documentUrl = new URL(url)
    } catch {
      throw new Error('Enter a valid http or https document URL.')
    }
    if (!['http:', 'https:'].includes(documentUrl.protocol)) {
      throw new Error('Only http and https document URLs are supported.')
    }
    const contract = useContracts.getState().items.find((item) => item.id === contractId)
    if (!contract) throw new Error('Contract was not found.')
    useContracts.getState().update(contractId, { documentUrl: documentUrl.href })
  },
  async getUrl(contractId) {
    const contract = useContracts.getState().items.find((item) => item.id === contractId)
    if (!contract) throw new Error('Contract was not found.')
    return contract.documentUrl
  },
}

function findDate(text: string, expression: RegExp): string | undefined {
  const raw = expression.exec(text)?.[1]?.trim()
  if (!raw) return undefined

  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw)
  const numeric = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(raw)
  const parsed = iso
    ? new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]))
    : numeric
      ? new Date(Number(numeric[3]), Number(numeric[2]) - 1, Number(numeric[1]))
      : new Date(raw)
  if (Number.isNaN(parsed.getTime())) return undefined

  if (iso && (parsed.getFullYear() !== Number(iso[1]) || parsed.getMonth() !== Number(iso[2]) - 1 || parsed.getDate() !== Number(iso[3]))) {
    return undefined
  }
  if (numeric && (parsed.getFullYear() !== Number(numeric[3]) || parsed.getMonth() !== Number(numeric[2]) - 1 || parsed.getDate() !== Number(numeric[1]))) {
    return undefined
  }
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`
}

export const regexMetadataExtractor: MetadataExtractor = {
  extract(text) {
    const datePart = '(\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[/-]\\d{1,2}[/-]\\d{4}|[A-Z][a-z]+\\s+\\d{1,2},?\\s+\\d{4})'
    const startDate = findDate(
      text,
      new RegExp(`\\b(?:effective|commencement|start) date\\b\\s*(?:(?:is|on)\\s+|[:\\-]\\s*)?${datePart}`, 'i'),
    )
    const endDate = findDate(
      text,
      new RegExp(`\\b(?:end|expiry|expiration|expires|expiry date|expiration date)\\b\\s*(?:(?:is|on)\\s+|[:\\-]\\s*)?${datePart}`, 'i'),
    )
    const renewalDate = findDate(
      text,
      new RegExp(`\\b(?:renewal date|renews on|renewal occurs on)\\b\\s*(?:(?:is|on)\\s+|[:\\-]\\s*)?${datePart}`, 'i'),
    )
    const noticeMatch =
      /\b(?:notice period|prior notice|notice)\b[^\d\n]{0,30}(\d{1,4})\s*(days?|weeks?|months?)/i.exec(text)
    const noticePeriodDays = noticeMatch
      ? Number(noticeMatch[1]) *
        (/week/i.test(noticeMatch[2]) ? 7 : /month/i.test(noticeMatch[2]) ? 30 : 1)
      : undefined
    const lawMatch =
      /\b(?:governed by(?: the laws of)?|governing law(?: is)?)\s+([^.;\n]+)/i.exec(text)
    const governingLaw = lawMatch?.[1]?.trim().replace(/[,.]+$/, '').slice(0, 100)

    return {
      startDate,
      endDate,
      renewalDate,
      noticePeriodDays,
      governingLaw: governingLaw || undefined,
    }
  },
}
