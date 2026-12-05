import React from 'react';
import { useTranslation } from 'react-i18next';
import CrudManager from '../../components/common/CrudManager';
import useOptions from '../../hooks/useOptions';
import { ENDPOINTS } from '../../services/endpoints';
import { ROLES } from '../../utils/constants';
import { fullName, capitalize } from '../../utils/helpers';
import { Box, Chip, Stack, Typography } from '@mui/material';
import { UserAvatar } from '../../components/common/ImageUpload';
import { roleMeta } from '../../utils/roles';

function Users() {
    const { t } = useTranslation();
    // users.departmentId (auth-service) -> departments (academic-service)
    const departmentOptions = useOptions(
        ENDPOINTS.departments.list,
        (d) => `${d.name} (${d.code})`,
        { page: 1, limit: 100 },
        (d) => String(d.id)
    );

    const formFields = [
        {
            // Picture preview takes the role color until an image is chosen.
            name: 'image',
            label: t('common.image', 'Profile image'),
            type: 'image',
        },
        {
            name: 'email',
            label: t('common.email', 'Email'),
            type: 'email',
            required: true,
        },
        {
            name: 'password',
            label: t('common.password', 'Password'),
            type: 'password',
            required: true,
            createOnly: true,
        },
        {
            name: 'fullName',
            label: t('common.fullName', 'Full Name'),
            type: 'text',
            required: true,
        },
        {
            name: 'role',
            label: t('common.role', 'Role'),
            type: 'select',
            options: [
                {
                    value: 'admin',
                    label: t('roles.admin', 'Admin'),
                },
                {
                    value: 'staff',
                    label: t('roles.staff', 'Staff'),
                },
                {
                    value: 'teacher',
                    label: t('roles.teacher', 'Teacher'),
                },
                {
                    value: 'student',
                    label: t('roles.student', 'Student'),
                },
            ],
            required: true,
        },
        {
            name: 'status',
            label: t('common.status', 'Status'),
            type: 'select',
            options: [
                {
                    value: 'active',
                    label: t('status.active', 'Active'),
                },
                {
                    value: 'suspended',
                    label: t('status.suspended', 'Suspended'),
                },
            ],
            required: true,
        },
        {
            name: 'departmentId',
            label: t('nav.department', 'Department'),
            type: 'select',
            options: departmentOptions,
        },
    ];

    return (
        <CrudManager
            title={t('users.title', 'Users')}
            endpoint={ENDPOINTS.auth}
            formFields={formFields}
            // Empty select = no department (send null so an edit can clear it).
            transformSubmit={(v) => ({
                ...v,
                departmentId: v.departmentId ? Number(v.departmentId) : null,
                // An emptied picture is sent as null so editing can remove it.
                image: v.image || null,
            })}
            writeRoles={[ROLES.ADMIN]}
            deleteRoles={[ROLES.ADMIN]}
            columns={[
                {
                    id: 'index',
                    label: '#',
                    render: (_, __, index) => index + 1,
                },
                {
                    id: 'fullName',
                    label: t('common.user', 'User'),
                    render: (row) => (
                        <Stack direction="row" spacing={1.5} alignItems="center">
                            <UserAvatar
                                image={row.image}
                                name={row.fullName || fullName(row)}
                                role={row.role}
                                size={36}
                            />
                            <Box sx={{ minWidth: 0 }}>
                                <Typography variant="body2" fontWeight={600} noWrap>
                                    {row.fullName || fullName(row)}
                                </Typography>
                                <Typography variant="caption" color="text.secondary" noWrap>
                                    {row.email}
                                </Typography>
                            </Box>
                        </Stack>
                    ),
                },
                {
                    id: 'role',
                    label: t('common.role', 'Role'),
                    render: (row) => {
                        const meta = roleMeta(row.role);
                        const Icon = meta.icon;
                        return (
                            <Chip
                                size="small"
                                variant="outlined"
                                color={meta.color}
                                icon={<Icon fontSize="small" />}
                                label={t(`roles.${row.role}`, capitalize(row.role || ''))}
                            />
                        );
                    },
                },
                {
                    id: 'department',
                    label: t('nav.department', 'Department'),
                    render: (row) => row.department?.name || '—',
                },
                {
                    id: 'status',
                    label: t('common.status', 'Status'),
                    render: (row) => (
                        <Chip
                            size="small"
                            color={row.status === 'suspended' ? 'default' : 'success'}
                            variant={row.status === 'suspended' ? 'outlined' : 'filled'}
                            label={t(`status.${row.status}`, capitalize(row.status || 'active'))}
                        />
                    ),
                },
            ]}
        />
    );
}

export default Users;