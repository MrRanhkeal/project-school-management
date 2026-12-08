import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import {
  Autocomplete,
  Box,
  Chip,
  CircularProgress,
  Divider,
  IconButton,
  InputAdornment,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import SendIcon from '@mui/icons-material/SendRounded';
import RefreshIcon from '@mui/icons-material/Refresh';
import ChatIcon from '@mui/icons-material/ChatBubbleOutline';
import api, { unwrap } from '../../services/api';
import { ENDPOINTS } from '../../services/endpoints';
import { showSnackbar } from '../../redux/actions';
import { getApiError } from '../../utils/helpers';
import { ROLES } from '../../utils/constants';
import useAuth from '../../hooks/useAuth';
import MessageItem from './MessageItem';

const POLL_MS = 30000;
const BROADCASTERS = [ROLES.ADMIN, ROLES.STAFF, ROLES.TEACHER];
const ROLE_GROUP = { admin: 'Admins', staff: 'Staff', teacher: 'Teachers', student: 'Students' };

function audienceLabel(to = {}) {
  if (to.type === 'all') return 'to Everyone';
  if (to.type === 'role') return `to ${ROLE_GROUP[to.role] || to.role}`;
  return to.name ? `to ${to.name}` : null;
}

/** Dashboard card: live messages for the signed-in user, with a composer. */
export default function RecentMessages() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const { user } = useAuth();
  const me = String(user?.id ?? '');
  const canBroadcast = BROADCASTERS.includes(user?.role);
  const isAdmin = user?.role === ROLES.ADMIN;

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [audience, setAudience] = useState(canBroadcast ? 'all' : 'reply');
  const [replyTo, setReplyTo] = useState(null); // { userId, name }
  const [person, setPerson] = useState(null); // admin: pick one user
  const [people, setPeople] = useState([]);
  const [sending, setSending] = useState(false);
  const scrollRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get(ENDPOINTS.notifications.messages, { params: { limit: 30 } });
      setItems(unwrap(res) || []);
    } catch {
      // keep the last list; the card shows what it has
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, POLL_MS);
    return () => clearInterval(id);
  }, [load]);

  // Admin can message one specific person (the user list is admin-only).
  useEffect(() => {
    if (!isAdmin || audience !== 'person' || people.length) return;
    api
      .get(ENDPOINTS.auth.list, { params: { page: 1, limit: 100 } })
      .then((res) => setPeople((unwrap(res) || []).filter((u) => String(u.id) !== me)))
      .catch(() => {});
  }, [isAdmin, audience, people.length, me]);

  // Oldest at the top, newest at the bottom, like a chat.
  const ordered = useMemo(() => [...items].reverse(), [items]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [ordered.length]);

  const startReply = (msg) => {
    setReplyTo({ userId: msg.from.userId, name: msg.from.name });
    setAudience('reply');
  };

  const target = (() => {
    if (audience === 'reply') return replyTo ? { type: 'user', userId: replyTo.userId, name: replyTo.name } : null;
    if (audience === 'person') return person ? { type: 'user', userId: person.id, name: person.fullName } : null;
    if (audience === 'all') return { type: 'all' };
    return { type: 'role', role: audience };
  })();

  const handleSend = async () => {
    if (!text.trim() || !target) return;
    setSending(true);
    try {
      const res = await api.post(ENDPOINTS.notifications.messages, { text: text.trim(), to: target });
      const msg = unwrap(res);
      setItems((prev) => [msg, ...prev]);
      setText('');
    } catch (err) {
      dispatch(showSnackbar({ message: getApiError(err), severity: 'error' }));
    } finally {
      setSending(false);
    }
  };

  const audienceOptions = [
    ...(canBroadcast
      ? [
          { value: 'all', label: t('messages.everyone', 'Everyone') },
          { value: 'teacher', label: t('messages.teachers', 'Teachers') },
          { value: 'student', label: t('messages.students', 'Students') },
          { value: 'staff', label: t('messages.staff', 'Staff') },
          { value: 'admin', label: t('messages.admins', 'Admins') },
        ]
      : []),
    ...(isAdmin ? [{ value: 'person', label: t('messages.person', 'A person…') }] : []),
    { value: 'reply', label: replyTo ? `${t('messages.replyTo', 'Reply to')} ${replyTo.name}` : t('messages.reply', 'Reply') },
  ];

  return (
    <Paper variant="outlined" sx={{ display: 'flex', flexDirection: 'column' }}>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 2, pt: 1.5, pb: 1 }}>
        <ChatIcon color="primary" fontSize="small" />
        <Typography variant="subtitle1" fontWeight={600} sx={{ flexGrow: 1 }}>
          {t('dashboard.messages')}
        </Typography>
        <Tooltip title={t('common.refresh', 'Refresh')}>
          <IconButton size="small" onClick={load}>
            <RefreshIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Stack>

      <Box ref={scrollRef} sx={{ px: 2, pt: 1, maxHeight: 340, minHeight: 160, overflowY: 'auto' }}>
        {loading && (
          <Stack alignItems="center" sx={{ py: 4 }}>
            <CircularProgress size={24} />
          </Stack>
        )}
        {!loading && ordered.length === 0 && (
          <Stack alignItems="center" spacing={1} sx={{ py: 5, color: 'text.secondary' }}>
            <ChatIcon sx={{ fontSize: 36, opacity: 0.5 }} />
            <Typography variant="body2">{t('messages.none', 'No messages yet')}</Typography>
          </Stack>
        )}
        {ordered.map((m) => {
          const mine = String(m.from?.userId) === me;
          return (
            <MessageItem
              key={m.id}
              message={m}
              mine={mine}
              toLabel={audienceLabel(m.to)}
              onReply={mine ? undefined : startReply}
            />
          );
        })}
      </Box>

      <Divider />
      <Box sx={{ p: 1.5 }}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
          <TextField
            select
            size="small"
            label={t('messages.to', 'To')}
            value={audience}
            onChange={(e) => setAudience(e.target.value)}
            sx={{ minWidth: 150 }}
          >
            {audienceOptions.map((o) => (
              <MenuItem key={o.value} value={o.value} disabled={o.value === 'reply' && !replyTo}>
                {o.label}
              </MenuItem>
            ))}
          </TextField>
          {audience === 'person' && (
            <Autocomplete
              size="small"
              sx={{ flex: 1 }}
              options={people}
              value={person}
              onChange={(_e, v) => setPerson(v)}
              getOptionLabel={(u) => `${u.fullName} (${u.role})`}
              isOptionEqualToValue={(a, b) => String(a.id) === String(b.id)}
              renderInput={(params) => <TextField {...params} label={t('messages.pickPerson', 'Person')} />}
            />
          )}
          {audience === 'reply' && replyTo && (
            <Chip size="small" label={replyTo.name} onDelete={() => setReplyTo(null)} />
          )}
        </Stack>
        <TextField
          fullWidth
          size="small"
          multiline
          maxRows={4}
          placeholder={
            target
              ? t('messages.placeholder', 'Write a message…')
              : t('messages.pickReply', 'Click Reply on a message to answer it')
          }
          disabled={!target}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          inputProps={{ maxLength: 1000 }}
          InputProps={{
            endAdornment: (
              <InputAdornment position="end">
                <IconButton
                  color="primary"
                  size="small"
                  disabled={!text.trim() || !target || sending}
                  onClick={handleSend}
                >
                  {sending ? <CircularProgress size={18} /> : <SendIcon fontSize="small" />}
                </IconButton>
              </InputAdornment>
            ),
          }}
        />
      </Box>
    </Paper>
  );
}
