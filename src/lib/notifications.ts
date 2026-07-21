export function canNotify(): boolean {
  return 'Notification' in window;
}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!canNotify()) {
    return 'denied';
  }

  return Notification.requestPermission();
}

export function sendTensionNotification(score: number): void {
  if (!canNotify() || Notification.permission !== 'granted') {
    return;
  }

  new Notification('Face Tension Coach', {
    body: `Sustained facial tension detected. Score: ${Math.round(score)}%`,
    silent: true,
  });
}
