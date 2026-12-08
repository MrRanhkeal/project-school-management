import React from 'react';
import { Grid, Typography, Paper, Box } from '@mui/material';
import { useTranslation } from 'react-i18next';
import useAuth from '../../hooks/useAuth';
import DashboardStats from '../../features/dashboard/DashboardStats';
import DashboardCharts from '../../features/dashboard/DashboardCharts';
import NotificationsPanel from '../../features/notifications/NotificationsPanel';
import RecentMessages from '../../features/messages/RecentMessages';
import Calendar from './Calendar';
import Temperature from './temperature';
import Maps from './maps';

/** Dashboard landing page. */
export default function Home() {
  const { t } = useTranslation();
  const { user } = useAuth();

  return (
    <Box>
      <Typography variant="h5" sx={{ mb: 2 }}>
        {t('dashboard.welcome', { name: user?.fullName || '' })}
      </Typography>

      <Grid container spacing={2}>
        <Grid item xs={12}>
          <DashboardStats />
        </Grid>

        <Grid item xs={12}>
          <NotificationsPanel />
        </Grid>

        <Grid item xs={12}>
          <DashboardCharts />
        </Grid>

        <Grid item xs={12} sm={6} lg={4}>
          <Calendar />
        </Grid>

        <Grid item xs={12} sm={6} lg={4}>
          <Grid container spacing={2} direction="column">
            <Grid item>
              <Temperature />
            </Grid>
            <Grid item>
              <RecentMessages />
            </Grid>
          </Grid>
        </Grid>

        <Grid item xs={12} lg={4}>
          <Maps />
        </Grid>
      </Grid>
    </Box>
  );
}
