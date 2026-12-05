import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Typography,
  Alert,
  Chip,
  Button,
  Stack,
  TextField,
  MenuItem,
  CircularProgress,
  Tooltip,
  IconButton,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import QrCode2Icon from '@mui/icons-material/QrCode2';
import { QRCodeSVG } from 'qrcode.react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import DataTable from '../../components/common/DataTable';
import Modal from '../../components/common/Modal';
import useFetch from '../../hooks/useFetch';
import useAuth from '../../hooks/useAuth';
import useOptions, { optionLabel } from '../../hooks/useOptions';
import api, { unwrap } from '../../services/api';
import { ENDPOINTS } from '../../services/endpoints';
import { formatDateTime, fullName, getApiError } from '../../utils/helpers';
import { ROLES } from '../../utils/constants';

const STATUS_COLORS = { completed: 'success', pending: 'warning', expired: 'error' };
const POLL_MS = 4000;

const EMPTY_FORM = { studentId: '', amount: '', currency: 'USD', description: '' };

export default function Payment() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const { user } = useAuth();
  const isStudent = user?.role === ROLES.STUDENT;
  const userName = user?.fullName || user?.name || '';

  // Every payment belongs to a student (payments.studentId -> students.id).
  // Keep the raw rows too so a signed-in student can be matched to their
  // own student record (students.userId -> users.id).
  const [studentRows, setStudentRows] = useState([]);
  const studentOptions = useOptions(
    ENDPOINTS.students.list,
    (s) => `${s.studentCode} — ${fullName(s)}`
  );
  useEffect(() => {
    if (!isStudent) return undefined;
    let alive = true;
    api
      .get(ENDPOINTS.students.list, { params: { page: 1, limit: 100 } })
      .then((res) => alive && setStudentRows(unwrap(res) || []))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [isStudent]);

  // The student record that belongs to the signed-in user (role: student).
  const selfStudent = useMemo(() => {
    if (!isStudent || !user) return null;
    const byUser = studentRows.find((s) => s.userId != null && String(s.userId) === String(user.id));
    if (byUser) return byUser;
    const name = userName.trim().toLowerCase();
    return name ? studentRows.find((s) => fullName(s).trim().toLowerCase() === name) || null : null;
  }, [isStudent, user, userName, studentRows]);
  const selfStudentId = selfStudent ? String(selfStudent.id) : '';

  // ?studentId=… filters the list to one student's payments; the Students
  // page links here with it set.
  const [searchParams, setSearchParams] = useSearchParams();
  // A student only ever sees their own payments.
  const studentFilter = isStudent ? selfStudentId : searchParams.get('studentId') || '';
  const setStudentFilter = (value) => {
    setPage(1);
    setSearchParams(value ? { studentId: value } : {}, { replace: true });
  };

  const { data: rawData, meta, loading, error, refetch } = useFetch(ENDPOINTS.payments.list, {
    params: { page, limit, studentId: studentFilter || undefined },
  });
  // Until the student's own record is resolved, show nothing rather than
  // everyone's payments.
  const data = isStudent && !selfStudentId ? [] : rawData;

  // Create-payment form
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState('');

  // Active QR dialog (freshly created or reopened pending payment)
  const [active, setActive] = useState(null);
  const [pollError, setPollError] = useState('');
  const [now, setNow] = useState(Date.now());

  const openForm = () => {
    setForm({ ...EMPTY_FORM, studentId: isStudent ? selfStudentId : '' });
    setFormError('');
    setFormOpen(true);
  };

  const handleCreate = async () => {
    const amount = Number(form.amount);
    if (!form.studentId) {
      setFormError(
        isStudent
          ? 'Your account is not linked to a student record — please contact the school office'
          : 'Select the student this payment is for'
      );
      return;
    }
    if (!amount || amount <= 0) {
      setFormError('Amount must be a positive number');
      return;
    }
    if (form.currency === 'KHR' && !Number.isInteger(amount)) {
      setFormError('KHR amounts must be whole numbers');
      return;
    }
    setCreating(true);
    setFormError('');
    try {
      const res = await api.post(ENDPOINTS.payments.create, {
        studentId: Number(form.studentId),
        amount,
        currency: form.currency,
        description: form.description || undefined,
      });
      setActive(unwrap(res));
      setPollError('');
      setFormOpen(false);
      refetch();
    } catch (err) {
      setFormError(getApiError(err));
    } finally {
      setCreating(false);
    }
  };

  const checkStatus = useCallback(async (md5) => {
    try {
      const res = await api.get(ENDPOINTS.payments.check(md5));
      const updated = unwrap(res);
      setPollError('');
      setActive((prev) => (prev && prev.md5 === updated.md5 ? updated : prev));
      if (updated.status !== 'pending') refetch();
      return updated;
    } catch (err) {
      setPollError(getApiError(err));
      return null;
    }
  }, [refetch]);

  // While the QR dialog shows a pending payment, poll Bakong for settlement.
  useEffect(() => {
    if (!active || active.status !== 'pending') return undefined;
    const poll = setInterval(() => checkStatus(active.md5), POLL_MS);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [active, checkStatus]);

  const handleForceComplete = async () => {
    if (!active) return;
    try {
      const res = await api.post(ENDPOINTS.payments.forceComplete(active.md5));
      setActive(unwrap(res));
      setPollError('');
      refetch();
    } catch (err) {
      setPollError(getApiError(err));
    }
  };

  const secondsLeft = active?.expire ? Math.max(0, Math.round((Number(active.expire) - now) / 1000)) : null;

  return (
    <Box>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
        <Typography variant="h5">{t('nav.payments')}</Typography>
        <Button variant="contained" startIcon={<AddIcon />} onClick={openForm}>
          New payment
        </Button>
      </Stack>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {isStudent ? (
        <TextField
          label="Student"
          size="small"
          sx={{ mb: 2, minWidth: 260 }}
          value={selfStudent ? `${selfStudent.studentCode} — ${fullName(selfStudent)}` : userName}
          InputProps={{ readOnly: true }}
        />
      ) : (
        <TextField
          label="Student"
          select
          size="small"
          sx={{ mb: 2, minWidth: 260 }}
          value={studentFilter}
          onChange={(e) => setStudentFilter(e.target.value)}
        >
          <MenuItem value="">All students</MenuItem>
          {studentOptions.map((o) => (
            <MenuItem key={o.value} value={String(o.value)}>
              {o.label}
            </MenuItem>
          ))}
        </TextField>
      )}

      <DataTable
        columns={[
          { id: 'id', label: '#' },
          { id: 'payment_id', label: 'Payment ID' },
          {
            id: 'student',
            label: 'Student',
            minWidth: 160,
            render: (r) =>
              r.student
                ? `${r.student.fullName} (${r.student.studentCode})`
                : optionLabel(studentOptions, r.studentId),
          },
          {
            id: 'amount',
            label: 'Amount',
            align: 'right',
            render: (r) => `${Number(r.amount).toFixed(2)} ${r.currency || ''}`,
          },
          { id: 'description', label: 'Description', minWidth: 160 },
          {
            id: 'status',
            label: 'Status',
            render: (r) => (
              <Chip size="small" label={r.status} color={STATUS_COLORS[r.status] || 'default'} />
            ),
          },
          {
            id: 'paidAt',
            label: 'Paid at',
            render: (r) => (r.paidAt ? formatDateTime(Number(r.paidAt)) : '—'),
          },
          {
            id: 'actions',
            label: '',
            align: 'right',
            render: (r) =>
              r.status === 'pending' && r.qr ? (
                <Tooltip title="Show KHQR">
                  <IconButton
                    size="small"
                    onClick={() => {
                      setActive(r);
                      setPollError('');
                    }}
                  >
                    <QrCode2Icon fontSize="small" />
                  </IconButton>
                </Tooltip>
              ) : null,
          },
        ]}
        rows={data || []}
        meta={meta}
        loading={loading}
        onPageChange={setPage}
        onLimitChange={(l) => {
          setLimit(l);
          setPage(1);
        }}
      />

      {/* Create payment */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="New Bakong payment"
        actions={
          <>
            <Button onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="contained" onClick={handleCreate} disabled={creating}>
              {creating ? <CircularProgress size={22} /> : 'Generate KHQR'}
            </Button>
          </>
        }
      >
        <Stack spacing={2} sx={{ mt: 1 }}>
          {formError && <Alert severity="error">{formError}</Alert>}
          {isStudent ? (
            <TextField
              label="Student"
              required
              fullWidth
              value={selfStudent ? `${selfStudent.studentCode} — ${fullName(selfStudent)}` : userName}
              InputProps={{ readOnly: true }}
              helperText="You are paying for yourself"
            />
          ) : (
            <TextField
              label="Student"
              select
              required
              fullWidth
              autoFocus
              value={form.studentId}
              onChange={(e) => setForm((f) => ({ ...f, studentId: e.target.value }))}
              helperText="The student this payment belongs to (e.g. course registration fee)"
            >
              {studentOptions.map((o) => (
                <MenuItem key={o.value} value={String(o.value)}>
                  {o.label}
                </MenuItem>
              ))}
            </TextField>
          )}
          <Stack direction="row" spacing={2}>
            <TextField
              label="Amount"
              type="number"
              fullWidth
              value={form.amount}
              onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
            />
            <TextField
              label="Currency"
              select
              sx={{ minWidth: 120 }}
              value={form.currency}
              onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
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
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          />
        </Stack>
      </Modal>

      {/* KHQR display + live status */}
      <Modal
        open={Boolean(active)}
        onClose={() => setActive(null)}
        title="Scan with Bakong"
        actions={
          <>
            {active?.status === 'pending' && !isStudent && (
              <Button color="warning" onClick={handleForceComplete}>
                Force complete (test)
              </Button>
            )}
            <Button variant="contained" onClick={() => setActive(null)}>
              Close
            </Button>
          </>
        }
      >
        {active && (
          <Stack spacing={2} alignItems="center" sx={{ py: 1 }}>
            <Typography variant="h6">
              {Number(active.amount).toFixed(2)} {active.currency}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {active.student
                ? `${active.student.fullName} (${active.student.studentCode})`
                : optionLabel(studentOptions, active.studentId)}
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
                This QR has expired — create a new payment.
              </Alert>
            )}
            {pollError && (
              <Alert severity="warning" sx={{ width: '100%' }}>
                Status check failed: {pollError}
              </Alert>
            )}
            <Typography variant="caption" color="text.secondary">
              md5: {active.md5}
            </Typography>
          </Stack>
        )}
      </Modal>
    </Box>
  );
}
