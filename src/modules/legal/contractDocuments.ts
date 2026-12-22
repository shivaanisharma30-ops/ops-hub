const DATABASE_NAME = 'opshub:legal.contractDocuments'
const STORE_NAME = 'documents'

interface StoredDocument {
  contractId: string
  name: string
  file: Blob
}

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME, { keyPath: 'contractId' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Unable to open document storage'))
  })
}

function runTransaction<T>(
  mode: IDBTransactionMode,
  requestFor: (store: IDBObjectStore) => IDBRequest<T>,
) {
  return openDatabase().then(
    (database) =>
      new Promise<T>((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, mode)
        const request = requestFor(transaction.objectStore(STORE_NAME))
        let result: T
        request.onsuccess = () => {
          result = request.result
        }
        request.onerror = () => reject(request.error ?? new Error('Document storage request failed'))
        transaction.oncomplete = () => {
          database.close()
          resolve(result)
        }
        transaction.onabort = () => {
          database.close()
          reject(transaction.error ?? new Error('Document storage transaction failed'))
        }
        transaction.onerror = () => {
          database.close()
          reject(transaction.error ?? new Error('Document storage transaction failed'))
        }
      }),
  )
}

export function listContractDocumentIds() {
  return runTransaction('readonly', (store) => store.getAllKeys()).then((keys) =>
    keys.filter((key): key is string => typeof key === 'string'),
  )
}

export function getContractDocument(contractId: string) {
  return runTransaction<StoredDocument | undefined>('readonly', (store) => store.get(contractId))
}

export function saveContractDocument(contractId: string, file: File) {
  const document: StoredDocument = {
    contractId,
    name: file.name,
    file: file.slice(0, file.size, 'application/pdf'),
  }
  return runTransaction('readwrite', (store) => store.put(document))
}

export function deleteContractDocument(contractId: string) {
  return runTransaction('readwrite', (store) => store.delete(contractId))
}
