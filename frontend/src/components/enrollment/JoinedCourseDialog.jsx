import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  Divider,
  Stack,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import CheckCircleIcon from '@mui/icons-material/CheckCircleRounded';
import PaymentsIcon from '@mui/icons-material/PaymentsOutlined';
import ScheduleIcon from '@mui/icons-material/ScheduleOutlined';
import { formatMoney } from '../../utils/helpers';
import { termLabel } from '../../utils/constants';

function Row({ label, value, strong }) {
  return (
    <Stack direction="row" justifyContent="space-between" sx={{ py: 0.75 }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body2" fontWeight={strong ? 700 : 500}>
        {value}
      </Typography>
    </Stack>
  );
}

/**
 * Shown right after a student joins a course. For a paid course it asks
 * whether to pay now (opens the KHQR payment popup) or later (the Pay button
 * stays on the Courses page).
 *
 * joined: { course, academicYear, term } | null
 */
export default function JoinedCourseDialog({ joined, onPayNow, onPayLater }) {
  const { t } = useTranslation();
  const course = joined?.course;
  const price = Number(course?.price) || 0;
  const needsPayment = price > 0;

  return (
    <Dialog open={Boolean(joined)} onClose={onPayLater} maxWidth="xs" fullWidth>
      <DialogContent sx={{ pt: 4, textAlign: 'center' }}>
        <Box
          sx={(theme) => ({
            width: 72,
            height: 72,
            mx: 'auto',
            mb: 2,
            borderRadius: '50%',
            display: 'grid',
            placeItems: 'center',
            bgcolor: alpha(theme.palette.success.main, 0.15),
            color: 'success.main',
          })}
        >
          <CheckCircleIcon sx={{ fontSize: 44 }} />
        </Box>
        <Typography variant="h6" fontWeight={700}>
          {t('enrollment.joinedTitle', 'You joined the course!')}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          {course ? `${course.code} — ${course.title}` : ''}
        </Typography>

        <Box
          sx={{
            mt: 3,
            px: 2,
            py: 1,
            borderRadius: 2,
            border: 1,
            borderColor: 'divider',
            textAlign: 'left',
          }}
        >
          <Row label={t('enrollment.academicYear', 'Academic year')} value={joined?.academicYear || '—'} />
          <Row label={t('enrollment.term', 'Term')} value={termLabel(joined?.term)} />
          <Divider sx={{ my: 0.5 }} />
          <Row
            label={t('payment.amountDue', 'Amount due')}
            value={needsPayment ? `${formatMoney(price)} USD` : t('payment.free', 'Free')}
            strong
          />
        </Box>

        {needsPayment && (
          <Alert severity="warning" icon={<ScheduleIcon fontSize="inherit" />} sx={{ mt: 2, textAlign: 'left' }}>
            {t(
              'enrollment.payPrompt',
              'Your payment for this course is pending. Pay now with KHQR, or pay later from the Pay button on the Courses page.'
            )}
          </Alert>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
        {needsPayment ? (
          <>
            <Button fullWidth variant="outlined" color="inherit" startIcon={<ScheduleIcon />} onClick={onPayLater}>
              {t('payment.payLater', 'Pay later')}
            </Button>
            <Button fullWidth variant="contained" startIcon={<PaymentsIcon />} onClick={onPayNow}>
              {t('payment.payNow', 'Pay now')}
            </Button>
          </>
        ) : (
          <Button fullWidth variant="contained" onClick={onPayLater}>
            {t('common.done', 'Done')}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
