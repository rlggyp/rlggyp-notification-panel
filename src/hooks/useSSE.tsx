import { useEffect, useState } from 'react';

export interface AlertmanagerAlert {
  status: string;
  labels: Record<string, string>;
  annotations: Record<string, string>;
  startsAt: string;
  endsAt: string;
}

export interface SSEData {
  alerts?: AlertmanagerAlert[];
}

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'error' | 'closed';

export interface UseSSEOptions {
  enableDebug?: boolean;
  maxRetries?: number;
}

export const useSSE = (url: string | null, options?: UseSSEOptions) => {
  const [data, setData] = useState<SSEData | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>('closed');
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const debug = options?.enableDebug || false;
  const maxRetries = options?.maxRetries ?? 10;

  const log = (message: string, data?: any) => {
    if (debug) {
      console.log(`[SSE Debug] ${message}`, data || '');
    }
  };

  const logError = (message: string, error?: any) => {
    if (debug) {
      console.error(`[SSE Error] ${message}`, error || '');
    }
  };

  useEffect(() => {
    if (!url) {
      return;
    }

    setConnectionState('connecting');
    log('Attempting to connect to SSE server', { url });

    const eventSource = new EventSource(url);

    eventSource.onopen = () => {
      setConnectionState('connected');
      setError(null);
      setRetryCount(0);
      log('SSE Connection established');
    };

    eventSource.onmessage = (e) => {
      try {
        const parsedData = JSON.parse(e.data) as SSEData;
        setData(parsedData);

        if (debug) {
          let notificationMessage = '';
          if (parsedData.alerts && parsedData.alerts.length > 0) {
            const alertData = parsedData.alerts[0];
            const alertName = alertData.labels?.alertname || 'Alert';
            const message = alertData.annotations?.message || 'Message';
            notificationMessage = `${alertName} - ${message}`;
          } else {
            notificationMessage = `Data received from server`;
          }
          log('Message received', notificationMessage);
        }
      } catch (err) {
        logError('Failed to parse SSE data', err);
      }
    };

    eventSource.onerror = () => {
      setConnectionState('reconnecting');

      if (retryCount < maxRetries) {
        const nextRetry = retryCount + 1;
        setRetryCount(nextRetry);
        log(`Connection lost. Retrying... (${nextRetry}/${maxRetries})`);
      } else {
        setConnectionState('error');
        const errorMsg = `SSE Connection failed after ${maxRetries} retries`;
        setError(errorMsg);
        logError(errorMsg);
        eventSource.close();
      }
    };

    return () => {
      eventSource.close();
      setConnectionState('closed');
    };
  }, [url, debug, maxRetries, retryCount]);

  const isConnected = connectionState === 'connected';

  return { data, isConnected, connectionState, retryCount, error };
};
