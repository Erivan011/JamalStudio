import { ReactNode, useState, useEffect } from 'react';
import { X, ChevronDown, ChevronUp, Draggable } from 'lucide-react';

interface MobileSheetProps {
  title: string;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
  showHandle?: boolean;
  height?: 'short' | 'medium' | 'tall' | 'full';
  snapPoints?: number;
}

const defaultSnapPoints = [0.25, 0.5, 0.75, 1];

export default function MobileSheet({
  title,
  onClose,
  footer,
  children,
  showHandle = true,
  height = 'medium',
  snapPoints = defaultSnapPoints
}: MobileSheetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [currentHeight, setCurrentHeight] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStartY, setDragStartY] = useState(0);
  const [sheetStartY, setSheetStartY] = useState(0);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    setIsOpen(true);
    const timer = setTimeout(() => {
      const sheet = document.querySelector('.mobile-sheet') as HTMLElement;
      if (sheet) {
        const rect = sheet.getBoundingClientRect();
        setCurrentHeight(rect.height);
        setSheetStartY(rect.top);
      }
    }, 100);
    return () => clearTimeout(timer);
  }, []);

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (!open) onClose();
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      setDragStartY(e.touches[0].clientY);
      setIsDragging(true);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (isDragging && dragStartY > 0) {
      const delta = dragStartY - e.touches[0].clientY;
      const sheet = document.querySelector('.mobile-sheet') as HTMLElement;
      if (sheet) {
        const newHeight = Math.max(sheet.offsetHeight * 0.25, sheet.offsetHeight - delta);
        sheet.style.height = `${newHeight}px`;
      }
    }
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
    setDragStartY(0);
  };

  const getHeightClass = () => {
    switch (height) {
      case 'short': return 'max-h-1/4';
      case 'medium': return 'max-h-2/3';
      case 'tall': return 'max-h-3/4';
      case 'full': return 'max-h-full';
      default: return 'max-h-2/3';
    }
  };

  return (
    <div 
      className="mobile-sheet-backdrop" 
      onClick={() => onClose()}
      onTouchStart={e => e.stopPropagation()}
    >
      <div 
        className={`mobile-sheet ${getHeightClass()}`}
        onClick={e => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        {showHandle && (
          <div className="mobile-sheet-top" onTouchStart={e => e.stopPropagation()}>
            <div className="mobile-sheet-handle"></div>
            <header>
              <h2>{title}</h2>
              <button
                aria-label="Fechar"
                onClick={() => onClose()}
                className="mobile-sheet-close"
              >
                <X size={18} />
              </button>
            </header>
          </div>
        )}
        <div className="mobile-sheet-content">
          {children}
        </div>
        {footer && (
          <div className="mobile-sheet-footer">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}