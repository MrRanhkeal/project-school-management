import React, { useRef, useState } from 'react';
import { Avatar, Badge, Box, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import PhotoCameraIcon from '@mui/icons-material/PhotoCameraOutlined';
import DeleteIcon from '@mui/icons-material/DeleteOutline';
import { useTranslation } from 'react-i18next';
import { getInitials } from '../../utils/helpers';
import { ROLE_META } from '../../utils/roles';

const MAX_SOURCE_BYTES = 5 * 1024 * 1024; // 5 MB before resizing

/**
 * Read an image file, center-crop it to a square and resize to `size` px,
 * returning a JPEG data URL. Keeps the payload small (~20-60 KB) so it fits
 * in the users.image column and the API body limit.
 */
export function fileToAvatarDataUrl(file, size = 256, quality = 0.85) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('Please choose an image file'));
    if (file.size > MAX_SOURCE_BYTES) return reject(new Error('Image must be smaller than 5 MB'));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not load the image'));
      img.onload = () => {
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/** Avatar that shows the user's picture, or role-colored initials. */
export function UserAvatar({ image, name, role, size = 40, sx }) {
  const meta = ROLE_META[role] || ROLE_META.default;
  return (
    <Avatar
      src={image || undefined}
      alt={name || ''}
      sx={{
        width: size,
        height: size,
        fontSize: size * 0.38,
        fontWeight: 600,
        bgcolor: `${meta.color}.main`,
        color: `${meta.color}.contrastText`,
        ...sx,
      }}
    >
      {getInitials(name || 'U')}
    </Avatar>
  );
}

/**
 * Form control for a profile picture. Works like an input:
 * value = data URL (or ''), onChange({ target: { name, value } }).
 */
export default function ImageUpload({
  name = 'image',
  label,
  value,
  onChange,
  fullName,
  role,
  size = 88,
  error,
  helperText,
}) {
  const { t } = useTranslation();
  const inputRef = useRef(null);
  const [localError, setLocalError] = useState('');

  const emit = (v) => onChange?.({ target: { name, value: v } });

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow picking the same file again
    if (!file) return;
    try {
      setLocalError('');
      emit(await fileToAvatarDataUrl(file));
    } catch (err) {
      setLocalError(err.message);
    }
  };

  const message = localError || helperText;

  return (
    <Stack direction="row" spacing={2} alignItems="center" sx={{ py: 1 }}>
      <Badge
        overlap="circular"
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        badgeContent={
          <Tooltip title={t('common.uploadImage', 'Upload image')}>
            <IconButton
              size="small"
              onClick={() => inputRef.current?.click()}
              sx={{
                bgcolor: 'background.paper',
                border: 1,
                borderColor: 'divider',
                '&:hover': { bgcolor: 'action.hover' },
              }}
            >
              <PhotoCameraIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        }
      >
        <UserAvatar image={value} name={fullName} role={role} size={size} />
      </Badge>
      <Box sx={{ minWidth: 0 }}>
        {label && <Typography variant="subtitle2">{label}</Typography>}
        <Typography variant="caption" color="text.secondary" display="block">
          {t('common.imageHint', 'JPG, PNG or WEBP, up to 5 MB. Cropped to a square.')}
        </Typography>
        {value && (
          <Box
            component="button"
            type="button"
            onClick={() => emit('')}
            sx={{
              mt: 0.5,
              p: 0,
              border: 0,
              background: 'none',
              cursor: 'pointer',
              color: 'error.main',
              fontSize: 13,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.5,
            }}
          >
            <DeleteIcon sx={{ fontSize: 16 }} />
            {t('common.removeImage', 'Remove image')}
          </Box>
        )}
        {message && (
          <Typography variant="caption" color={localError || error ? 'error' : 'text.secondary'} display="block">
            {message}
          </Typography>
        )}
      </Box>
      <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={handleFile} />
    </Stack>
  );
}
