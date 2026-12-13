import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  serverTimestamp,
  updateDoc,
  deleteDoc,
  doc,
  writeBatch
} from 'firebase/firestore';
import { db } from '../firebase';
import { Payment } from '../types';

export const paymentService = {
  // Listen to owner payments
  subscribeToOwnerPayments: (ownerId: string, callback: (payments: Payment[]) => void) => {
    const q = query(
      collection(db, 'payments'), 
      where('ownerId', '==', ownerId)
    );
    return onSnapshot(q, (snap) => {
      const list: Payment[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() } as Payment));
      callback(list);
    });
  },

  // Listen to tenant payments
  subscribeToTenantPayments: (tenantId: string, callback: (payments: Payment[]) => void) => {
    const q = query(
      collection(db, 'payments'), 
      where('tenantId', '==', tenantId)
    );
    return onSnapshot(q, (snap) => {
      const list: Payment[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() } as Payment));
      callback(list);
    });
  },

  // Mark payment as paid
  confirmPayment: async (paymentId: string, data: Partial<Payment>) => {
    return await updateDoc(doc(db, 'payments', paymentId), {
      ...data,
      status: 'paid',
      paidAt: serverTimestamp()
    });
  },

  // Generate a due payment (e.g., by admin or owner)
  createDuePayment: async (data: Omit<Payment, 'id' | 'createdAt' | 'status'>) => {
    return await addDoc(collection(db, 'payments'), {
      ...data,
      status: 'pending',
      createdAt: serverTimestamp()
    });
  },

  deletePayments: async (paymentIds: string[]) => {
    if (paymentIds.length === 0) return;
    const chunkSize = 450;
    for (let i = 0; i < paymentIds.length; i += chunkSize) {
      const chunk = paymentIds.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      chunk.forEach(id => batch.delete(doc(db, 'payments', id)));
      await batch.commit();
    }
  },

  deletePayment: async (paymentId: string) => {
    await deleteDoc(doc(db, 'payments', paymentId));
  }
};
