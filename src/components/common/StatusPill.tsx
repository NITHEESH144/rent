import React from 'react';
import { PropertyStatus } from '../../types';

interface StatusPillProps {
  status: PropertyStatus | string;
  clickable?: boolean;
  onClick?: (e: React.MouseEvent) => void;
  title?: string;
}

export const StatusPill: React.FC<StatusPillProps> = ({ 
  status, 
  clickable, 
  onClick, 
  title 
}) => {
  const isSuccess = status === 'occupied' || status === 'accepted';
  
  return (
    <button
      type={onClick ? 'button' : undefined}
      className={`status-pill ${isSuccess ? 'success' : 'neutral'} ${clickable ? 'clickable' : ''}`}
      onClick={onClick}
      title={title}
      style={!onClick ? { cursor: 'default' } : undefined}
    >
      {status}
    </button>
  );
};
