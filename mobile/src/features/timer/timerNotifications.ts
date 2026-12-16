import { Platform } from 'react-native';

const ONGOING_TIMER_ID = 'studyflow-active-timer';
const TIMER_COMPLETE_ID = 'studyflow-timer-complete';

function getNotificationsModule() {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-notifications') as typeof import('expo-notifications');
  } catch {
    return null;
  }
}

let handlerConfigured = false;

/**
 * Configures foreground notification display, Android notification channels,
 * and requests notification permissions safely.
 */
export async function configureNotifications(): Promise<void> {
  const Notifications = getNotificationsModule();
  if (!Notifications) return;

  try {
    if (!handlerConfigured && Notifications.setNotificationHandler) {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowAlert: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
          shouldShowBanner: true,
          shouldShowList: true,
        }),
      });
      handlerConfigured = true;
    }

    if (
      Platform.OS === 'android' &&
      Notifications.setNotificationChannelAsync
    ) {
      await Notifications.setNotificationChannelAsync('studyflow-timer', {
        name: 'Study Timer',
        importance: Notifications.AndroidImportance.HIGH,
        sound: 'default',
        lockscreenVisibility:
          Notifications.AndroidNotificationVisibility.PUBLIC,
      });
      await Notifications.setNotificationChannelAsync('studyflow-reminders', {
        name: 'Study Reminders & Tasks',
        importance: Notifications.AndroidImportance.DEFAULT,
        sound: 'default',
      });
    }

    if (Notifications.getPermissionsAsync && Notifications.requestPermissionsAsync) {
      const { status } = await Notifications.getPermissionsAsync();
      if (status !== 'granted') {
        await Notifications.requestPermissionsAsync();
      }
    }
  } catch {
    // Gracefully ignored in Jest/web/unsupported environments
  }
}

/**
 * Shows a persistent notification while a study timer is active so it stays
 * visible in the notification shade even when the user leaves the app.
 */
export async function showOngoingTimerNotification(params: {
  phase: 'focus' | 'break';
  mode: string;
  targetMinutes?: number | null;
  endsAtMs?: number | null;
}): Promise<void> {
  const Notifications = getNotificationsModule();
  if (!Notifications?.scheduleNotificationAsync) return;

  try {
    await configureNotifications();
    const endLabel = params.endsAtMs
      ? new Date(params.endsAtMs).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })
      : null;

    const title =
      params.phase === 'focus'
        ? `StudyFlow Focus Active (${params.mode.replace('_', ' ')})`
        : 'StudyFlow Break Active';
    const body = endLabel
      ? `Timer running • Ends at ${endLabel}. Tap to open Focus Room.`
      : 'Timer running in background. Tap to open Focus Room.';

    await Notifications.scheduleNotificationAsync({
      identifier: ONGOING_TIMER_ID,
      content: {
        title,
        body,
        sticky: true,
        autoDismiss: false,
        data: { route: '/(tabs)/focus' },
        ...(Platform.OS === 'android'
          ? { channelId: 'studyflow-timer' }
          : {}),
      },
      trigger: null,
    });
  } catch {
    // Gracefully ignored in Jest/web
  }
}

export async function scheduleTimerCompletionNotification(params: {
  phase: 'focus' | 'break';
  secondsFromNow: number;
}): Promise<void> {
  if (params.secondsFromNow <= 0) return;
  const Notifications = getNotificationsModule();
  if (!Notifications?.scheduleNotificationAsync) return;

  try {
    await configureNotifications();
    if (Notifications.cancelScheduledNotificationAsync) {
      await Notifications.cancelScheduledNotificationAsync(TIMER_COMPLETE_ID).catch(
        () => undefined,
      );
    }

    const triggerType =
      Notifications.SchedulableTriggerInputTypes?.TIME_INTERVAL ?? 'timeInterval';

    await Notifications.scheduleNotificationAsync({
      identifier: TIMER_COMPLETE_ID,
      content: {
        title:
          params.phase === 'focus'
            ? 'Focus session complete!'
            : 'Break time finished!',
        body:
          params.phase === 'focus'
            ? 'Great work! Take a short break or finish your session.'
            : 'Ready to jump back into focus mode.',
        sound: true,
        data: { route: '/(tabs)/focus' },
        ...(Platform.OS === 'android'
          ? { channelId: 'studyflow-timer' }
          : {}),
      },
      trigger: {
        type: triggerType as never,
        seconds: Math.max(1, Math.ceil(params.secondsFromNow)),
        repeats: false,
      },
    });
  } catch {
    // Gracefully ignored in test/web environments
  }
}

export async function sendImmediateLocalNotification(params: {
  title: string;
  body: string;
  route?: string;
}): Promise<void> {
  const Notifications = getNotificationsModule();
  if (!Notifications?.scheduleNotificationAsync) return;

  try {
    await configureNotifications();
    await Notifications.scheduleNotificationAsync({
      content: {
        title: params.title,
        body: params.body,
        sound: true,
        data: { route: params.route ?? '/notifications' },
        ...(Platform.OS === 'android'
          ? { channelId: 'studyflow-reminders' }
          : {}),
      },
      trigger: null,
    });
  } catch {
    // Gracefully ignored
  }
}

export async function cancelTimerNotifications(): Promise<void> {
  const Notifications = getNotificationsModule();
  if (!Notifications) return;

  try {
    if (Notifications.cancelScheduledNotificationAsync) {
      await Notifications.cancelScheduledNotificationAsync(TIMER_COMPLETE_ID).catch(
        () => undefined,
      );
    }
    if (Notifications.dismissNotificationAsync) {
      await Notifications.dismissNotificationAsync(ONGOING_TIMER_ID).catch(
        () => undefined,
      );
    }
  } catch {
    // Gracefully ignored
  }
}
