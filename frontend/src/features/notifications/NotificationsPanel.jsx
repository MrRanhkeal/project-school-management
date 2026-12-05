import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Box,
  Button,
  ButtonBase,
  Chip,
  CircularProgress,
  Divider,
  Grid,
  IconButton,
  List,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import RefreshIcon from '@mui/icons-material/Refresh';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import NotificationsIcon from '@mui/icons-material/NotificationsNone';
import InboxIcon from '@mui/icons-material/InboxOutlined';
import NotificationItem from './NotificationItem';
import useNotifications from '../../hooks/useNotifications';
import { NOTIF_CATEGORIES, notifCategory, isUnread } from '../../utils/notifications';

function CategoryTile({ label, icon: Icon, color, count, unread, selected, onClick }) {
  return (
    <ButtonBase
      onClick={onClick}
      sx={(theme) => ({
        width: '100%',
        justifyContent: 'flex-start',
        textAlign: 'left',
        p: 1.25,
        borderRadius: 2,
        border: 1,
        borderColor: selected ? `${color}.main` : 'divider',
        bgcolor: selected ? alpha(theme.palette[color].main, 0.1) : 'transparent',
        transition: 'all .15s',
        '&:hover': { bgcolor: alpha(theme.palette[color].main, 0.08) },
      })}
    >
      <Box
        sx={(theme) => ({
          width: 34,
          height: 34,
          mr: 1.25,
          borderRadius: 1.5,
          display: 'grid',
          placeItems: 'center',
          bgcolor: alpha(theme.palette[color].main, 0.16),
          color: `${color}.main`,
          flexShrink: 0,
        })}
      >
        <Icon fontSize="small" />
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="caption" color="text.secondary" noWrap display="block">
          {label}
        </Typography>
        <Typography variant="subtitle1" fontWeight={700} lineHeight={1.2}>
          {count}
        </Typography>
      </Box>
      {unread > 0 && <Chip size="small" color={color} label={`${unread} new`} sx={{ height: 20, fontSize: 11 }} />}
    </ButtonBase>
  );
}

/** Dashboard card: notifications grouped by category, with unread state. */
export default function NotificationsPanel() {
  const { t } = useTranslation();
  const { items, loading, loaded, lastSeenAt, unreadCount, refresh, markAllRead } = useNotifications();
  const [filter, setFilter] = useState('all');

  const stats = useMemo(() => {
    const out = Object.fromEntries(NOTIF_CATEGORIES.map((c) => [c.key, { count: 0, unread: 0 }]));
    for (const n of items) {
      const key = notifCategory(n).key;
      out[key].count += 1;
      if (isUnread(n, lastSeenAt)) out[key].unread += 1;
    }
    return out;
  }, [items, lastSeenAt]);

  const visible = filter === 'all' ? items : items.filter((n) => notifCategory(n).key === filter);

  return (
    <Paper variant="outlined" id="notifications" sx={{ overflow: 'hidden' }}>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 2, py: 1.5 }}>
        <NotificationsIcon color="primary" />
        <Typography variant="subtitle1" fontWeight={600} sx={{ flexGrow: 1 }}>
          {t('dashboard.notifications')}
        </Typography>
        {unreadCount > 0 && <Chip size="small" color="error" label={`${unreadCount} ${t('notifications.unread', 'unread')}`} />}
        <Tooltip title={t('notifications.markAllRead', 'Mark all as read')}>
          <span>
            <IconButton size="small" onClick={markAllRead} disabled={!unreadCount}>
              <DoneAllIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip title={t('common.refresh', 'Refresh')}>
          <span>
            <IconButton size="small" onClick={refresh} disabled={loading}>
              {loading ? <CircularProgress size={16} /> : <RefreshIcon fontSize="small" />}
            </IconButton>
          </span>
        </Tooltip>
      </Stack>
      <Divider />

      <Grid container>
        <Grid item xs={12} md={4} sx={{ p: 2, borderRight: { md: 1 }, borderColor: { md: 'divider' } }}>
          <Stack spacing={1}>
            <CategoryTile
              label={t('notifications.all', 'All notifications')}
              icon={NotificationsIcon}
              color="primary"
              count={items.length}
              unread={unreadCount}
              selected={filter === 'all'}
              onClick={() => setFilter('all')}
            />
            {NOTIF_CATEGORIES.map((c) => (
              <CategoryTile
                key={c.key}
                label={t(`notifications.cat.${c.key}`, c.label)}
                icon={c.icon}
                color={c.color}
                count={stats[c.key].count}
                unread={stats[c.key].unread}
                selected={filter === c.key}
                onClick={() => setFilter(c.key)}
              />
            ))}
          </Stack>
        </Grid>

        <Grid item xs={12} md={8}>
          <Box sx={{ maxHeight: 460, overflowY: 'auto' }}>
            {!loaded && loading && (
              <Stack alignItems="center" sx={{ py: 6 }}>
                <CircularProgress size={28} />
              </Stack>
            )}
            {loaded && visible.length === 0 && (
              <Stack alignItems="center" spacing={1} sx={{ py: 8, color: 'text.secondary' }}>
                <InboxIcon sx={{ fontSize: 44, opacity: 0.6 }} />
                <Typography variant="body2">{t('dashboard.noNotifications')}</Typography>
              </Stack>
            )}
            <List disablePadding>
              {visible.map((n, i) => (
                <React.Fragment key={n.id || i}>
                  {i > 0 && <Divider component="li" />}
                  <NotificationItem notification={n} lastSeenAt={lastSeenAt} />
                </React.Fragment>
              ))}
            </List>
          </Box>
          {unreadCount > 0 && (
            <>
              <Divider />
              <Box sx={{ p: 1, textAlign: 'right' }}>
                <Button size="small" startIcon={<DoneAllIcon />} onClick={markAllRead}>
                  {t('notifications.markAllRead', 'Mark all as read')}
                </Button>
              </Box>
            </>
          )}
        </Grid>
      </Grid>
    </Paper>
  );
}
