import React from 'react';
import { Property } from '../../types';
import { StatusPill } from '../common/StatusPill';

interface PropertyListItemProps {
  property: Property;
  isOwner: boolean;
  onOpenDetails: (p: Property) => void;
  onToggleOccupancy?: (p: Property) => void;
  onManageImages?: (p: Property) => void;
}

export const PropertyListItem: React.FC<PropertyListItemProps> = ({
  property,
  isOwner,
  onOpenDetails,
  onToggleOccupancy,
  onManageImages
}) => {
  return (
    <li className="list-item clickable" onClick={() => onOpenDetails(property)}>
      <div style={{ flex: 1 }}>
        <div className="item-title">{property.title}</div>
        <div className="item-sub">
          {property.city} · Rent: ₹ {property.rentAmount.toLocaleString()} / mo
        </div>
        {property.images360 && property.images360.length > 0 && (
          <div className="thumb-row mt-1">
            {property.images360.slice(0, 3).map((url, idx) => (
              <div key={idx} className="thumb">
                <img src={url} alt="Property" />
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="row-actions">
        {isOwner && onManageImages && (
          <button
            type="button"
            className="btn btn-ghost small"
            onClick={(e) => {
              e.stopPropagation();
              onManageImages(property);
            }}
          >
            Images
          </button>
        )}
        <StatusPill
          status={property.status}
          clickable={isOwner}
          onClick={isOwner && onToggleOccupancy ? (e) => {
            e.stopPropagation();
            onToggleOccupancy(property);
          } : undefined}
          title={isOwner ? "Click to toggle status" : undefined}
        />
      </div>
    </li>
  );
};
