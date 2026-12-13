import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  AgreementDocument,
  AgreementStatus,
  AgreementType,
  LeaseAgreementFormData,
  RentalAgreementFormData
} from '../types/agreements';
import { notificationService } from './notificationService';

export const agreementService = {
  subscribeOwnerAgreements(ownerId: string, callback: (docs: AgreementDocument[]) => void) {
    const q = query(collection(db, 'agreement_documents'), where('ownerId', '==', ownerId));
    return onSnapshot(q, snap => {
      const list: AgreementDocument[] = [];
      snap.forEach(d => list.push({ id: d.id, ...(d.data() as Omit<AgreementDocument, 'id'>) }));
      list.sort((a, b) => {
        const aMs = (a.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        const bMs = (b.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        return bMs - aMs;
      });
      callback(list);
    });
  },

  subscribeTenantAgreements(tenantId: string, callback: (docs: AgreementDocument[]) => void) {
    const q = query(collection(db, 'agreement_documents'), where('tenantId', '==', tenantId));
    return onSnapshot(q, snap => {
      const list: AgreementDocument[] = [];
      snap.forEach(d => list.push({ id: d.id, ...(d.data() as Omit<AgreementDocument, 'id'>) }));
      list.sort((a, b) => {
        const aMs = (a.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        const bMs = (b.updatedAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
        return bMs - aMs;
      });
      callback(list);
    });
  },

  async createAgreement(params: {
    type: AgreementType;
    ownerId: string;
    propertyId: string | null;
    propertyTitle: string;
    rentalData?: RentalAgreementFormData;
    leaseData?: LeaseAgreementFormData;
  }) {
    const ref = await addDoc(collection(db, 'agreement_documents'), {
      type: params.type,
      ownerId: params.ownerId,
      tenantId: null,
      propertyId: params.propertyId,
      propertyTitle: params.propertyTitle,
      status: 'owner_draft' as AgreementStatus,
      rentalData: params.rentalData ?? null,
      leaseData: params.leaseData ?? null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    return ref.id;
  },

  async updateAgreement(
    id: string,
    patch: Partial<{
      rentalData: RentalAgreementFormData;
      leaseData: LeaseAgreementFormData;
      status: AgreementStatus;
      tenantId: string;
      tenantEmail: string;
      sentAt: unknown;
      completedAt: unknown;
    }>
  ) {
    await updateDoc(doc(db, 'agreement_documents', id), {
      ...patch,
      updatedAt: serverTimestamp()
    });
  },

  async sendToTenant(
    id: string,
    tenantId: string,
    tenantEmail?: string
  ) {
    await updateDoc(doc(db, 'agreement_documents', id), {
      tenantId,
      tenantEmail: tenantEmail ?? '',
      status: 'pending_tenant',
      sentAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    await notificationService.notify({
      userId: tenantId,
      title: 'Agreement awaiting your details',
      body: 'Your landlord has sent a rental/lease agreement for you to complete and sign.',
      type: 'system',
      link: '/dashboard'
    });
  },

  async markCompleted(id: string) {
    await updateDoc(doc(db, 'agreement_documents', id), {
      status: 'completed',
      completedAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }
};
