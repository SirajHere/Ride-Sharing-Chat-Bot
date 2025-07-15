import React, { useEffect, useState } from 'react';
import { Box, Typography, Grid, Card, CardContent } from '@mui/material';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import DirectionsCarIcon from '@mui/icons-material/DirectionsCar';
import BookOnlineIcon from '@mui/icons-material/BookOnline';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import RecentRoutesTable from '../components/RecentRoutesTable';
import { getDashboardSummary } from '../services/api';

function Dashboard() {
  const [summaryData, setSummaryData] = useState({
    activeDrivers: 0,
    todayBookings: 0,
    totalRevenue: 0,
    recentRoutes: [],
  });

  useEffect(() => {
    const fetchSummary = async () => {
      try {
        const response = await getDashboardSummary();
        setSummaryData(response.data);
      } catch (error) {
        console.error('Error fetching dashboard summary:', error);
      }
    };
    fetchSummary();
  }, []);

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Dashboard
      </Typography>
      <Grid container spacing={3}>
        <Grid xs={12} sm={6} lg={4}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" mb={2}>
                <DirectionsCarIcon sx={{ fontSize: 40, mr: 2 }} />
                <Typography variant="h5" component="div">
                  Active Drivers
                </Typography>
              </Box>
              <Typography variant="h4">{summaryData.activeDrivers}</Typography>
              <Box display="flex" alignItems="center" mt={1}>
                <ArrowUpwardIcon color="success" />
                <Typography variant="body2" color="success.main">+5%</Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid xs={12} sm={6} lg={4}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" mb={2}>
                <BookOnlineIcon sx={{ fontSize: 40, mr: 2 }} />
                <Typography variant="h5" component="div">
                  Today's Bookings
                </Typography>
              </Box>
              <Typography variant="h4">{summaryData.todayBookings}</Typography>
              <Box display="flex" alignItems="center" mt={1}>
                <ArrowUpwardIcon color="success" />
                <Typography variant="body2" color="success.main">+8%</Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid xs={12} sm={6} lg={4}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" mb={2}>
                <AttachMoneyIcon sx={{ fontSize: 40, mr: 2 }} />
                <Typography variant="h5" component="div">
                  Total Revenue
                </Typography>
              </Box>
              <Typography variant="h4">NPR {summaryData.totalRevenue.toFixed(2)}</Typography>
              <Box display="flex" alignItems="center" mt={1}>
                <ArrowUpwardIcon color="success" />
                <Typography variant="body2" color="success.main">+15%</Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Typography variant="h5" gutterBottom mt={4}>
        Recent Routes
      </Typography>
      <RecentRoutesTable routes={summaryData.recentRoutes} />
    </Box>
  );
}

export default Dashboard; 