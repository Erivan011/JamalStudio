'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

type EmptyStateProps = {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  className?: string;
};

export function EmptyState({ 
  icon, 
  title, 
  description, 
  action,
  className 
}: EmptyStateProps) {
  return (
    <div 
      className={`
        flex flex-col items-center justify-center p-8 text-center
        bg-background/30 backdrop-blur-sm rounded-xl border border-dashed
        hover:border-solid hover:border-accent transition-all duration-200
        ${className}
      `}
    >
      {icon && (
        <div className="mb-4 flex items-center justify-center">
          {icon}
        </div>
      )}
      <h3 className="text-lg font-semibold text-foreground mb-2">
        {title}
      </h3>
      {description && (
        <p className="text-sm text-muted-foreground mb-4 max-w-md">
          {description}
        </p>
      )}
      {action && (
        <button
          onClick={action.onClick}
          className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none opacity-50 disabled:cursor-not-allowed hover:bg-accent/10 focus-visible:ring-accent ring-offset-background"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}