import React from 'react';
import { Chip } from '@mui/material';
import { useTranslation } from 'react-i18next';
import CrudManager from '../../components/common/CrudManager';
import useOptions from '../../hooks/useOptions';
import { ENDPOINTS } from '../../services/endpoints';
import { DEPARTMENT_STATUSES, ROLES } from '../../utils/constants';
import { capitalize, fullName } from '../../utils/helpers';

/**
 * Departments (academic-service /api/departments).
 * Teachers and courses pick their department from this list; renaming a
 * department here renames it on them too.
 */
export default function Department() {
  const { t } = useTranslation();
  const teacherOptions = useOptions(
    ENDPOINTS.teachers.list,
    (tch) => `${fullName(tch)} (${tch.teacherCode})`
  );

  return (
    <CrudManager
      title={t('nav.department', 'Departments')}
      endpoint={ENDPOINTS.departments}
      writeRoles={[ROLES.ADMIN, ROLES.STAFF]}
      deleteRoles={[ROLES.ADMIN]}
      // Empty optional fields are dropped by cleanParams; send null so the head
      // of department / description can actually be cleared on edit.
      transformSubmit={(v) => ({ headTeacherId: null, description: null, ...v })}
      columns={[
        { id: 'index', label: '#', render: (_row, _index, rowNumber) => rowNumber },
        { id: 'code', label: 'Code' },
        { id: 'name', label: 'Name', minWidth: 160 },
        {
          id: 'headTeacher',
          label: 'Head of department',
          minWidth: 160,
          render: (r) => (r.headTeacher ? fullName(r.headTeacher) : '—'),
        },
        { id: 'teacherCount', label: 'Teachers', align: 'right', render: (r) => r.teacherCount ?? 0 },
        { id: 'courseCount', label: 'Courses', align: 'right', render: (r) => r.courseCount ?? 0 },
        {
          id: 'description',
          label: 'Description',
          minWidth: 200,
          render: (r) => r.description || '—',
        },
        {
          id: 'status',
          label: 'Status',
          render: (r) => (
            <Chip
              size="small"
              label={capitalize(r.status || 'active')}
              color={r.status === 'inactive' ? 'default' : 'success'}
            />
          ),
        },
      ]}
      filters={[{ name: 'status', label: 'Status', options: DEPARTMENT_STATUSES }]}
      formFields={[
        { name: 'code', label: 'Code', readOnly: true, half: true },
        { name: 'name', label: 'Name', required: true, half: true },
        {
          name: 'headTeacherId',
          label: 'Head of department',
          type: 'select',
          options: teacherOptions,
          half: true,
        },
        { name: 'status', label: 'Status', type: 'select', options: DEPARTMENT_STATUSES, half: true },
        { name: 'description', label: 'Description' },
      ]}
    />
  );
}
