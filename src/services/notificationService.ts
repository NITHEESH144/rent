import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  serverTimestamp,
  updateDoc,
  doc,
  orderBy,
  limit
} from 'firebase/firestore';
import { db } from '../firebase';
import { AppNotification } from '../types';

export const notificationService = {
  // Listen to user notifications
  subscribeToNotifications: (userId: string, callback: (notifications: AppNotification[]) => void) => {
    const q = query(
      collection(db, 'notifications'), 
      where('userId', '==', userId),
      limit(20)
    );
    return onSnapshot(q, (snap) => {
      const list: AppNotification[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() } as AppNotification));
      callback(list);
    });
  },

  // Mark as read
  markAsRead: async (notificationId: string) => {
    return await updateDoc(doc(db, 'notifications', notificationId), {
      read: true
    });
  },

  // Create notification
  notify: async (data: Omit<AppNotification, 'id' | 'createdAt' | 'read'>) => {
    return await addDoc(collection(db, 'notifications'), {
      ...data,
      read: false,
      createdAt: serverTimestamp()
    });
  }
};
