const DB_NAME = 'ops-hub-recruitment'
const STORE_NAME = 'candidate-cvs'

// CV bytes are browser-local until a real backend/file service replaces this recruitment-only storage.
const openDatabase = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME)
      }
    }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)
  })

export const storeRecruitmentFile = async (id: string, file: Blob) => {
  const db = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite')
    transaction.objectStore(STORE_NAME).put(file, id)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
  })
  db.close()
}

export const getRecruitmentFile = async (id: string) => {
  const db = await openDatabase()
  const file = await new Promise<Blob | undefined>((resolve, reject) => {
    const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(id)
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result as Blob | undefined)
  })
  db.close()
  return file
}

export const deleteRecruitmentFile = async (id: string) => {
  const db = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite')
    transaction.objectStore(STORE_NAME).delete(id)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
  })
  db.close()
}

export const storeCandidateCv = storeRecruitmentFile
export const getCandidateCv = getRecruitmentFile
export const deleteCandidateCv = deleteRecruitmentFile
