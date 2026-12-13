import { 
  collection, 
  doc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  onSnapshot, 
  serverTimestamp,
  arrayUnion,
  arrayRemove
} from 'firebase/firestore';
import { db } from '../firebase';
import { Property } from '../types';

export const propertyService = {
  // Listen to all properties
  subscribeToAllProperties: (callback: (properties: Property[]) => void) => {
    const q = query(
      collection(db, 'properties'), 
      where('moderationStatus', '==', 'approved')
    );
    return onSnapshot(q, (snap) => {
      const list: Property[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() } as Property));
      callback(list);
    });
  },

  // Listen to owner's properties
  subscribeToOwnerProperties: (ownerId: string, callback: (properties: Property[]) => void) => {
    const q = query(collection(db, 'properties'), where('ownerId', '==', ownerId));
    return onSnapshot(q, (snap) => {
      const list: Property[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() } as Property));
      callback(list);
    });
  },

  // Create property
  createProperty: async (data: Partial<Property>) => {
    return await addDoc(collection(db, 'properties'), {
      ...data,
      status: 'vacant',
      moderationStatus: 'pending',
      images360: [],
      amenities: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  },

  // Update property
  updateProperty: async (id: string, data: Partial<Property>) => {
    const ref = doc(db, 'properties', id);
    return await updateDoc(ref, {
      ...data,
      updatedAt: serverTimestamp()
    });
  },

  // Toggle occupancy
  toggleOccupancy: async (property: Property) => {
    const newStatus = property.status === 'vacant' ? 'occupied' : 'vacant';
    return await updateDoc(doc(db, 'properties', property.id), {
      status: newStatus,
      updatedAt: serverTimestamp()
    });
  },

  // Manage images
  addImage: async (id: string, url: string) => {
    return await updateDoc(doc(db, 'properties', id), {
      images360: arrayUnion(url),
      updatedAt: serverTimestamp()
    });
  },

  removeImage: async (id: string, url: string) => {
    return await updateDoc(doc(db, 'properties', id), {
      images360: arrayRemove(url),
      updatedAt: serverTimestamp()
    });
  }
};
