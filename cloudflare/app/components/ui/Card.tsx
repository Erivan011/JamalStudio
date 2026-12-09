'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

type CardProps = {
  className?: string;
  children?: React.ReactNode;
};

const Card = React.forwardRef<HTMLDivElement, CardProps>(({ className, children }, ref) => (
  <div
    ref={ref}
    className={cn(
      'rounded-lg border bg-card text-card-foreground shadow-sm',
      className
    )}
  >
    {children}
  </div>
));

Card.displayName = 'Card';

export { Card, type CardProps };