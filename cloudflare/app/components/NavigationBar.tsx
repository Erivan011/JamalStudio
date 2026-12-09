'use client';

import * as React from 'react';

type NavItem = {
  href: string;
  label: string;
  Icon: React.ComponentType<{ size?: number; className?: string }>;
  badgeCount?: number;
  disabled?: boolean;
};

type NavigationBarProps = {
  items: NavItem[];
  onNavigate?: (href: string) => void;
  className?: string;
};

export function NavigationBar({ items, onNavigate, className = '' }: NavigationBarProps) {
  return (
    <nav className={`flex gap-2 items-center justify-center ${className}`} aria-label="Navegação principal">
      {items.map(({ href, label, Icon, badgeCount, disabled }) => (
        <button
          key={href}
          onClick={() => !disabled && onNavigate?.(href)}
          disabled={disabled}
          className={`
            inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium
            transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2
            ${disabled 
              ? 'bg-muted text-muted-foreground cursor-not-allowed' 
              : 'bg-accent text-accent-foreground hover:bg-accent/80 hover:scale-105'
            }
          `}
        >
          <Icon size={18} />
          <span>{label}</span>
          {badgeCount !== undefined && (
            <span className="ml-1 inline-flex items-center justify-center rounded-full px-2 py-0.5 text-xs font-medium bg-destructive text-destructive-foreground">
              {badgeCount}
            </span>
          )}
        </button>
      ))}
    </nav>
  );
}