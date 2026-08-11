import React from 'react';
import ReactDOM from 'react-dom';
import { useEffect, useState } from 'react';
import { PanelProps } from '@grafana/data';
import { useTheme2, IconButton} from '@grafana/ui';
import { NotificationOptions } from 'types';
import { useSSE } from '../hooks/useSSE';

interface Props extends PanelProps<NotificationOptions> {}

interface Notification {
  id: number;
  title: string;
  description: string;
  status: 'firing' | 'resolved';
}

let nextId = 1;

export const NotificationPanel: React.FC<Props> = ({ options }) => {
  const theme = useTheme2();
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const [notifs, setNotifs] = useState<Notification[]>([]);
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const { data: sseData } = useSSE(options.sseUrl, {
    enableDebug: options.enableDebug,
    maxRetries: 10,
  });

  useEffect(() => {
    const el = document.createElement('div');
    el.id = 'grafana-notification-root';
    document.body.appendChild(el);
    setContainer(el);

    return () => {
      document.body.removeChild(el);
    };
  }, []);

  // Process incoming SSE data and convert alerts to notifications
  useEffect(() => {
    if (!sseData?.alerts || sseData.alerts.length === 0) {
      return;
    }

    sseData.alerts.forEach((alert) => {
      const id = nextId++;
      const alertName = alert.labels?.alertname || 'Alert';
      const message = alert.annotations?.message || 'No message';
      const status = (alert.status === 'firing' ? 'firing' : 'resolved') as 'firing' | 'resolved';

      const notification: Notification = {
        id,
        title: alertName,
        description: message,
        status,
      };

      setNotifs((prev) => [...prev, notification]);

      // Play audio based on notification status (only newest notification)
      const audioUrl = status === 'firing' ? options.audioFiring : options.audioResolved;
      if (audioUrl) {
        try {
          // Stop any currently playing audio to prevent stacking
          if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current.currentTime = 0;
          }

          // Create and play new audio
          const audio = new Audio(audioUrl);
          audioRef.current = audio;
          audio.play().catch((error) => {
            console.error(`Failed to play audio (${status}):`, error);
          });
        } catch (error) {
          console.error(`Error creating audio element (${status}):`, error);
        }
      }

      // Auto-remove notification after 6 seconds
      setTimeout(() => {
        setNotifs((prev) => prev.filter((n) => n.id !== id));
      }, 5000);
    });
  }, [sseData, options.audioFiring, options.audioResolved]);

  const remove = (id: number) => {
    setNotifs((prev) => prev.filter((n) => n.id !== id));
  };

  if (!container) {
    return null;
  }

  return ReactDOM.createPortal(
    <div
      style={{
        position: 'fixed',
        top: 16,
        right: 16,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        zIndex: 99999,
      }}
    >
      {notifs.map((n) => (
        <div
          key={n.id}
          style={{
            background: theme.colors.background.primary,
            color: theme.colors.text.primary,
            borderLeft: `5px solid ${n.status === 'firing' ? theme.colors.error.main : theme.colors.success.main}`,
            padding: '14px 16px',
            minWidth: 360,
            boxShadow: `0 4px 12px ${theme.isDark ? 'rgba(0, 0, 0, 0.5)' : 'rgba(0, 0, 0, 0.15)'}`,
            animation: 'slideInRight 0.3s ease-out',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
            <div style={{ flex: 1, display: 'flex', gap: 12 }}>
              <span style={{ fontSize: 18, lineHeight: '1.4' }}>{n.status === 'firing' ? '🚨' : '✅'}</span>
              <div style={{ flex: 1 }}>
                <div
                  style={{
                    fontSize: 14,
                    fontWeight: 500,
                    lineHeight: 1.4,
                    marginBottom: 4,
                  }}
                >
                  {n.title}
                </div>
                <div
                  style={{
                    fontSize: 13,
                    lineHeight: 1.5,
                    color: theme.colors.text.secondary,
                  }}
                >
                  {n.description}
                </div>
              </div>
            </div>
            <IconButton
              iconType="default"
              name="times"
              size="md"
              tooltip=""
              variant="secondary"
              onClick={() => remove(n.id)}
              onMouseEnter={(e) => {
                (e.target as HTMLElement).style.background = theme.colors.action.hover;
                (e.target as HTMLElement).style.color = theme.colors.text.primary;
              }}
              onMouseLeave={(e) => {
                (e.target as HTMLElement).style.background = 'transparent';
                (e.target as HTMLElement).style.color = theme.colors.text.disabled;
              }}
            />
          </div>
        </div>
      ))}
      <style>{`
        @keyframes slideInRight {
          from { 
            opacity: 0; 
            transform: translateX(24px);
          }
          to { 
            opacity: 1; 
            transform: translateX(0);
          }
        }
      `}</style>
    </div>,
    container
  );
};
