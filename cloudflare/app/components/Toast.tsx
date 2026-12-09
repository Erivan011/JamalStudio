'use client';

import * as React from 'react';
import { X, Check, AlertCircle, Terminal, Alert, Info } from 'lucide-react';

type Toast = {
  id: string;
  title?: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  variant: 'default' | 'destructive';
};

const useToasts = () => {
  const [toasts, setToasts] = React.useState<Toast[]>([]);

  const addToast = (toast: Omit<Toast, 'id'>) => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev, { id, ...toast }]);
    
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return { toasts, addToast, removeToast };
};

const ToastComponent = ({ toast, onRemove }: { toast: Toast; onRemove: (id: string) => void }) => {
  return (
    <div className="fixed bottom-0 right-0 z-50 w-full max-w-sm space-y-2">
      <div className="bg-background border border-border shadow-lg rounded-lg p-4 pointer-events-auto flexitems-start gap-3">
        <div className="flex-1">
          {toast.title && <div className="font-semibold">{toast.title}</div>}
          {toast.description && <div className="text-sm text-muted-foreground">{toast.description}</div>}
          {toast.action && (
            <button
              onClick={toast.action.onClick}
              className="mt-2 inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors hover:bg-accent/80 bg-accent text-accent-foreground px-3 py-1.5"
            >
              {toast.action.label}
            </button>
          )}
        </div>
        <button
          onClick={() => onRemove(toast.id)}
          className="rounded-sm p-1 hover:bg-accent/80 text-muted-foreground"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
};

export { useToasts, ToastComponent };