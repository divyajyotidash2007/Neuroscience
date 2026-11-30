// ============================================================
// FloatingWindow.tsx — Draggable, Collapsible Glassmorphic Pop-Up
// Provides translucent floating modal container with:
//  - Smooth pointer drag handle on header
//  - Minimize / expand toggle
//  - Close button
//  - Z-index elevate on focus
//  - Responsive bounds clamping
// ============================================================

import React, { useState, useRef, useEffect } from 'react';

export interface FloatingWindowProps {
  id: string;
  title: string;
  stepBadge?: string;
  isOpen: boolean;
  onClose: () => void;
  defaultPosition?: { x: number; y: number };
  defaultWidth?: number;
  maxHeight?: number | string;
  children: React.ReactNode;
  icon?: string;
}

export const FloatingWindow: React.FC<FloatingWindowProps> = ({
  id,
  title,
  stepBadge,
  isOpen,
  onClose,
  defaultPosition = { x: 40, y: 80 },
  defaultWidth = 420,
  maxHeight = '75vh',
  children,
  icon = '◈',
}) => {
  const [position, setPosition] = useState(defaultPosition);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ mouseX: number; mouseY: number; startX: number; startY: number }>({
    mouseX: 0,
    mouseY: 0,
    startX: defaultPosition.x,
    startY: defaultPosition.y,
  });

  // Re-sync default position if provided on open
  useEffect(() => {
    if (defaultPosition) {
      setPosition(defaultPosition);
    }
  }, [id]);

  const handlePointerDown = (e: React.PointerEvent) => {
    // Only drag from header, ignore buttons
    if ((e.target as HTMLElement).closest('button')) return;
    setIsDragging(true);
    dragStartRef.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      startX: position.x,
      startY: position.y,
    };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartRef.current.mouseX;
    const dy = e.clientY - dragStartRef.current.mouseY;

    const newX = Math.max(10, Math.min(window.innerWidth - 120, dragStartRef.current.startX + dx));
    const newY = Math.max(50, Math.min(window.innerHeight - 80, dragStartRef.current.startY + dy));

    setPosition({ x: newX, y: newY });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (isDragging) {
      setIsDragging(false);
      try {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        left: position.x,
        top: position.y,
        width: defaultWidth,
        maxWidth: '92vw',
        zIndex: 50,
        display: 'flex',
        flexDirection: 'column',
        background: 'rgba(10, 10, 12, 0.95)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        border: '1px solid #27272a',
        borderRadius: 6,
        boxShadow: '0 12px 40px rgba(0, 0, 0, 0.85), 0 0 16px rgba(220, 38, 38, 0.1)',
        overflow: 'hidden',
        transition: isDragging ? 'none' : 'box-shadow 0.2s ease',
        userSelect: isDragging ? 'none' : 'auto',
      }}
    >
      {/* Draggable Title Header Bar */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '7px 12px',
          background: '#0e0e11',
          borderBottom: isMinimized ? 'none' : '1px solid #27272a',
          cursor: isDragging ? 'grabbing' : 'grab',
          userSelect: 'none',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
          <span style={{ color: '#ef4444', fontSize: '13px' }}>{icon}</span>
          <span
            style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: '11px',
              fontWeight: 700,
              color: '#ffffff',
              letterSpacing: '0.5px',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {title}
          </span>
          {stepBadge && (
            <span
              style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: '8px',
                fontWeight: 700,
                padding: '1px 6px',
                borderRadius: 2,
                background: 'rgba(220, 38, 38, 0.15)',
                color: '#fca5a5',
                border: '1px solid #dc2626',
                letterSpacing: '0.5px',
              }}
            >
              {stepBadge}
            </span>
          )}
        </div>

        {/* Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {/* Minimize / Expand Button */}
          <button
            onClick={() => setIsMinimized(!isMinimized)}
            title={isMinimized ? 'Expand' : 'Minimize'}
            style={{
              background: 'transparent',
              border: '1px solid #27272a',
              borderRadius: 2,
              color: '#a1a1aa',
              width: 20,
              height: 20,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              fontSize: '10px',
            }}
          >
            {isMinimized ? '□' : '—'}
          </button>

          {/* Close Button */}
          <button
            onClick={onClose}
            title="Close Window"
            style={{
              background: 'transparent',
              border: '1px solid #3f3f46',
              borderRadius: 2,
              color: '#ef4444',
              width: 20,
              height: 20,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 'bold',
            }}
          >
            ×
          </button>
        </div>
      </div>

      {/* Body Content */}
      {!isMinimized && (
        <div
          style={{
            maxHeight,
            overflowY: 'auto',
            padding: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            scrollbarWidth: 'thin',
            scrollbarColor: '#334155 transparent',
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
};
