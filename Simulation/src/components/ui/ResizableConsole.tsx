// ============================================================
// ResizableConsole.tsx — Minimalist Black, Crimson & White Terminal
// Vertically resizable drawer (120px to 450px)
// Features:
//  - Drag-handle at top edge
//  - Category filter tabs: ALL, PHYSIONET-EDF, VISION-CNN, GNN-FUSION, IK-ACTUATORS
//  - Event counter & clear logs
//  - Monospace high-density event log stream with timestamps
// ============================================================

import React, { useRef, useState, useEffect } from 'react';
import { useIntentiaStore } from '../../store/useIntentiaStore';
import type { ConsoleFilterTab, EventSeverity } from '../../types';

export const ResizableConsole: React.FC = () => {
  const isConsoleOpen = useIntentiaStore((s: any) => s.isConsoleOpen);
  const setIsConsoleOpen = useIntentiaStore((s: any) => s.setIsConsoleOpen);
  const consoleHeight = useIntentiaStore((s: any) => s.consoleHeight);
  const setConsoleHeight = useIntentiaStore((s: any) => s.setConsoleHeight);
  const consoleFilter = useIntentiaStore((s: any) => s.consoleFilter);
  const setConsoleFilter = useIntentiaStore((s: any) => s.setConsoleFilter);
  const eventLog = useIntentiaStore((s: any) => s.eventLog);
  const clearEvents = useIntentiaStore((s: any) => s.clearEvents);

  const [isDragging, setIsDragging] = useState(false);
  const startDragRef = useRef<{ startY: number; startHeight: number }>({ startY: 0, startHeight: 180 });
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll on new events
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
    }
  }, [eventLog.length]);

  // Pointer drag events for vertical resize
  const handlePointerDown = (e: React.PointerEvent) => {
    setIsDragging(true);
    startDragRef.current = { startY: e.clientY, startHeight: consoleHeight };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const dy = startDragRef.current.startY - e.clientY; // dragging up increases height
    const newHeight = Math.max(120, Math.min(450, startDragRef.current.startHeight + dy));
    setConsoleHeight(newHeight);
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

  // Filter events based on active tab
  const filteredEvents = eventLog.filter((evt: any) => {
    if (consoleFilter === 'ALL') return true;
    if (consoleFilter === 'PHYSIONET-EDF') return evt.category === 'physionet';
    if (consoleFilter === 'VISION-CNN') return evt.category === 'perception' || evt.category === 'gaze';
    if (consoleFilter === 'GNN-FUSION') return evt.category === 'gnn' || evt.category === 'intent';
    if (consoleFilter === 'IK-ACTUATORS') return evt.category === 'robot' || evt.category === 'task';
    return true;
  });

  const getSeverityColor = (sev: EventSeverity) => {
    switch (sev) {
      case 'success':
        return '#ef4444'; // Crimson highlight
      case 'warning':
        return '#e4e4e7';
      case 'error':
        return '#dc2626';
      case 'info':
      default:
        return '#52525b';
    }
  };

  const formatTimestamp = (ts: number) => {
    const d = new Date(ts);
    const h = d.getHours().toString().padStart(2, '0');
    const m = d.getMinutes().toString().padStart(2, '0');
    const s = d.getSeconds().toString().padStart(2, '0');
    const ms = d.getMilliseconds().toString().padStart(3, '0');
    return `${h}:${m}:${s}.${ms}`;
  };

  if (!isConsoleOpen) {
    return (
      <div
        style={{
          position: 'fixed',
          bottom: 0,
          right: 24,
          zIndex: 40,
        }}
      >
        <button
          onClick={() => setIsConsoleOpen(true)}
          style={{
            background: '#0e0e11',
            border: '1px solid #27272a',
            borderBottom: 'none',
            borderTopLeftRadius: 4,
            borderTopRightRadius: 4,
            color: '#ef4444',
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: '9.5px',
            fontWeight: 700,
            padding: '3px 12px',
            cursor: 'pointer',
            boxShadow: '0 -4px 16px rgba(0,0,0,0.6)',
          }}
        >
          ▲ TERMINAL ({eventLog.length})
        </button>
      </div>
    );
  }

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        height: consoleHeight,
        zIndex: 40,
        display: 'flex',
        flexDirection: 'column',
        background: 'rgba(9, 9, 11, 0.96)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        borderTop: '1px solid #27272a',
        boxShadow: '0 -8px 30px rgba(0, 0, 0, 0.85)',
        userSelect: isDragging ? 'none' : 'auto',
      }}
    >
      {/* 1. Resize Grip Bar at Top */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={{
          height: 7,
          width: '100%',
          cursor: 'ns-resize',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: isDragging ? '#dc2626' : '#141417',
          transition: 'background 0.15s ease',
        }}
      >
        <div
          style={{
            width: 44,
            height: 2,
            background: isDragging ? '#ffffff' : '#3f3f46',
            borderRadius: 1,
          }}
        />
      </div>

      {/* 2. Header: Tabs & Tools */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '4px 12px',
          background: '#0e0e11',
          borderBottom: '1px solid #27272a',
          flexShrink: 0,
        }}
      >
        {/* Left: Filter Tabs */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
          <span
            style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: '10px',
              fontWeight: 800,
              color: '#ef4444',
              marginRight: 6,
            }}
          >
            TERMINAL &gt;
          </span>
          {(['ALL', 'PHYSIONET-EDF', 'VISION-CNN', 'GNN-FUSION', 'IK-ACTUATORS'] as ConsoleFilterTab[]).map(
            (tab) => (
              <button
                key={tab}
                onClick={() => setConsoleFilter(tab)}
                style={{
                  background: consoleFilter === tab ? '#dc2626' : 'transparent',
                  color: consoleFilter === tab ? '#ffffff' : '#a1a1aa',
                  border: consoleFilter === tab ? '1px solid #ef4444' : '1px solid transparent',
                  borderRadius: 2,
                  fontSize: '8.5px',
                  fontFamily: "'JetBrains Mono', monospace",
                  fontWeight: consoleFilter === tab ? 700 : 500,
                  padding: '2px 7px',
                  cursor: 'pointer',
                  transition: 'all 0.12s ease',
                }}
              >
                {tab}
              </button>
            )
          )}
        </div>

        {/* Right: Controls (Events Count, Clear, Close) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: '8.5px',
              color: '#71717a',
            }}
          >
            {filteredEvents.length} events
          </span>

          <button
            onClick={clearEvents}
            title="Clear logs"
            style={{
              background: '#18181b',
              border: '1px solid #27272a',
              borderRadius: 2,
              color: '#a1a1aa',
              fontSize: '8.5px',
              fontFamily: "'JetBrains Mono', monospace",
              padding: '2px 6px',
              cursor: 'pointer',
            }}
          >
            CLEAR
          </button>

          <button
            onClick={() => setIsConsoleOpen(false)}
            title="Minimize console drawer"
            style={{
              background: '#18181b',
              border: '1px solid #27272a',
              borderRadius: 2,
              color: '#a1a1aa',
              width: 18,
              height: 18,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              fontSize: '9px',
            }}
          >
            ▼
          </button>
        </div>
      </div>

      {/* 3. Event Scroll List */}
      <div
        ref={scrollContainerRef}
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '4px 10px',
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: '9.5px',
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          scrollbarWidth: 'thin',
          scrollbarColor: '#27272a transparent',
        }}
      >
        {filteredEvents.length === 0 ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              color: '#52525b',
              fontSize: '9.5px',
            }}
          >
            No events logged in [{consoleFilter}]. System waiting for triggers...
          </div>
        ) : (
          filteredEvents.map((evt: any) => {
            const sevColor = getSeverityColor(evt.severity);
            return (
              <div
                key={evt.id}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 7,
                  padding: '2px 4px',
                  borderLeft: `2px solid ${sevColor}`,
                  background: 'rgba(18, 18, 21, 0.6)',
                  borderRadius: '0 2px 2px 0',
                  lineHeight: '1.4',
                }}
              >
                <span style={{ color: '#71717a', fontSize: '8px', flexShrink: 0 }}>
                  [{formatTimestamp(evt.timestamp)}]
                </span>
                <span
                  style={{
                    color: '#e4e4e7',
                    background: '#1c1c20',
                    border: '1px solid #27272a',
                    padding: '0 3px',
                    borderRadius: 2,
                    fontSize: '7.5px',
                    flexShrink: 0,
                    textTransform: 'uppercase',
                  }}
                >
                  {evt.category}
                </span>
                <span style={{ color: evt.severity === 'success' ? '#ffffff' : '#d4d4d8', wordBreak: 'break-word' }}>
                  {evt.message}
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
