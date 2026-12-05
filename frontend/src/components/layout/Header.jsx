import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AppBar,
  Toolbar,
  IconButton,
  Typography,
  Badge,
  Menu,
  MenuItem,
  Avatar,
  Box,
  Tooltip,
  ListItemIcon,
  Divider,
  List,
  ListItem,
  ListItemText,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import NotificationsIcon from '@mui/icons-material/NotificationsNone';
import DarkModeIcon from '@mui/icons-material/DarkModeOutlined';
import LightModeIcon from '@mui/icons-material/LightModeOutlined';
import TranslateIcon from '@mui/icons-material/Translate';
import LanguageIcon from '@mui/icons-material/Language';
import PersonIcon from '@mui/icons-material/PersonOutline';
import LogoutIcon from '@mui/icons-material/Logout';
import SchoolIcon from '@mui/icons-material/School';
import { toggleSidebar } from '../../redux/actions';
import useNotifications from '../../hooks/useNotifications';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import { useThemeMode } from '../../context/ThemeContext';
import useAuth from '../../hooks/useAuth';
import { getInitials } from '../../utils/helpers';
import { STORAGE_KEYS, DRAWER_WIDTH } from '../../utils/constants';
import NotificationItem from '../../features/notifications/NotificationItem'; 
import KH from 'country-flag-icons/react/3x2/KH';
import UK from 'country-flag-icons/react/3x2/GB'; 
export default function Header() {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { mode, toggleMode } = useThemeMode();
  // The header polls for the whole app; the dashboard panel reads the same store.
  const {
    items: notifications,
    lastSeenAt,
    unreadCount,
    refresh: refreshNotifications,
    markAllRead,
  } = useNotifications({ poll: 60000 });

  const [profileAnchor, setProfileAnchor] = useState(null);
  const [langAnchor, setLangAnchor] = useState(null);
  const [notifAnchor, setNotifAnchor] = useState(null);

  const changeLang = (lng) => {
    i18n.changeLanguage(lng);
    localStorage.setItem(STORAGE_KEYS.LANG, lng);
    setLangAnchor(null);
  };

  const openNotifications = (e) => {
    setNotifAnchor(e.currentTarget);
    refreshNotifications();
  };

  // Closing the list counts as having read it.
  const closeNotifications = () => {
    setNotifAnchor(null);
    if (unreadCount) markAllRead();
  };

  const handleLogout = async () => {
    setProfileAnchor(null);
    await logout();
    navigate('/login');
  };

  return (
    <AppBar
      position="fixed"
      elevation={0}
      sx={{
        zIndex: (theme) => theme.zIndex.drawer + 1,
        width: '100%',
        borderBottom: 1,
        borderColor: 'divider',
      }}
    >
      <Toolbar sx={{ gap: 1 }}>
        <IconButton
          color="inherit"
          edge="start"
          onClick={() => dispatch(toggleSidebar())}
          sx={{ display: { md: 'none' } }}
        >
          <MenuIcon />
        </IconButton>

        <SchoolIcon sx={{ display: { xs: 'none', sm: 'block' } }} />
        <Typography variant="h6" noWrap sx={{ flexGrow: 1 }}>
          {t('app.title')}
        </Typography>

        {/* Language */}
        <Tooltip title="Language">
          <IconButton color="inherit" onClick={(e) => setLangAnchor(e.currentTarget)}>
            {/* <TranslateIcon /> */}
            <LanguageIcon />
          </IconButton>
        </Tooltip>
        <Menu anchorEl={langAnchor} open={Boolean(langAnchor)} onClose={() => setLangAnchor(null)}>
          <MenuItem selected={i18n.language === 'en'} onClick={() => changeLang('en')}>
            <UK title="United Kingdom" style={{
              width: '16px',
              filter: 'saturate(2) brightness(1.2) contrast(1.1)',
              marginRight: '5px'
            }} />{t('English')}
          </MenuItem>
          <MenuItem selected={i18n.language === 'km'} onClick={() => changeLang('km')}>
            <KH title="Cambodia" style={{
              width: '16px',
              filter: 'saturate(2) brightness(1.2) contrast(1.1)',
              marginRight: '5px'
            }} /> {t('Khmer')}
          </MenuItem>
        </Menu>

        {/* Dark mode */}
        <Tooltip title={mode === 'light' ? 'Dark mode' : 'Light mode'}>
          <IconButton color="inherit" onClick={toggleMode}>
            {mode === 'light' ? <DarkModeIcon /> : <LightModeIcon />}
          </IconButton>
        </Tooltip>

        {/* Notifications */}
        <Tooltip title={t('dashboard.notifications')}>
          <IconButton color="inherit" onClick={openNotifications}>
            <Badge badgeContent={unreadCount} color="error" max={9}>
              <NotificationsIcon />
            </Badge>
          </IconButton>
        </Tooltip>
        <Menu
          anchorEl={notifAnchor}
          open={Boolean(notifAnchor)}
          onClose={closeNotifications}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          slotProps={{ paper: { sx: { width: 380, maxHeight: 480 } } }}
          MenuListProps={{ disablePadding: true }}
        >
          <Box sx={{ px: 2, py: 1.25, display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="subtitle2" sx={{ flexGrow: 1 }}>
              {t('dashboard.notifications')}
            </Typography>
            {unreadCount > 0 && (
              <Box
                component="button"
                type="button"
                onClick={markAllRead}
                sx={{
                  border: 0,
                  background: 'none',
                  cursor: 'pointer',
                  color: 'primary.main',
                  fontSize: 12,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 0.5,
                }}
              >
                <DoneAllIcon sx={{ fontSize: 16 }} />
                {t('notifications.markAllRead', 'Mark all as read')}
              </Box>
            )}
          </Box>
          <Divider />
          <List dense disablePadding sx={{ maxHeight: 360, overflowY: 'auto' }}>
            {notifications.length === 0 && (
              <ListItem>
                <ListItemText
                  secondary={t('dashboard.noNotifications')}
                  secondaryTypographyProps={{ textAlign: 'center' }}
                />
              </ListItem>
            )}
            {notifications.slice(0, 15).map((n, i) => (
              <NotificationItem key={n.id || i} notification={n} lastSeenAt={lastSeenAt} dense />
            ))}
          </List>
          <Divider />
          <Box sx={{ p: 1, textAlign: 'center' }}>
            <Box
              component="button"
              type="button"
              onClick={() => {
                closeNotifications();
                navigate('/');
                setTimeout(() => document.getElementById('notifications')?.scrollIntoView({ behavior: 'smooth' }), 150);
              }}
              sx={{ border: 0, background: 'none', cursor: 'pointer', color: 'primary.main', fontSize: 13, py: 0.5 }}
            >
              {t('notifications.viewAll', 'View all on dashboard')}
            </Box>
          </Box>
        </Menu>

        {/* Profile */}
        <Tooltip title={user?.fullName || ''}>
          <IconButton onClick={(e) => setProfileAnchor(e.currentTarget)} sx={{ p: 0.5 }}>
            <Avatar src={user?.image || undefined} sx={{ width: 34, height: 34, bgcolor: 'secondary.main', fontSize: 14 }}>
              {getInitials(user?.fullName || 'U')}
            </Avatar>
          </IconButton>
        </Tooltip>
        <Menu
          anchorEl={profileAnchor}
          open={Boolean(profileAnchor)}
          onClose={() => setProfileAnchor(null)}
        >
          <Box sx={{ px: 2, py: 1 }}>
            <Typography variant="subtitle2">{user?.fullName}</Typography>
            <Typography variant="caption" color="text.secondary">
              {user?.email}
            </Typography>
          </Box>
          <Divider />
          <MenuItem
            onClick={() => {
              setProfileAnchor(null);
              navigate('/profile');
            }}
          >
            <ListItemIcon>
              <PersonIcon fontSize="small" />
            </ListItemIcon>
            {t('nav.profile')}
          </MenuItem>
          <MenuItem onClick={handleLogout}>
            <ListItemIcon>
              <LogoutIcon fontSize="small" />
            </ListItemIcon>
            {t('nav.logout')}
          </MenuItem>
        </Menu>
      </Toolbar>
    </AppBar>
  );
}
