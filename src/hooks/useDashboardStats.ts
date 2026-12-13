import { useMemo } from 'react';
import { Property, Payment } from '../types';

export const useDashboardStats = (properties: Property[], payments: Payment[]) => {
  const stats = useMemo(() => {
    const totalProperties = properties.length;
    const occupiedProperties = properties.filter(p => p.status === 'occupied').length;
    const vacantProperties = totalProperties - occupiedProperties;
    const occupancyRate = totalProperties > 0 ? (occupiedProperties / totalProperties) * 100 : 0;

    // Current month revenue (demo: last 30 days of paid payments)
    const totalRevenue = payments
      .filter(p => p.status === 'paid')
      .reduce((sum, p) => sum + p.amount, 0);

    const pendingRent = payments
      .filter(p => p.status === 'pending')
      .reduce((sum, p) => sum + p.amount, 0);

    return {
      totalProperties,
      occupiedProperties,
      vacantProperties,
      occupancyRate: Math.round(occupancyRate),
      totalRevenue,
      pendingRent
    };
  }, [properties, payments]);

  return stats;
};
