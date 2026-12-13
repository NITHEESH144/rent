import { useState, useEffect } from 'react';
import { Property } from '../types';
import { propertyService } from '../services/propertyService';

export const useProperties = (ownerId?: string) => {
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let unsub: () => void;
    
    try {
      if (ownerId) {
        unsub = propertyService.subscribeToOwnerProperties(ownerId, (list) => {
          setProperties(list);
          setLoading(false);
        });
      } else {
        unsub = propertyService.subscribeToAllProperties((list) => {
          setProperties(list);
          setLoading(false);
        });
      }
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }

    return () => unsub && unsub();
  }, [ownerId]);

  return { properties, loading, error };
};
