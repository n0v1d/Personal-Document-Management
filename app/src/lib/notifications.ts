import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { holdLock } from '../security/autolock';
import { reminderPlan } from './expiry';
import type { Item } from './types';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let queue: Promise<unknown> = Promise.resolve();

export const reminderNames = async () => (await SecureStore.getItemAsync('reminderNames')) === 'on';
export const setReminderNames = (on: boolean) => SecureStore.setItemAsync('reminderNames', on ? 'on' : 'off');

/** Replaces all pending reminders with the ones for the current items. Runs one at a time. */
export function syncReminders(items: Item[]) {
  queue = queue
    .then(async () => {
      const plan = reminderPlan(items, new Date(), 60, await reminderNames());
      await Notifications.cancelAllScheduledNotificationsAsync();
      if (!plan.length) return;
      await Notifications.setNotificationChannelAsync('reminders', {
        name: 'Expiry reminders',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
      let { granted } = await Notifications.getPermissionsAsync();
      if (!granted) ({ granted } = await holdLock(() => Notifications.requestPermissionsAsync()));
      if (!granted) return;
      for (const { at, title, body } of plan) {
        await Notifications.scheduleNotificationAsync({
          content: { title, body },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: 'reminders' },
        });
      }
    })
    .catch((err) => console.warn('Could not schedule reminders', err));
}

export const clearReminders = () => Notifications.cancelAllScheduledNotificationsAsync();
