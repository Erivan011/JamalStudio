'use client';

import * as React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

export type CardProps = {
  title?: string;
  subtitle?: string;
  className?: string;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  children: React.ReactNode;
};

export function Card({ 
  title, 
  subtitle, 
  className = '', 
  collapsible = false,
  defaultCollapsed = false,
  children 
}: CardProps) {
  const [isCollapsed, setIsCollapsed] = React.useState(defaultCollapsed);
  
  return (
    <div className={`
      rounded-lg border bg-card text-card-foreground shadow-sm
      ${collapsible ? 'overflow-hidden' : ''}
      ${className}
    `}>
      {(title || subtitle || collapsible) && (
        <div className="flex items-center justify-between p-6 pb-0">
          <div className="space-y-1">
            {title && <h3 className="text-lg font-semibold leading-none tracking-tight">{title}</h3>}
            {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
          </div>
          {collapsible && (
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="h-6 w-6 p-0 hover:bg-accent rounded-full transition-colors"
              aria-label={isCollapsed ? 'Expandir' : 'Recolher'}
              aria-expanded={!isCollapsed}
            >
              {isCollapsed ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
            </button>
          )}
        </div>
      )}
      <div className={collapsible ? (isCollapsed ? 'hidden' : '') : ''} aria-hidden={collapsible ? isCollapsed : false}>
        <div className="p-6 pt-0">{children}</div>
      </div>
    </div>
  );
}