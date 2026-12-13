import { db } from '../firebase';
import { 
  collection, 
  doc, 
  getDocs, 
  updateDoc, 
  deleteDoc, 
  addDoc, 
  serverTimestamp, 
  query, 
  where 
} from 'firebase/firestore';

export const adminService = {
  // User Management
  async getAllUsers() {
    const snap = await getDocs(collection(db, 'users'));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  async toggleUserStatus(userId: string, currentStatus: boolean) {
    await updateDoc(doc(db, 'users', userId), {
      suspended: !currentStatus,
      updatedAt: serverTimestamp()
    });
  },

  async deleteUser(userId: string) {
    // Note: In production, you'd also need to delete their properties/payments/etc.
    await deleteDoc(doc(db, 'users', userId));
  },

  // Property Moderation
  async moderateProperty(propertyId: string, status: 'approved' | 'rejected' | 'pending') {
    await updateDoc(doc(db, 'properties', propertyId), {
      moderationStatus: status,
      updatedAt: serverTimestamp()
    });
  },

  // Payments
  async getAllPayments() {
    const snap = await getDocs(collection(db, 'payments'));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  // Reports & Complaints
  async getAllReports() {
    const snap = await getDocs(collection(db, 'reports'));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  async handleReportAction(reportId: string, action: string) {
    await updateDoc(doc(db, 'reports', reportId), {
      status: 'resolved',
      adminAction: action,
      updatedAt: serverTimestamp()
    });
  },

  // Notifications
  async sendAnnouncement(title: string, body: string, audience: 'all' | 'owners' | 'tenants') {
    // Send to notifications collection
    await addDoc(collection(db, 'notifications'), {
      userId: 'global',
      audience,
      title,
      body,
      type: 'system',
      read: false,
      createdAt: serverTimestamp()
    });
  }
};
