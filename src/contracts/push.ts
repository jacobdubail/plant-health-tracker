import { z } from "zod";

/** Shape of `PushSubscription.toJSON()` from the browser. */
export const pushSubscriptionSchema = z.object({
  endpoint: z.url().startsWith("https://"),
  keys: z.object({ p256dh: z.string().min(1), auth: z.string().min(1) }),
});
export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;

export const unsubscribeRequestSchema = z.object({ endpoint: z.url() });

/** Payload the service worker turns into a notification. */
export const pushNotificationSchema = z.object({
  title: z.string(),
  body: z.string(),
  /** Opened when the notification is tapped. */
  url: z.string().startsWith("/"),
  tag: z.string().optional(),
});
export type PushNotification = z.infer<typeof pushNotificationSchema>;

export const sendResultSchema = z.object({ sent: z.number(), removed: z.number(), failed: z.number() });
export type SendResult = z.infer<typeof sendResultSchema>;
