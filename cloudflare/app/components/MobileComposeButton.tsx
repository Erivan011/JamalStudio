'use client';

import { Plus } from 'lucide-react';

export interface MobileComposeButtonProps {
  label?: string;
  onClick?: () => void;
}

export function MobileComposeButton({ label = 'Criar', onClick }: MobileComposeButtonProps) {
  const handleClick = () => {
    if (onClick) {
      onClick();
    }
  };

  return (
    <button
      onClick={handleClick}
      className="studio-compose-button flex items-center justify-center gap-2 z-50 bg-accent text-accent-foreground rounded-full shadow-lg hover:scale-105 transition-transform duration-200 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
      aria-label={label}
    >
      <Plus size={24} />
      <span className="hidden sm:inline font-bold text-lg">{label}</span>
    </button>
  );
}