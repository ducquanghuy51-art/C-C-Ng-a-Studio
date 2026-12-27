import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

export function gameFeedback(kind: 'roll' | 'move' | 'kick' | 'win'): void {
  if (Capacitor.isNativePlatform()) {
    const action = kind === 'win'
      ? Haptics.notification({ type: NotificationType.Success })
      : Haptics.impact({ style: kind === 'kick' ? ImpactStyle.Medium : ImpactStyle.Light });
    void action.catch(() => {});
  } else if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try { navigator.vibrate(kind === 'win' ? [20, 40, 30] : kind === 'kick' ? 20 : 8); } catch { /* optional */ }
  }
}
