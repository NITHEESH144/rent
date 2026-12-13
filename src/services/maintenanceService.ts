import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  serverTimestamp,
  updateDoc,
  doc,
  orderBy
} from 'firebase/firestore';
import { db } from '../firebase';
import { MaintenanceRequest } from '../types';

export const maintenanceService = {
  // Listen to owner maintenance requests
  subscribeToOwnerMaintenance: (ownerId: string, callback: (requests: MaintenanceRequest[]) => void) => {
    const q = query(
      collection(db, 'maintenance_requests'), 
      where('ownerId', '==', ownerId)
    );
    return onSnapshot(q, (snap) => {
      const list: MaintenanceRequest[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() } as MaintenanceRequest));
      callback(list);
    });
  },

  // Listen to tenant maintenance requests
  subscribeToTenantMaintenance: (tenantId: string, callback: (requests: MaintenanceRequest[]) => void) => {
    const q = query(
      collection(db, 'maintenance_requests'), 
      where('tenantId', '==', tenantId)
    );
    return onSnapshot(q, (snap) => {
      const list: MaintenanceRequest[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() } as MaintenanceRequest));
      callback(list);
    });
  },

  // Create new request
  createRequest: async (data: Omit<MaintenanceRequest, 'id' | 'createdAt' | 'updatedAt' | 'status'>) => {
    return await addDoc(collection(db, 'maintenance_requests'), {
      ...data,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  },

  // Update status
  updateStatus: async (requestId: string, status: MaintenanceRequest['status'], ownerNote?: string) => {
    const updateData: any = { status, updatedAt: serverTimestamp() };
    if (ownerNote) updateData.ownerNote = ownerNote;
    return await updateDoc(doc(db, 'maintenance_requests', requestId), updateData);
  }
};
