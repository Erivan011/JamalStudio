'use client';

import * as React from 'react';

type Tab = {
  id: string;
  label: string;
  icon?: React.ComponentType<{ size?: number; className?: string }>;
  disabled?: boolean;
};

type TabNavigationProps = {
  tabs: Tab[];
  activeTab: string;
  onTabChange: (id: string) => void;
  className?: string;
  compact?: boolean;
};

export function TabNavigation({ 
  tabs, 
  activeTab, 
  onTabChange, 
  className = '',
  compact = false 
}: TabNavigationProps) {
  return (
    <nav
      className={`flex gap-2 items-center justify-center ${className}`}
      role="tablist"
      aria-label="Navegação de abas"
    >
      {tabs.map(({ id, label, icon: Icon, disabled }) => (
        <button
          key={id}
          role="tab"
          aria-selected={activeTab === id}
          aria-controls={`panel-${id}`}
          onClick={() => !disabled && onTabChange(id)}
          disabled={disabled}
          className={`
            inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium
            transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2
            ${disabled 
              ? 'bg-muted text-muted-foreground cursor-not-allowed' 
              : activeTab === id
                ? 'bg-accent text-accent-foreground shadow-md'
                : 'bg-background hover:bg-accent/10 hover:text-accent-foreground'
            }
            ${compact ? 'min-w-[44px] min-h-[44px] p-0' : 'min-h-10'}
          `}
        >
          {Icon && <Icon size={compact ? 18 : 16} />}
          {!compact && <span>{label}</span>}
        </button>
      ))}
    </nav>
  );
}