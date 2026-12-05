import React, { useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import {
  Box,
  Paper,
  Typography,
  Chip,
  Stack,
  Divider,
  Grid,
  Skeleton,
  Button,
  Badge,
  IconButton,
  Tooltip,
  CircularProgress,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import PhotoCameraIcon from '@mui/icons-material/PhotoCameraOutlined';
import DeleteIcon from '@mui/icons-material/DeleteOutline';
import MailIcon from '@mui/icons-material/MailOutline';
import FingerprintIcon from '@mui/icons-material/Fingerprint';
import EventIcon from '@mui/icons-material/EventOutlined';
import LoginIcon from '@mui/icons-material/LoginOutlined';
import VerifiedIcon from '@mui/icons-material/VerifiedUserOutlined';
import { useTranslation } from 'react-i18next';
import useAuth from '../../hooks/useAuth';
import useFetch from '../../hooks/useFetch';
import api, { unwrap } from '../../services/api';
import { ENDPOINTS } from '../../services/endpoints';
import { capitalize, formatDate, formatDateTime, getApiError } from '../../utils/helpers';
import { showSnackbar } from '../../redux/actions';
import { roleMeta } from '../../utils/roles';
import { UserAvatar, fileToAvatarDataUrl } from '../../components/common/ImageUpload';

function InfoItem({ icon: Icon, label, value, loading }) {
  return (
    <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0 }}>
      <Box
        sx={{
          width: 36,
          height: 36,
          borderRadius: 1.5,
          display: 'grid',
          placeItems: 'center',
          bgcolor: 'action.hover',
          color: 'text.secondary',
          flexShrink: 0,
        }}
      >
        <Icon fontSize="small" />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="caption" color="text.secondary" display="block">
          {label}
        </Typography>
        <Typography variant="body2" fontWeight={500} noWrap>
          {loading ? <Skeleton width={120} /> : value || '—'}
        </Typography>
      </Box>
    </Stack>
  );
}

