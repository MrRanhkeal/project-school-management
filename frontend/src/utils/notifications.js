import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import PaymentsIcon from '@mui/icons-material/PaymentsOutlined';
import HowToRegIcon from '@mui/icons-material/HowToRegOutlined';
import EventBusyIcon from '@mui/icons-material/EventBusyOutlined';
import PersonAddIcon from '@mui/icons-material/PersonAddAltOutlined';
import CampaignIcon from '@mui/icons-material/CampaignOutlined';

dayjs.extend(relativeTime);

/** Notification categories shown as filter tiles on the dashboard. */
export const NOTIF_CATEGORIES = [
  { key: 'payment', label: 'Payments', icon: PaymentsIcon, color: 'success' },
  { key: 'enrollment', label: 'Enrollments', icon: HowToRegIcon, color: 'primary' },
  { key: 'attendance', label: 'Attendance', icon: EventBusyIcon, color: 'warning' },
  { key: 'account', label: 'Accounts', icon: PersonAddIcon, color: 'info' },
  { key: 'general', label: 'General', icon: CampaignIcon, color: 'secondary' },
];

// Event type (from notification-service) -> category key.
const TYPE_TO_CATEGORY = {
  'payment-completed': 'payment',
  'student-enrolled': 'enrollment',
  'course-enrolled': 'enrollment',
  'course-dropped': 'enrollment',
  'enrollment-dropped': 'enrollment',
  'attendance-absence': 'attendance',
  'user-registered': 'account',
};

export function notifCategory(n = {}) {
  const key = TYPE_TO_CATEGORY[n.type] || (n.type?.includes('payment') ? 'payment' : null) ||
    (n.type?.includes('enroll') ? 'enrollment' : null) || 'general';
  return NOTIF_CATEGORIES.find((c) => c.key === key);
}

export const notifTime = (n = {}) => n.createdAt || n.deliveredAt || null;

export function timeAgo(value) {
  if (!value) return '';
  const d = dayjs(value);
  if (!d.isValid()) return '';
  return Math.abs(dayjs().diff(d, 'day')) < 7 ? d.fromNow() : d.format('MMM D, YYYY HH:mm');
}

export function isUnread(n, lastSeenAt) {
  const time = notifTime(n);
  if (!time) return false;
  return !lastSeenAt || dayjs(time).isAfter(dayjs(lastSeenAt));
}

export const lastSeenKey = (userId) => `sf_notif_seen_${userId || 'anon'}`;
