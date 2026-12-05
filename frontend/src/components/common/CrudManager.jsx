import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import {
  Box,
  Stack,
  Typography,
  IconButton,
  InputAdornment,
  TextField,
  Tooltip,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/EditOutlined';
import DeleteIcon from '@mui/icons-material/DeleteOutline';
import SearchIcon from '@mui/icons-material/Search';
import api, { unwrap, unwrapMeta } from '../../services/api';
import { cleanParams, getApiError } from '../../utils/helpers';
import { showSnackbar } from '../../redux/actions';
import { DEFAULT_PAGE_SIZE } from '../../utils/constants';
import useAuth from '../../hooks/useAuth';
import Button from './Button';
import Input from './Input';
import Modal from './Modal';
import DataTable from './DataTable';
import ImageUpload from './ImageUpload';

/**
 * Config-driven CRUD screen used by the entity pages (students, teachers, …).
 *
 * endpoint:   ENDPOINTS group, e.g. ENDPOINTS.students ({ list, create, update(id), delete(id) })
 * columns:    DataTable columns
 * formFields: [{ name, label, type, options, required, validate?(value), half?, createOnly? }]
 *             createOnly fields are shown (and validated) only when adding a new row.
 *             readOnly fields (e.g. server-generated codes) are displayed but never
 *             edited, validated or sent; on a new row they read "Auto-generated".
 * filters:    [{ name, label, type, options, inputProps? }] rendered above the table.
 *             type defaults to 'select' (needs `options`); 'number' / 'text'
 *             render a free-typed box whose value is debounced before it
 *             reaches the query, so typing does not fire a request per keystroke.
 * rowActions: [{ key, icon, title, color?, onClick(row, { refresh }), hidden?(row) }]
 *             extra buttons shown before edit/delete in the actions column.
 *             Call refresh() after an action that changed the row.
 * writeRoles / deleteRoles: roles allowed to create+edit / delete
 */
export default function CrudManager({
  title,
  endpoint,
  columns,
  formFields = [],
  filters = [],
  rowActions = [],
  searchable = true,
  writeRoles,
  deleteRoles,
  transformSubmit = (v) => v,
}) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const { user } = useAuth();

  const canWrite = !writeRoles || writeRoles.includes(user?.role);
  const canDelete = !deleteRoles || deleteRoles.includes(user?.role);

  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState({ page: 1, limit: DEFAULT_PAGE_SIZE, search: '' });
  const [searchInput, setSearchInput] = useState('');
  const [filterInputs, setFilterInputs] = useState({}); // typed (non-select) filters

  const [editing, setEditing] = useState(null); // null | {} (new) | row (edit)
  const [deleting, setDeleting] = useState(null);
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const emptyForm = useMemo(
    () => Object.fromEntries(formFields.map((f) => [f.name, f.default ?? ''])),
    [formFields]
  );

  const fetchList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(endpoint.list, { params: cleanParams(query) });
      setRows(unwrap(res) || []);
      setMeta(unwrapMeta(res) || null);
    } catch (err) {
      dispatch(showSnackbar({ message: getApiError(err), severity: 'error' }));
    } finally {
      setLoading(false);
    }
  }, [endpoint, query, dispatch]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  // Debounced search box.
  useEffect(() => {
    const id = setTimeout(() => {
      setQuery((q) => (q.search === searchInput ? q : { ...q, search: searchInput, page: 1 }));
    }, 400);
    return () => clearTimeout(id);
  }, [searchInput]);

  // Debounced typed filters (number/text). Returning the SAME query object when
  // nothing actually changed matters: query is a dependency of fetchList, so a
  // fresh object here would re-fire the request on every render.
  useEffect(() => {
    const id = setTimeout(() => {
      setQuery((q) => {
        const changed = Object.entries(filterInputs).some(([k, v]) => (q[k] ?? '') !== v);
        return changed ? { ...q, ...filterInputs, page: 1 } : q;
      });
    }, 400);
    return () => clearTimeout(id);
  }, [filterInputs]);

  const openForm = (row) => {
    setValues(row ? { ...emptyForm, ...pickFields(row, formFields) } : emptyForm);
    setErrors({});
    setEditing(row || {});
  };

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => (prev[name] ? { ...prev, [name]: '' } : prev));
  };

  // Hide createOnly fields (e.g. initial password) when editing an existing row.
  const visibleFields = editing?.id ? formFields.filter((f) => !f.createOnly) : formFields;

  const validateForm = () => {
    const next = {};
    for (const f of visibleFields) {
      if (f.readOnly) continue;
      const v = values[f.name];
      if (f.required && (v === '' || v === undefined || v === null)) {
        next[f.name] = t('common.required', 'This field is required');
      } else if (f.validate) {
        const err = f.validate(v, values);
        if (err) next[f.name] = err;
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = async () => {
    if (!validateForm()) return;
    setSaving(true);
    try {
      const editable = Object.fromEntries(
        Object.entries(values).filter(([k]) => !formFields.find((f) => f.name === k)?.readOnly)
      );
      const payload = transformSubmit(cleanParams(editable));
      if (editing?.id) {
        await api.put(endpoint.update(editing.id), payload);
      } else {
        await api.post(endpoint.create, payload);
      }
      dispatch(showSnackbar(t('common.saved', 'Saved successfully')));
      setEditing(null);
      fetchList();
    } catch (err) {
      dispatch(showSnackbar({ message: getApiError(err), severity: 'error' }));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    try {
      await api.delete(endpoint.delete(deleting.id));
      dispatch(showSnackbar(t('common.deleted', 'Deleted successfully')));
      setDeleting(null);
      fetchList();
    } catch (err) {
      dispatch(showSnackbar({ message: getApiError(err), severity: 'error' }));
    } finally {
      setSaving(false);
    }
  };

  const allColumns = useMemo(() => {
    if (!canWrite && !canDelete && rowActions.length === 0) return columns;
    return [
      ...columns,
      {
        id: '__actions',
        label: t('common.actions'),
        align: 'right',
        render: (row) => (
          <Stack direction="row" spacing={0.5} justifyContent="flex-end">
            {rowActions
              .filter((a) => !a.hidden?.(row))
              .map((a) => (
                <Tooltip key={a.key} title={a.title || ''}>
                  <span>
                    <IconButton
                      size="small"
                      color={a.color || 'default'}
                      onClick={() => a.onClick(row, { refresh: fetchList })}
                    >
                      {a.icon}
                    </IconButton>
                  </span>
                </Tooltip>
              ))}
            {canWrite && (
              <IconButton size="small" color="primary" onClick={() => openForm(row)}>
                <EditIcon fontSize="small" />
              </IconButton>
            )}
            {canDelete && (
              <IconButton size="small" color="error" onClick={() => setDeleting(row)}>
                <DeleteIcon fontSize="small" />
              </IconButton>
            )}
          </Stack>
        ),
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columns, canWrite, canDelete, rowActions, fetchList, t]);

  return (
    <Box >
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        alignItems={{ xs: 'stretch', sm: 'center' }}
        justifyContent="space-between"
        sx={{ mb: 2 }}
      >
        <Typography variant="h5">{title}</Typography>
        {canWrite && (
          <Button startIcon={<AddIcon />} onClick={() => openForm(null)}>
            {t('common.add')}
          </Button>
        )}
      </Stack>

      <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} sx={{ mb: 2 }}>
        {searchable && (
          <TextField
            size="small"
            placeholder={t('common.search')}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            sx={{ minWidth: { md: 260 } }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            }}
          />
        )}
        {filters.map((f) => {
          const type = f.type || 'select';
          if (type === 'select') {
            return (
              <Input
                key={f.name}
                type="select"
                allowEmpty
                label={f.label}
                options={f.options}
                value={query[f.name] ?? ''}
                onChange={(e) => setQuery((q) => ({ ...q, [f.name]: e.target.value, page: 1 }))}
                sx={{ minWidth: 160, m: 0 }}
                margin="none"
              />
            );
          }
          return (
            <Input
              key={f.name}
              type={type}
              label={f.label}
              value={filterInputs[f.name] ?? ''}
              onChange={(e) =>
                setFilterInputs((s) => ({ ...s, [f.name]: e.target.value }))
              }
              inputProps={f.inputProps}
              sx={{ minWidth: 130, m: 0 }}
              margin="none"
            />
          );
        })}
      </Stack>

      <DataTable
        rows={rows}
        columns={allColumns}
        loading={loading}
        page={query.page}
        limit={query.limit}
        meta={meta}
        onPageChange={(page) => setQuery((q) => ({ ...q, page }))}
        onLimitChange={(limit) => setQuery((q) => ({ ...q, limit, page: 1 }))}
      />

      {/* Create / edit dialog */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? `${t('common.edit')} — ${title}` : `${t('common.add')} — ${title}`}
        actions={
          <>
            <Button variant="text" color="inherit" onClick={() => setEditing(null)}>
              {t('common.cancel')}
            </Button>
            <Button loading={saving} onClick={handleSave}>
              {t('common.save')}
            </Button>
          </>
        }
      >
        <Box
          sx={{
            display: 'grid',
            gap: 1,
            gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
          }}
        >
          {visibleFields.map((f) => (
            <Box key={f.name} sx={{ gridColumn: f.half ? 'auto' : { xs: 'auto', sm: '1 / -1' } }}>
              {f.type === 'image' ? (
                <ImageUpload
                  name={f.name}
                  label={f.label}
                  value={values[f.name] || ''}
                  onChange={handleFieldChange}
                  fullName={values.fullName}
                  role={values.role}
                  error={Boolean(errors[f.name])}
                  helperText={errors[f.name] || f.helperText || ''}
                />
              ) : (
              <Input
                name={f.name}
                label={f.label + (f.required && !f.readOnly ? ' *' : '')}
                disabled={f.readOnly}
                placeholder={f.readOnly && !editing?.id ? t('common.autoGenerated', 'Auto-generated') : undefined}
                InputLabelProps={f.readOnly ? { shrink: true } : undefined}
                type={f.type || 'text'}
                options={f.options || []}
                allowEmpty={!f.required}
                inputProps={f.inputProps}
                value={values[f.name] ?? ''}
                onChange={handleFieldChange}
                error={Boolean(errors[f.name])}
                helperText={errors[f.name] || f.helperText || ''}
              />
              )}
            </Box>
          ))}
        </Box>
      </Modal>

      {/* Delete confirmation */}
      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title={t('common.delete')}
        maxWidth="xs"
        actions={
          <>
            <Button variant="text" color="inherit" onClick={() => setDeleting(null)}>
              {t('common.cancel')}
            </Button>
            <Button color="error" loading={saving} onClick={handleDelete}>
              {t('common.delete')}
            </Button>
          </>
        }
      >
        <Typography>{t('common.confirmDelete')}</Typography>
      </Modal>
    </Box>
  );
}

function pickFields(row, formFields) {
  const out = {};
  for (const f of formFields) {
    const v = row[f.name];
    out[f.name] = v === null || v === undefined ? '' : v;
  }
  return out;
}
