import React, { useCallback, useEffect, useState } from 'react';
import { Button, Chip, Stack } from '@mui/material';
import PaymentsIcon from '@mui/icons-material/PaymentsOutlined';
import GroupAddIcon from '@mui/icons-material/GroupAddOutlined';
import { useTranslation } from 'react-i18next';
import CrudManager from '../../components/common/CrudManager';
import BulkEnrollDialog from '../../components/enrollment/BulkEnrollDialog';
import CoursePaymentDialog from '../../components/payment/CoursePaymentDialog';
import JoinedCourseDialog from '../../components/enrollment/JoinedCourseDialog';
import api, { unwrap } from '../../services/api';
import { showSnackbar } from '../../redux/actions';
import { useDispatch } from 'react-redux';
import useAuth from '../../hooks/useAuth';
import useOptions from '../../hooks/useOptions';
import { ENDPOINTS } from '../../services/endpoints';
import { LEVELS, COURSE_STATUSES, ROLES } from '../../utils/constants';
import { capitalize, fullName, formatMoney } from '../../utils/helpers';
import { isAcademicYear, isNumber } from '../../utils/validators';

const STATUS_COLORS = { open: 'success', closed: 'warning', archived: 'default' };

export default function Course() {
  const { t } = useTranslation();
  // Departments are stored on the row by NAME (see /departments).
  const departmentOptions = useOptions(
    ENDPOINTS.departments.list,
    (d) => `${d.name} (${d.code})`,
    { page: 1, limit: 100, status: 'active' },
    (d) => d.name
  );
  const { user } = useAuth();
  const teacherOptions = useOptions(
    ENDPOINTS.teachers.list,
    (tch) => `${fullName(tch)} (${tch.teacherCode})`
  );
  const classOptions = useOptions(
    ENDPOINTS.classes.list,
    (c) => `${c.name} (${c.academicYear})`
  );

  const canEnroll = [ROLES.ADMIN, ROLES.STAFF,ROLES.STUDENT].includes(user?.role);
  const isStudent = user?.role === ROLES.STUDENT;
  // Student pays for a course in a popup (no navigation to /payments).
  const [paying, setPaying] = useState(null);
  const payForCourse = (course) => setPaying(course);
  const [enrolling, setEnrolling] = useState(null);
  // { course, academicYear, term } right after a student joins -> pay now / later.
  const [joined, setJoined] = useState(null);
  const dispatch = useDispatch();

  // Students: which courses they are already in, to mark them and hide "Join".
  const [myCourseIds, setMyCourseIds] = useState(new Set());
  const loadMine = useCallback(async () => {
    if (!isStudent) return;
    try {
      const res = await api.get(ENDPOINTS.enrollments.mine, { params: { page: 1, limit: 100 } });
      const rows = unwrap(res) || [];
      setMyCourseIds(
        new Set(rows.filter((e) => e.status !== 'dropped').map((e) => String(e.courseId ?? e.course?.id)))
      );
    } catch {
      // Not fatal: the page still works, just without the "Joined" marks.
    }
  }, [isStudent]);
  useEffect(() => {
    loadMine();
  }, [loadMine]);
  const isMine = (row) => myCourseIds.has(String(row.id));

  const handleJoined = (info) => {
    setJoined(info);
    loadMine();
  };
  const handlePayNow = () => {
    const course = joined?.course;
    setJoined(null);
    if (course) setPaying(course);
  };
  const handlePayLater = () => {
    const needsPayment = Number(joined?.course?.price) > 0;
    setJoined(null);
    if (needsPayment) {
      dispatch(
        showSnackbar({
          message: t('payment.payLaterHint', 'Payment pending. Use the Pay button on this page when you are ready.'),
          severity: 'info',
        })
      );
    }
  };

  return (
    <>
      <CrudManager
        title={t('nav.courses')}
        endpoint={ENDPOINTS.courses}
        writeRoles={[ROLES.ADMIN, ROLES.STAFF]}
        deleteRoles={[ROLES.ADMIN]}
        rowActions={
          canEnroll
            ? [
              {
                key: 'bulkEnroll',
                title: t('enrollment.bulkTitle', 'Enroll students'),
                icon: <GroupAddIcon fontSize="small" />,
                color: 'primary',
                // Closed/archived courses cannot take enrollments, and a
                // student cannot join a course twice.
                hidden: (row) => row.status !== 'open' || (isStudent && isMine(row)),
                onClick: (row) => setEnrolling(row),
              },
            ]
            : []
        }
        columns={[
          { id: 'index', label: '#', render: (_row, _index, rowNumber) => rowNumber },
          { id: 'code', label: 'Code' },
          { id: 'title', label: 'Title', minWidth: 180 },
          { id: 'level', label: 'Level', render: (r) => capitalize(r.level) },
          {
            id: 'teacher',
            label: 'Teacher',
            minWidth: 140,
            render: (r) => (r.teacher ? fullName(r.teacher) : '—'),
          },
          { id: 'class', label: 'Class', render: (r) => r.class?.name || '—' },
          { id: 'department', label: 'Department' },
          { id: 'credits', label: 'Credits', align: 'right' },
          // price is a DECIMAL: the API sends it as a string ("120.00"), so it
          // goes through formatMoney rather than being rendered raw.
          {
            id: 'price',
            label: 'Price',
            align: 'right',
            render: (r) => formatMoney(r.price),
          },
          { id: 'academicYear', label: 'Academic year' },
          {
            id: 'status',
            label: 'Status',
            render: (r) => (
              <Stack direction="row" spacing={0.5}>
                <Chip
                  size="small"
                  label={capitalize(r.status || 'open')}
                  color={STATUS_COLORS[r.status] || 'default'}
                />
                {isStudent && isMine(r) && (
                  <Chip size="small" variant="outlined" color="primary" label={t('enrollment.joinedChip', 'Joined')} />
                )}
              </Stack>
            ),
          },
          {
            id: 'Payment',
            label: 'Payment',
            align: 'right',
            render: (r) =>
              isStudent && Number(r.price) > 0 && r.status === 'open' ? (
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<PaymentsIcon fontSize="small" />}
                  onClick={() => payForCourse(r)}
                >
                  Pay {formatMoney(r.price)}
                </Button>
              ) : (
                '—'
              ),
          },
        ]}
        filters={[
          { name: 'level', label: 'Level', options: LEVELS },
          { name: 'teacherId', label: 'Teacher', options: teacherOptions },
          { name: 'classId', label: 'Class', options: classOptions },
          { name: 'status', label: 'Status', options: COURSE_STATUSES },
          {
            name: 'minPrice',
            label: 'Min price',
            type: 'number',
            inputProps: { min: 0, step: '0.01' },
          },
          {
            name: 'maxPrice',
            label: 'Max price',
            type: 'number',
            inputProps: { min: 0, step: '0.01' },
          },
        ]}
        formFields={[
          { name: 'code', label: 'Course code', readOnly: true, half: true },
          { name: 'title', label: 'Title', required: true, half: true },
          { name: 'level', label: 'Level', type: 'select', options: LEVELS, required: true, half: true },
          { name: 'credits', label: 'Credits', type: 'number', half: true, validate: isNumber() },
          {
            name: 'price',
            label: 'Price',
            type: 'number',
            half: true,
            helperText: 'e.g. 120.00 — leave empty for a free course',
            inputProps: { min: 0, step: '0.01' },
            validate: isNumber(),
          },
          { name: 'department', label: 'Department', type: 'select', options: departmentOptions, half: true },
          {
            name: 'academicYear',
            label: 'Academic year',
            half: true,
            helperText: 'e.g. 2025-2026',
            validate: isAcademicYear(),
          },
          { name: 'teacherId', label: 'Teacher', type: 'select', options: teacherOptions, half: true },
          { name: 'classId', label: 'Class', type: 'select', options: classOptions, half: true },
          { name: 'status', label: 'Status', type: 'select', options: COURSE_STATUSES, half: true },
          { name: 'description', label: 'Description' },
        ]}
      />

      <BulkEnrollDialog
        open={Boolean(enrolling)}
        course={enrolling}
        onClose={() => setEnrolling(null)}
        onJoined={handleJoined}
      />

      <JoinedCourseDialog joined={joined} onPayNow={handlePayNow} onPayLater={handlePayLater} />

      <CoursePaymentDialog
        open={Boolean(paying)}
        course={paying}
        onClose={() => setPaying(null)}
      />
    </>
  );
}
