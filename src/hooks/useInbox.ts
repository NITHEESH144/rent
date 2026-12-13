import { useState, useEffect, useMemo } from 'react';
import { Message, ThreadSummary, UserRole } from '../types';
import { messageService } from '../services/messageService';

export const useInbox = (userId: string | undefined, role: UserRole | undefined, propertyTitleById: Map<string, string>) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId || !role) return;

    let unsub: () => void;
    if (role === 'owner') {
      unsub = messageService.subscribeToOwnerMessages(userId, (list) => {
        const sorted = [...list].sort((a, b) => {
          const aT = (a.createdAt as any)?.toMillis?.() || 0;
          const bT = (b.createdAt as any)?.toMillis?.() || 0;
          return bT - aT;
        });
        setMessages(sorted);
        setLoading(false);
      });
    } else {
      unsub = messageService.subscribeToTenantInbox(userId, (list) => {
        const sorted = [...list].sort((a, b) => {
          const aT = (a.createdAt as any)?.toMillis?.() || 0;
          const bT = (b.createdAt as any)?.toMillis?.() || 0;
          return bT - aT;
        });
        setMessages(sorted);
        setLoading(false);
      });
    }

    return () => unsub && unsub();
  }, [userId, role]);

  const threads = useMemo(() => {
    const byKey = new Map<string, ThreadSummary>();
    
    messages.forEach(m => {
      const key = role === 'owner' 
        ? `${m.propertyId}::${m.tenantId}` 
        : `${m.propertyId}::${m.ownerId}`;
        
      const title = propertyTitleById.get(m.propertyId) ?? 'Property';
      const prev = byKey.get(key);
      const unreadInc = (!m.read && m.senderId !== userId) ? 1 : 0;

      if (!prev) {
        byKey.set(key, {
          key,
          propertyId: m.propertyId,
          propertyTitle: title,
          tenantId: m.tenantId,
          ownerId: m.ownerId,
          lastBody: m.body,
          unreadCount: unreadInc
        });
      } else {
        prev.unreadCount += unreadInc;
      }
    });

    return Array.from(byKey.values());
  }, [messages, role, userId, propertyTitleById]);

  const unreadCount = useMemo(() => {
    return messages.filter(m => !m.read && m.senderId !== userId).length;
  }, [messages, userId]);

  return { messages, threads, unreadCount, loading };
};
