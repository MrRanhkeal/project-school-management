import api, { unwrap } from '../services/api';
import { ENDPOINTS } from '../services/endpoints';
import { uiActions, notificationActions } from './reducers';
import { lastSeenKey } from '../utils/notifications';

export const { toggleSidebar, setSidebar, showSnackbar, hideSnackbar } = uiActions;
export const { setNotifications, clearNotifications, setNotificationsLoading, setLastSeenAt } =
  notificationActions;

/** Thunk: load recent notification deliveries from the notification-service. */
export const fetchNotifications =
  (limit = 20) =>
  async (dispatch) => {
    try {
      dispatch(setNotificationsLoading(true));
      const res = await api.get(ENDPOINTS.notifications.recent, { params: { limit } });
      dispatch(setNotifications(unwrap(res) || []));
    } catch {
      // Notifications are non-critical; ignore failures silently.
      dispatch(setNotificationsLoading(false));
    }
  };

/** Load this user's "read up to" time from localStorage. */
export const loadLastSeen = (userId) => (dispatch) => {
  let value = null;
  try {
    value = localStorage.getItem(lastSeenKey(userId));
  } catch {
    // storage unavailable
  }
  dispatch(setLastSeenAt(value));
};

/** Mark everything up to now as read. */
export const markAllNotificationsRead = (userId) => (dispatch) => {
  const now = new Date().toISOString();
  try {
    localStorage.setItem(lastSeenKey(userId), now);
  } catch {
    // storage unavailable: still clear the badge for this session
  }
  dispatch(setLastSeenAt(now));
};
