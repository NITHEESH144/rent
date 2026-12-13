import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  serverTimestamp,
  updateDoc,
  deleteDoc,
  doc,
  addDoc
} from 'firebase/firestore';
import { db } from '../firebase';
import { RentalRequest } from '../types';

export const requestService = {
  // Listen to owner requests
  subscribeToOwnerRequests: (ownerId: string, callback: (requests: RentalRequest[]) => void) => {
    const q = query(collection(db, 'rental_requests'), where('ownerId', '==', ownerId));
    return onSnapshot(q, (snap) => {
      const list: RentalRequest[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() } as RentalRequest));
      callback(list);
    });
  },

  // Listen to tenant requests
  subscribeToTenantRequests: (tenantId: string, callback: (requests: RentalRequest[]) => void) => {
    const q = query(collection(db, 'rental_requests'), where('tenantId', '==', tenantId));
    return onSnapshot(q, (snap) => {
      const list: RentalRequest[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() } as RentalRequest));
      callback(list);
    });
  },

  // Update request status
  updateRequestStatus: async (requestId: string, status: 'accepted' | 'rejected') => {
    return await updateDoc(doc(db, 'rental_requests', requestId), {
      status,
      updatedAt: serverTimestamp()
    });
  },

  // Create rental request
  createRequest: async (data: Partial<RentalRequest>) => {
    return await addDoc(collection(db, 'rental_requests'), {
      ...data,
      status: 'pending',
      advanceStatus: 'none',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  },

  deleteRequest: async (requestId: string) => {
    await deleteDoc(doc(db, 'rental_requests', requestId));
  },

  deleteRequests: async (requestIds: string[]) => {
    if (requestIds.length === 0) return;
    const errors: unknown[] = [];
    for (const id of requestIds) {
      try {
        await deleteDoc(doc(db, 'rental_requests', id));
      } catch (err) {
        errors.push(err);
      }
    }
    if (errors.length > 0) {
      const first = errors[0] as { code?: string; message?: string };
      throw new Error(first.code || first.message || 'permission-denied');
    }
  }
};

function normalizedAdvanceStatus(status?: string): string {
  if (!status || status === 'not_started' || status === 'none') return 'none';
  return status;
}

export function canTenantDeleteRequest(req: RentalRequest): boolean {
  const advance = normalizedAdvanceStatus(req.advanceStatus);
  if (advance === 'confirmed') return false;
  if (req.status === 'pending' || req.status === 'rejected') return true;
  if (req.status === 'accepted' && advance !== 'confirmed') return true;
  return false;
}

export function requestCreatedAtMs(req: RentalRequest): number {
  const ts = req.createdAt as { toMillis?: () => number } | undefined;
  if (ts?.toMillis) return ts.toMillis();
  if (typeof ts === 'number') return ts;
  return 0;
}
