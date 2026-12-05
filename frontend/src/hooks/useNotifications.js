import { useCallback, useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import useAuth from './useAuth';
import { fetchNotifications, loadLastSeen, markAllNotificationsRead } from '../redux/actions';
import { isUnread } from '../utils/notifications';

export const NOTIFICATION_LIMIT = 50;

/**
 * Shared notification state for the header bell and the dashboard panel.
 * poll: ms between refreshes (0 = no polling). Only one caller should poll.
 */
export default function useNotifications({ poll = 0 } = {}) {
  const dispatch = useDispatch();
  const { user } = useAuth();
  const userId = user?.id;
  const { items, loading, loaded, lastSeenAt } = useSelector((s) => s.notifications);

  const refresh = useCallback(() => dispatch(fetchNotifications(NOTIFICATION_LIMIT)), [dispatch]);

  useEffect(() => {
    if (userId) dispatch(loadLastSeen(userId));
  }, [dispatch, userId]);

  useEffect(() => {
    if (!poll || !userId) return undefined;
    refresh();
    const id = setInterval(refresh, poll);
    return () => clearInterval(id);
  }, [poll, userId, refresh]);

  const unreadCount = useMemo(
    () => items.filter((n) => isUnread(n, lastSeenAt)).length,
    [items, lastSeenAt]
  );

  const markAllRead = useCallback(() => dispatch(markAllNotificationsRead(userId)), [dispatch, userId]);

  return { items, loading, loaded, lastSeenAt, unreadCount, refresh, markAllRead };
}
