import React from 'react';
import { Avatar, Box, ListItemButton, Stack, Tooltip, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { notifCategory, notifTime, timeAgo, isUnread } from '../../utils/notifications';
import { formatDateTime } from '../../utils/helpers';

/** One delivery record from GET /api/notifications/recent. */
export default function NotificationItem({ notification = {}, lastSeenAt, dense = false }) {
  const { subject, text, type } = notification;
  const cat = notifCategory(notification);
  const Icon = cat.icon;
  const time = notifTime(notification);
  const unread = isUnread(notification, lastSeenAt);

  return (
    <ListItemButton
      alignItems="flex-start"
      sx={(theme) => ({
        gap: 1.5,
        py: dense ? 1 : 1.25,
        px: 2,
        borderLeft: 3,
        borderColor: unread ? `${cat.color}.main` : 'transparent',
        bgcolor: unread ? alpha(theme.palette[cat.color].main, 0.06) : 'transparent',
        cursor: 'default',
      })}
    >
      <Avatar
        sx={(theme) => ({
          width: 36,
          height: 36,
          bgcolor: alpha(theme.palette[cat.color].main, 0.16),
          color: `${cat.color}.main`,
        })}
      >
        <Icon fontSize="small" />
      </Avatar>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Stack direction="row" spacing={1} alignItems="baseline" justifyContent="space-between">
          <Typography variant="body2" fontWeight={unread ? 700 : 600} noWrap>
            {subject || type || 'Notification'}
          </Typography>
          <Tooltip title={formatDateTime(time)}>
            <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
              {timeAgo(time)}
            </Typography>
          </Tooltip>
        </Stack>
        {text && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{
              display: '-webkit-box',
              WebkitLineClamp: dense ? 2 : 3,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              mt: 0.25,
            }}
          >
            {text}
          </Typography>
        )}
      </Box>
      {unread && (
        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: `${cat.color}.main`, mt: 1, flexShrink: 0 }} />
      )}
    </ListItemButton>
  );
}