export default function Profile() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const { user, setUser } = useAuth();
  const { data, loading, refetch } = useFetch(ENDPOINTS.auth.me);
  const me = data?.user || data || user || {};
  const meta = roleMeta(me.role);
  const RoleIcon = meta.icon;
  const inputRef = useRef(null);
  const [saving, setSaving] = useState(false);

  const saveImage = async (image) => {
    setSaving(true);
    try {
      const res = await api.put(ENDPOINTS.auth.myImage, { image });
      const updated = unwrap(res);
      setUser?.({ ...user, ...updated });
      await refetch();
      dispatch(
        showSnackbar(image ? t('profile.imageSaved', 'Profile image updated') : t('profile.imageRemoved', 'Profile image removed'))
      );
    } catch (err) {
      dispatch(showSnackbar({ message: getApiError(err), severity: 'error' }));
    } finally {
      setSaving(false);
    }
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      await saveImage(await fileToAvatarDataUrl(file));
    } catch (err) {
      dispatch(showSnackbar({ message: err.message, severity: 'error' }));
    }
  };

  const isActive = (me.status || 'active') === 'active';

  return (
    <Box sx={{ maxWidth: 880, mx: 'auto' }}>
      <Typography variant="h5" sx={{ mb: 2 }}>
        {t('nav.profile')}
      </Typography>

      <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
        {/* Role-colored banner */}
        <Box
          sx={(theme) => ({
            height: 112,
            background: `linear-gradient(120deg, ${alpha(theme.palette[meta.color].main, 0.55)} 0%, ${alpha(
              theme.palette[meta.color].dark,
              0.25
            )} 60%, ${alpha(theme.palette.primary.main, 0.15)} 100%)`,
          })}
        />

        <Box sx={{ px: { xs: 2, sm: 4 }, pb: 3 }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={{ xs: 1.5, sm: 3 }}
            alignItems={{ xs: 'center', sm: 'flex-end' }}
            sx={{ mt: '-56px' }}
          >
            <Badge
              overlap="circular"
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              badgeContent={
                <Tooltip title={t('common.uploadImage', 'Upload image')}>
                  <span>
                    <IconButton
                      size="small"
                      disabled={saving}
                      onClick={() => inputRef.current?.click()}
                      sx={{
                        bgcolor: 'background.paper',
                        border: 1,
                        borderColor: 'divider',
                        '&:hover': { bgcolor: 'action.hover' },
                      }}
                    >
                      {saving ? <CircularProgress size={18} /> : <PhotoCameraIcon fontSize="small" />}
                    </IconButton>
                  </span>
                </Tooltip>
              }
            >
              <UserAvatar
                image={me.image}
                name={me.fullName}
                role={me.role}
                size={112}
                sx={{ border: 4, borderColor: 'background.paper', boxShadow: 3 }}
              />
            </Badge>

            <Box sx={{ flexGrow: 1, textAlign: { xs: 'center', sm: 'left' }, pb: { sm: 1 }, minWidth: 0 }}>
              <Typography variant="h5" fontWeight={700} noWrap>
                {loading && !me.fullName ? <Skeleton width={200} /> : me.fullName}
              </Typography>
              <Stack
                direction="row"
                spacing={1}
                justifyContent={{ xs: 'center', sm: 'flex-start' }}
                alignItems="center"
                sx={{ mt: 0.5, flexWrap: 'wrap' }}
              >
                <Chip
                  size="small"
                  color={meta.color}
                  icon={<RoleIcon fontSize="small" />}
                  label={t(`roles.${me.role}`, capitalize(me.role || meta.label))}
                />
                <Chip
                  size="small"
                  variant="outlined"
                  color={isActive ? 'success' : 'default'}
                  label={t(`status.${me.status || 'active'}`, capitalize(me.status || 'active'))}
                />
              </Stack>
            </Box>

            <Stack direction="row" spacing={1} sx={{ pb: { sm: 1 } }}>
              <Button
                size="small"
                variant="contained"
                startIcon={<PhotoCameraIcon />}
                disabled={saving}
                onClick={() => inputRef.current?.click()}
              >
                {me.image ? t('profile.changePhoto', 'Change photo') : t('profile.addPhoto', 'Add photo')}
              </Button>
              {me.image && (
                <Button
                  size="small"
                  color="error"
                  variant="outlined"
                  startIcon={<DeleteIcon />}
                  disabled={saving}
                  onClick={() => saveImage(null)}
                >
                  {t('common.remove', 'Remove')}
                </Button>
              )}
            </Stack>
          </Stack>

          {meta.blurb && (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ mt: 2, textAlign: { xs: 'center', sm: 'left' } }}
            >
              {t(`profile.roleBlurb.${me.role}`, meta.blurb)}
            </Typography>
          )}

          <Divider sx={{ my: 3 }} />

          <Typography variant="overline" color="text.secondary">
            {t('profile.accountDetails', 'Account details')}
          </Typography>
          <Grid container spacing={2.5} sx={{ mt: 0.5 }}>
            <Grid item xs={12} sm={6}>
              <InfoItem icon={MailIcon} label={t('common.email', 'Email')} value={me.email} loading={loading && !me.email} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <InfoItem icon={FingerprintIcon} label={t('profile.userId', 'User ID')} value={me.id} loading={loading && !me.id} />
            </Grid>
            <Grid item xs={12} sm={6}>
              <InfoItem
                icon={VerifiedIcon}
                label={t('common.role', 'Role')}
                value={t(`roles.${me.role}`, capitalize(me.role || ''))}
                loading={loading && !me.role}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <InfoItem
                icon={LoginIcon}
                label={t('profile.lastLogin', 'Last sign-in')}
                value={me.lastLoginAt ? formatDateTime(me.lastLoginAt) : null}
                loading={loading}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <InfoItem
                icon={EventIcon}
                label={t('profile.memberSince', 'Member since')}
                value={me.createdAt ? formatDate(me.createdAt, 'MMM D, YYYY') : null}
                loading={loading}
              />
            </Grid>
          </Grid>
        </Box>
      </Paper>

      <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={handleFile} />
    </Box>
  );
}
