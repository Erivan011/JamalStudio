'use client';

import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

type ButtonVariant = 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link' | 'primary';
type ButtonSize = 'default' | 'sm' | 'lg' | 'icon';

type ButtonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  asChild?: boolean;
  loading?: boolean;
  className?: string;
  children: React.ReactNode;
} & React.ButtonHTMLAttributes<HTMLButtonElement>

const buttonVariants = {
  default: "bg-primary text-primary-foreground hover:bg-primary/90 dark:text-white focus-visible:ring-ring dark:focus-visible:ring-ring dark:disabled:bg-ring/50 dark:disabled:text-ring/50 shadow-sm dark:shadow-md transition-colors hover:shadow-sm dark:hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 dark:focus-visible:ring-offset-2 disabled:pointer-events-none dark:disabled:opacity-50",
  destructive: "inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-destructive dark:focus-visible:ring-destructive focus-visible:ring-offset-2 dark:focus-visible:ring-offset-2 disabled:pointer-events-none dark:disabled:opacity-50 [&_svg]:dark:fill-white/50 hover:bg-destructive/15 dark:hover:bg-destructive/50 dark:disabled:bg-destructive/50 dark:disabled:opacity-50 shadow-sm dark:shadow-md",
  outline: "isolate inline-flex h-10 items-center justify-center rounded-md border border-input bg-background dark:bg-input/30 dark:border-border px-4 py-2 text-sm transition-colors hover:bg-accent/50 dark:hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring dark:focus-visible:ring-ring focus-visible:ring-offset-2 dark:focus-visible:ring-offset-0 disabled:pointer-events-none dark:disabled:cursor-not-allowed shadow-sm dark:shadow-md",
  secondary: "inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors hover:bg-secondary/80 dark:bg-secondary/50 dark:text-secondary-foreground dark:hover:bg-secondary/60 focus-visible:ring-2 focus-visible:ring-secondary dark:focus-visible:ring-secondary focus-visible:ring-offset-2 dark:focus-visible:ring-offset-0 disabled:pointer-events-none dark:disabled:opacity-50 shadow-sm dark:shadow-md",
  ghost: "isolate inline-flex h-10 items-center justify-center rounded-md text-sm font-medium transition-colors hover:bg-accent/50 dark:hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring dark:focus-visible:ring-ring focus-visible:ring-offset-2 dark:focus-visible:ring-offset-0 disabled:pointer-events-none dark:disabled:cursor-not-allowed",
  link: "inline-flex items-center justify-center rounded-md text-sm font-medium underline-offset-4 hover:underline dark:underline-offset-0 focus-visible:ring-2 focus-visible:ring-ring dark:focus-visible:ring-ring focus-visible:ring-offset-2 dark:focus-visible:ring-offset-0 disabled:pointer-events-none dark:disabled:cursor-not-allowed disabled:opacity-50 text-primary",
  primary: "inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring dark:focus-visible:ring-ring focus-visible:ring-offset-2 dark:focus-visible:ring-offset-2 disabled:pointer-events-none hover:bg-primary/90 dark:focus-visible:ring-offset-0 disabled:pointer-events-none opacity-50 disabled:cursor-not-allowed shadow-sm dark:shadow-md w-full"
};

const buttonSizes = {
  default: "h-10 px-4 py-2",
  sm: "h-9 px-3",
  lg: "h-11 px-8 rounded-md",
  icon: "h-10 w-10"
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", asChild = false, loading, children, ...props }, ref) => {
    const Comp = asChild ? "span" : "button";
    
    return (
      <Comp
        ref={ref}
        className={cn(
          buttonVariants[variant],
          buttonSizes[size],
          loading && "cursor-wait opacity-50",
          className
        )}
        disabled={loading || props.disabled}
        {...props}
      >
        {loading ? (
          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current" />
        ) : (
          children
        )}
      </Comp>
    );
  }
);

Button.displayName = "Button";

export { Button, type ButtonProps, type ButtonVariant, type ButtonSize };