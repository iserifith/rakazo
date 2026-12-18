import { z } from "zod";

export const stages = ["generated", "interviewing", "hired", "fired"] as const;
export const limits = { name: 100, role: 120, background: 2000, strengths: 2000, blindSpot: 2000 };
export const noteLimit = 3000;
const text = (max: number) => z.string().trim().min(1).max(max);
export const candidateProfile = z.object({
  name: text(limits.name),
  role: text(limits.role),
  background: text(limits.background),
  strengths: text(limits.strengths),
  blindSpot: text(limits.blindSpot),
});
export const noteText = text(noteLimit);
export type Profile = z.infer<typeof candidateProfile>;
export type Stage = (typeof stages)[number];
export type Candidate = Profile & {
  id: string;
  stage: Stage;
  createdAt: number;
  notes: { id: string; body: string; createdAt: number }[];
};

const store = "candidates";
function openBoard(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("rakazo-candidate-board", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(store, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transaction<T>(
  mode: IDBTransactionMode,
  read: (records: IDBObjectStore, done: (value: T) => void, tx: IDBTransaction) => void,
): Promise<T> {
  const db = await openBoard();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode);
      let result: T;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(tx.error ?? new Error("Board transaction aborted"));
      read(
        tx.objectStore(store),
        (value) => {
          result = value;
        },
        tx,
      );
    });
  } finally {
    db.close();
  }
}

export async function listCandidates() {
  const candidates = await transaction<Candidate[]>("readonly", (records, done) => {
    const request = records.getAll();
    request.onsuccess = () => done(request.result);
  });
  return candidates.sort((a, b) => b.createdAt - a.createdAt);
}

export function createCandidate(profile: Profile) {
  const candidate: Candidate = {
    ...candidateProfile.parse(profile),
    id: crypto.randomUUID(),
    createdAt: Date.now(),
    stage: "generated",
    notes: [],
  };
  return transaction<Candidate>("readwrite", (records, done) => {
    records.add(candidate);
    done(candidate);
  });
}

function updateCandidate(id: string, update: (candidate: Candidate) => Candidate) {
  return transaction<Candidate>("readwrite", (records, done, tx) => {
    const request = records.get(id);
    request.onsuccess = () => {
      const current: Candidate | undefined = request.result;
      if (!current) {
        tx.abort();
        return;
      }
      const next = update(current);
      records.put(next);
      done(next);
    };
  });
}

export function moveCandidate(id: string, stage: Stage) {
  return updateCandidate(id, (candidate) => ({ ...candidate, stage }));
}

export function addInterviewNote(id: string, body: string) {
  const note = { id: crypto.randomUUID(), body: noteText.parse(body), createdAt: Date.now() };
  return updateCandidate(id, (candidate) => ({ ...candidate, notes: [note, ...candidate.notes] }));
}
