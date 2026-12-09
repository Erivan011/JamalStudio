'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

interface StatusBadgeProps {
  status: 'idle' | 'processing' | 'success' | 'error' | 'warning' | 'pending';
  className?: string;
  children?: React.ReactNode;
}

const statusVariants = {
  idle: "bg-muted text-muted-foreground hover:bg-muted/80",
  processing: "bg-accent text-accent-foreground animate-pulse",
  success: "bg-green-100 dark:bg-green-900/20 text-green-800 dark:text-green-400 hover:bg-green-100/80 dark:hover:bg-green-900/30",
  error: "bg-red-100 dark:bg-red-900/20 text-red-800 dark:text-red-400 hover:bg-red-100/80 dark:hover:bg-red-900/30",
  warning: "bg-yellow-100 dark:bg-yellow-900/20 text-yellow-800 dark:text-yellow-400 hover:bg-yellow-100/80 dark:hover:bg-yellow-900/30",
  pending: "bg-blue-100 dark:bg-blue-900/20 text-blue-800 dark:text-blue-400 hover:bg-blue-100/80 dark:hover:bg-blue-900/30"
};

const StatusBadge = React.forwardRef<HTMLSpanElement, StatusBadgeProps>(
  ({ className, status, children }, ref) => (
    <span
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors",
        statusVariants[status],
        className
      )}
    >
      {children || status}
    </span>
  )
);

StatusBadge.displayName = "StatusBadge";

export { StatusBadge, type StatusBadgeProps };