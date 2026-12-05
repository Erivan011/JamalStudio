'use client';

import React, { forwardRef } from 'react';

interface StatCardProps {
  title: string;
  value: React.ReactNode;
  change?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
  'aria-label'?: string;
}

const StatCard = forwardRef<HTMLDivElement, StatCardProps>(
  ({ title, value, change, icon, className, 'aria-label': ariaLabel }, ref) => (
    <div
      ref={ref}
      className={`flex flex-col gap-2 rounded-xl bg-card p-4 border border-border ${className || ''}`}
      aria-label={ariaLabel || title}
    >
      <div className="flex items-start justify-between">
        <div>
          {icon && (
            <div className="mb-1 rounded-lg bg-muted/50 p-2" aria-hidden="true">
              {icon}
            </div>
          )}
          <h3 className="text-sm font-medium text-muted-foreground">{title}</h3>
        </div>
        {change && <span className="text-xs" aria-hidden="true">{change}</span>}
      </div>
      <div className="text-2xl font-bold text-foreground" aria-label={`Valor: ${value}`}>
        {value}
      </div>
    </div>
  )
);

StatCard.displayName = 'StatCard';

export default StatCard;

export { type StatCardProps };