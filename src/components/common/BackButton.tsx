import type { CSSProperties } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

type BackButtonProps = {
  fallback?: string;
  onBack?: () => void;
  label?: string;
  className?: string;
  style?: CSSProperties;
};

export function BackButton({
  fallback = '/dashboard',
  onBack,
  label = 'Back',
  className = '',
  style
}: BackButtonProps) {
  const navigate = useNavigate();

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(fallback);
    }
  };

  return (
    <button
      type="button"
      className={`back-nav-btn ${className}`.trim()}
      style={style}
      onClick={handleBack}
      aria-label={label}
    >
      <ArrowLeft size={20} strokeWidth={2.5} />
      <span>{label}</span>
    </button>
  );
}
