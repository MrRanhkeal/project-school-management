import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { QRCodeSVG } from 'qrcode.react';
import Modal from '../common/Modal';
import useAuth from '../../hooks/useAuth';
import api, { unwrap } from '../../services/api';
import { ENDPOINTS } from '../../services/endpoints';
import { formatDateTime, fullName, getApiError } from '../../utils/helpers';

const POLL_MS = 4000;

/**
 * Popup for a signed-in student to pay for a course with Bakong KHQR,
 * without leaving the Courses page.
 *
 * Step 1: form pre-filled with the student's own record and the course price.
 * Step 2: the generated KHQR, polled until it is paid or expires.
 */
export default function CoursePaymentDialog({ open, course, onClose, onPaid }) {
  const { user } = useAuth();
  const userName = user?.fullName || user?.name || '';

  // Resolve the student record linked to the signed-in user.
  const [students, setStudents] = useState([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  useEffect(() => {
    if (!open || students.length) return undefined;
    let alive = true;
    setStudentsLoading(true);
    api
      .get(ENDPOINTS.students.list, { params: { page: 1, limit: 100 } })
      .then((res) => alive && setStudents(unwrap(res) || []))
      .catch(() => {})
      .finally(() => alive && setStudentsLoading(false));
    return () => {
      alive = false;
    };
  }, [open, students.length]);

  const selfStudent = useMemo(() => {
    if (!user) return null;
    const byUser = students.find((s) => s.userId != null && String(s.userId) === String(user.id));
    if (byUser) return byUser;
    const name = userName.trim().toLowerCase();
    return name ? students.find((s) => fullName(s).trim().toLowerCase() === name) || null : null;
  }, [user, userName, students]);

  // Form state
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState('');

  // QR state
  const [active, setActive] = useState(null);
  const [pollError, setPollError] = useState('');
  const [now, setNow] = useState(Date.now());

  // Reset every time the popup opens for a course.
  useEffect(() => {
    if (!open || !course) return;
    setAmount(course.price != null ? String(Number(course.price)) : '');
    setCurrency('USD');
    setDescription(`Course ${course.code} — ${course.title}`);
    setFormError('');
    setActive(null);
    setPollError('');
  }, [open, course]);

  const handleCreate = async () => {
    const value = Number(amount);
    if (!selfStudent) {
      setFormError('Your account is not linked to a student record — please contact the school office');
      return;
    }
    if (!value || value <= 0) {
      setFormError('Amount must be a positive number');
      return;
    }
    if (currency === 'KHR' && !Number.isInteger(value)) {
      setFormError('KHR amounts must be whole numbers');
      return;
    }
    setCreating(true);
    setFormError('');
    try {
      const res = await api.post(ENDPOINTS.payments.create, {
        studentId: Number(selfStudent.id),
        amount: value,
        currency,
        description: description || undefined,
      });
      setActive(unwrap(res));
      setPollError('');
    } catch (err) {
      setFormError(getApiError(err));
    } finally {
      setCreating(false);
    }
  };

  const checkStatus = useCallback(
    async (md5) => {
      try {
        const updated = unwrap(await api.get(ENDPOINTS.payments.check(md5)));
        setPollError('');
        setActive((prev) => (prev && prev.md5 === updated.md5 ? updated : prev));
        if (updated.status === 'completed') onPaid?.(updated);
      } catch (err) {
        setPollError(getApiError(err));
      }
    },
    [onPaid]
  );

  useEffect(() => {
    if (!open || !active || active.status !== 'pending') return undefined;
    const poll = setInterval(() => checkStatus(active.md5), POLL_MS);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [open, active, checkStatus]);

  const secondsLeft = active?.expire
    ? Math.max(0, Math.round((Number(active.expire) - now) / 1000))
    : null;

  const studentLabel = selfStudent
    ? `${selfStudent.studentCode} — ${fullName(selfStudent)}`
    : studentsLoading
      ? 'Loading…'
      : userName;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={active ? 'Scan with Bakong' : 'Pay for course'}
      actions={
        active ? (
          <Button variant="contained" onClick={onClose}>
            Close
          </Button>
        ) : (
          <>
            <Button onClick={onClose}>Cancel</Button>
            <Button variant="contained" onClick={handleCreate} disabled={creating || studentsLoading}>
              {creating ? <CircularProgress size={22} /> : 'Generate KHQR'}
            </Button>
          </>
        )
      }
    >
      {!active ? (
        <Stack spacing={2} sx={{ mt: 1 }}>
          {formError && <Alert severity="error">{formError}</Alert>}
          <TextField
            label="Student"
            required
            fullWidth
            value={studentLabel}
            InputProps={{ readOnly: true }}
            helperText="You are paying for yourself"
          />
          <Stack direction="row" spacing={2}>
            <TextField
              label="Amount"
              type="number"
              fullWidth
              value={amount}
              InputProps={{ readOnly: true }}
              helperText="Course price"
            />
            <TextField
              label="Currency"
              select
              sx={{ minWidth: 120 }}
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              <MenuItem value="USD">USD</MenuItem>
              <MenuItem value="KHR">KHR</MenuItem>
            </TextField>
          </Stack>
          <TextField
            label="Description"
            fullWidth
            multiline
            minRows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Stack>
      ) : (
        <Stack spacing={2} alignItems="center" sx={{ py: 1 }}>
          <Typography variant="h6">
            {Number(active.amount).toFixed(2)} {active.currency}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {active.student
              ? `${active.student.fullName} (${active.student.studentCode})`
              : studentLabel}
          </Typography>
          <Box
            sx={{
              p: 2,
              bgcolor: '#fff',
              borderRadius: 2,
              opacity: active.status === 'expired' ? 0.35 : 1,
            }}
          >
            <QRCodeSVG value={active.qr} size={220} />
          </Box>
          {active.status === 'pending' && (
            <Stack spacing={1} alignItems="center">
              <Stack direction="row" spacing={1} alignItems="center">
                <CircularProgress size={16} />
                <Typography variant="body2" color="text.secondary">
                  Waiting for payment…
                  {secondsLeft !== null &&
                    ` expires in ${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`}
                </Typography>
              </Stack>
              <Typography variant="caption" color="text.secondary">
                Scan the QR with any Bakong-enabled banking app.
              </Typography>
            </Stack>
          )}
          {active.status === 'completed' && (
            <Alert severity="success" sx={{ width: '100%' }}>
              Payment received{active.paidAt ? ` at ${formatDateTime(Number(active.paidAt))}` : ''}.
            </Alert>
          )}
          {active.status === 'expired' && (
            <Alert severity="error" sx={{ width: '100%' }}>
              This QR has expired — close and press Pay again.
            </Alert>
          )}
          {pollError && (
            <Alert severity="warning" sx={{ width: '100%' }}>
              Status check failed: {pollError}
            </Alert>
          )}
        </Stack>
      )}
    </Modal>
  );
}
