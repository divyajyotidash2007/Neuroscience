// ============================================================
// Event Log — Chronological log of system events
// ============================================================

import React, { useRef, useEffect } from 'react';
import { useIntentiaStore } from '../../store/useIntentiaStore';
import type { EventSeverity } from '../../types';

const SEVERITY_COLORS: Record<EventSeverity, string> = {
  info: '#a0a0a0',
  success: '#43a047',
  warning: '#ef6c00',
  error: '#d32f2f',
};

const SEVERITY_ICONS: Record<EventSeverity, string> = {
  info: 'ℹ',
  success: '✓',
  warning: '⚠',
  error: '✕',
};

export const EventLog: React.FC = () => {
  const eventLog = useIntentiaStore((s: any) => s.eventLog);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [eventLog.length]);

  return (
    <div className="panel event-log-panel">
      <div className="panel-header">
        <span className="panel-title">
          <span className="dot yellow" />
          Event Log
        </span>
        <span className="panel-badge">{eventLog.length}</span>
      </div>

      <div className="event-log-scroll" ref={scrollRef}>
        {eventLog.length === 0 ? (
          <div className="event-empty">No events yet. Start the simulation.</div>
        ) : (
          eventLog.map((event: any) => {
            const time = new Date(event.timestamp);
            const timeStr = `${time.getHours().toString().padStart(2, '0')}:${time.getMinutes().toString().padStart(2, '0')}:${time.getSeconds().toString().padStart(2, '0')}`;
            return (
              <div key={event.id} className="event-item" style={{ borderLeftColor: SEVERITY_COLORS[event.severity as EventSeverity] }}>
                <span className="event-icon" style={{ color: SEVERITY_COLORS[event.severity as EventSeverity] }}>
                  {SEVERITY_ICONS[event.severity as EventSeverity]}
                </span>
                <span className="event-time">{timeStr}</span>
                <span className="event-category">[{event.category}]</span>
                <span className="event-message">{event.message}</span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
