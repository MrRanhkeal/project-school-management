import React from 'react';
import { Box, Avatar, Typography, Stack, IconButton, Tooltip } from '@mui/material';
import ReplyIcon from '@mui/icons-material/Reply';
import { getInitials, formatDateTime } from '../../utils/helpers';
import { roleMeta } from '../../utils/roles';
import { timeAgo } from '../../utils/notifications';

/**
 * Chat-style message bubble.
 * message: { from: { name, role }, to, text, createdAt }
 * mine: sent by the signed-in user. toLabel: e.g. "to Teachers".
 */
export default function MessageItem({ message = {}, mine = false, toLabel, onReply }) {
  const { from = {}, text = '', createdAt } = message;
  const name = from.name || 'Unknown';
  const meta = roleMeta(from.role);

  return (
    <Stack
      direction="row"
      spacing={1}
      justifyContent={mine ? 'flex-end' : 'flex-start'}
      sx={{ mb: 1.5, '&:hover .msg-reply': { opacity: 1 } }}
    >
      {!mine && (
        <Tooltip title={meta.label}>
          <Avatar sx={{ width: 30, height: 30, fontSize: 12, bgcolor: `${meta.color}.main` }}>
            {getInitials(name)}
          </Avatar>
        </Tooltip>
      )}
      <Box
        sx={{
          maxWidth: '78%',
          px: 1.5,
          py: 1,
          borderRadius: 2,
          borderTopLeftRadius: mine ? 16 : 4,
          borderTopRightRadius: mine ? 4 : 16,
          bgcolor: mine ? 'primary.main' : 'action.hover',
          color: mine ? 'primary.contrastText' : 'text.primary',
        }}
      >
        {(!mine || toLabel) && (
          <Typography variant="caption" fontWeight={600} display="block" sx={{ opacity: mine ? 0.85 : 1 }}>
            {mine ? toLabel : name}
            {!mine && toLabel && (
              <Box component="span" sx={{ fontWeight: 400, color: 'text.secondary' }}>
                {' '}· {toLabel}
              </Box>
            )}
          </Typography>
        )}
        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
          {text}
        </Typography>
        <Tooltip title={formatDateTime(createdAt)}>
          <Typography variant="caption" sx={{ opacity: 0.7, display: 'block', textAlign: 'right', mt: 0.25 }}>
            {timeAgo(createdAt)}
          </Typography>
        </Tooltip>
      </Box>
      {!mine && onReply && (
        <Tooltip title="Reply">
          <IconButton
            className="msg-reply"
            size="small"
            onClick={() => onReply(message)}
            sx={{ alignSelf: 'center', opacity: { xs: 1, md: 0 }, transition: 'opacity .15s' }}
          >
            <ReplyIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
    </Stack>
  );
}
