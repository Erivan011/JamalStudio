'use client';

import React, { forwardRef } from 'react';

interface AccessibleWrapperProps {
  children: React.ReactNode;
  label?: string;
 describedBy?: string;
  className?: string;
}

const AccessibleWrapper = forwardRef<HTMLDivElement, AccessibleWrapperProps>(
  ({ children, label, describedBy, className }, ref) => (
    <div
      ref={ref}
      className={className}
      aria-label={label}
      aria-describedby={describedBy}
    >
      {children}
    </div>
  )
);

AccessibleWrapper.displayName = 'AccessibleWrapper';

export default AccessibleWrapper;
export { type AccessibleWrapperProps };