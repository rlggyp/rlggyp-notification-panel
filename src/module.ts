import { PanelPlugin } from '@grafana/data';
import { NotificationOptions } from './types';
import { NotificationPanel } from './components/NotificationPanel';

export const plugin = new PanelPlugin<NotificationOptions>(NotificationPanel).setPanelOptions((builder) => {
  return builder
    .addBooleanSwitch({
      path: 'enableDebug',
      name: 'Enable Console Logging',
      description: 'Enable detailed console logs for SSE connection status, reconnection attempts, and incoming messages (useful for troubleshooting)',
      defaultValue: false,
    })
    .addTextInput({
      path: 'sseUrl',
      name: 'SSE URL',
      description: 'Server-Sent Events endpoint URL (e.g., http://localhost:12013/api/amora/notifications)',
      defaultValue: 'http://localhost:12013/api/amora/notifications',
    })
    .addTextInput({
      path: 'audioFiring',
      name: 'Audio Firing URL',
      description: 'Audio URL to play when alert fires (optional)',
      defaultValue: undefined,
    })
    .addTextInput({
      path: 'audioResolved',
      name: 'Audio Resolved URL',
      description: 'Audio URL to play when alert resolves (optional)',
      defaultValue: undefined,
    });
});
