import { apiUser, handler, ok, readBody } from "@/lib/api";
import { getStore } from "@/lib/db";
import { notificationReadSchema } from "@/lib/validation";

/** GET /api/notifications — the signed-in user's notifications. */
export const GET = handler(async () => {
  const user = await apiUser();
  const store = getStore();
  const notifications = store.listNotifications(user.id, 60);
  const unread = notifications.filter((n) => !n.readAt).length;
  return ok({ notifications, unread });
});

/** POST /api/notifications — mark one (or all) as read. */
export const POST = handler(async (request) => {
  const user = await apiUser();
  const input = await readBody(request, notificationReadSchema);
  const store = getStore();

  if (input.all) store.markAllNotificationsRead(user.id);
  else if (input.id) store.markNotificationRead(input.id, user.id);

  const notifications = store.listNotifications(user.id, 60);
  return ok({ notifications, unread: notifications.filter((n) => !n.readAt).length });
});
