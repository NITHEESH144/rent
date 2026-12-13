import { 
  collection, 
  addDoc, 
  query, 
  where, 
  onSnapshot, 
  serverTimestamp,
  updateDoc,
  doc,
  orderBy
} from 'firebase/firestore';
import { db } from '../firebase';
import { Message } from '../types';

export const messageService = {
  // Listen to owner messages
  subscribeToOwnerMessages: (ownerId: string, callback: (messages: Message[]) => void) => {
    const q = query(
      collection(db, 'messages'), 
      where('ownerId', '==', ownerId)
    );
    return onSnapshot(q, (snap) => {
      const list: Message[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() } as Message));
      callback(list);
    });
  },

  // Listen to tenant inbox
  subscribeToTenantInbox: (tenantId: string, callback: (messages: Message[]) => void) => {
    const q = query(
      collection(db, 'messages'), 
      where('tenantId', '==', tenantId)
    );
    return onSnapshot(q, (snap) => {
      const list: Message[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() } as Message));
      callback(list);
    });
  },

  // Send message
  sendMessage: async (data: Omit<Message, 'id' | 'createdAt' | 'read'>) => {
    return await addDoc(collection(db, 'messages'), {
      ...data,
      read: false,
      createdAt: serverTimestamp()
    });
  },

  // Mark as read
  markAsRead: async (messageId: string) => {
    return await updateDoc(doc(db, 'messages', messageId), {
      read: true
    });
  },

  // Mark thread as read
  markThreadAsRead: async (messages: Message[], currentUserId: string) => {
    const unread = messages.filter(m => !m.read && m.senderId !== currentUserId);
    return Promise.all(unread.map(m => updateDoc(doc(db, 'messages', m.id), { read: true })));
  }
};
