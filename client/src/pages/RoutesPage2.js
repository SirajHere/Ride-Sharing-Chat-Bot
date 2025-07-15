import React, { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Button,
  CircularProgress,
  IconButton,
  Snackbar,
  Alert,
} from '@mui/material';
import { getAllRoutes22, createRoute22, updateRoute22, deleteRoute22 } from '../services/api';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import RouteDialog from '../components/RouteDialog';
import ConfirmDialog from '../components/ConfirmDialog';

const getStatusChipColor = (status) => {
  switch (status.toLowerCase()) {
    case 'active':
      return 'success';
    case 'inactive':
      return 'error';
    default:
      return 'default';
  }
};

function RoutesPage() {
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [isEdit, setIsEdit] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  useEffect(() => {
    fetchRoutes();
  }, []);

  const fetchRoutes = async () => {
    try {
      setLoading(true);
      const response = await getAllRoutes22();
      setRoutes(response.data);
      setError(null);
    } catch (err) {
      setError('Failed to fetch routes.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddRoute = () => {
    setSelectedRoute(null);
    setIsEdit(false);
    setDialogOpen(true);
  };

  const handleEditRoute = (route) => {
    setSelectedRoute(route);
    setIsEdit(true);
    setDialogOpen(true);
  };

  const handleDeleteRoute = (route) => {
    setSelectedRoute(route);
    setConfirmDialogOpen(true);
  };

  const handleSaveRoute = async (routeData) => {
    try {
      if (isEdit) {
        await updateRoute22(selectedRoute._id, routeData);
        setSnackbar({ open: true, message: 'Route updated successfully!', severity: 'success' });
      } else {
        await createRoute22(routeData);
        setSnackbar({ open: true, message: 'Route created successfully!', severity: 'success' });
      }
      fetchRoutes();
    } catch (error) {
      setSnackbar({ 
        open: true, 
        message: `Failed to ${isEdit ? 'update' : 'create'} route: ${error.response?.data?.msg || error.message}`, 
        severity: 'error' 
      });
    }
  };

  const handleConfirmDelete = async () => {
    try {
      await deleteRoute22(selectedRoute._id);
      setSnackbar({ open: true, message: 'Route deleted successfully!', severity: 'success' });
      fetchRoutes();
    } catch (error) {
      setSnackbar({ 
        open: true, 
        message: `Failed to delete route: ${error.response?.data?.msg || error.message}`, 
        severity: 'error' 
      });
    }
    setConfirmDialogOpen(false);
  };

  const handleCloseSnackbar = () => {
    setSnackbar({ ...snackbar, open: false });
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ textAlign: 'center', mt: 4 }}>
        <Typography color="error">{error}</Typography>
        <Button onClick={fetchRoutes} variant="contained" sx={{ mt: 2 }}>
          Retry
        </Button>
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Booking Day Fare Management
      </Typography>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
        <Button variant="contained" color="primary" onClick={handleAddRoute}>
          + Add Booking Fare
        </Button>
      </Box>
      <TableContainer component={Paper}>
        <Table sx={{ minWidth: 650 }} aria-label="day fare table">
          <TableHead>
            <TableRow>
              <TableCell>Type</TableCell>
              <TableCell>Car</TableCell>
              <TableCell>SUV</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Created At</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {routes.map((route) => (
              <React.Fragment key={route._id}>
                {['fullDay', 'halfDay', 'hourly'].map((type) => (
                  <TableRow key={`${route._id}-${type}`}>
                    <TableCell>{type.toUpperCase()}</TableCell>
                    <TableCell>NPR {route.fares?.[type]?.car?.toFixed?.(2) || 'N/A'}</TableCell>
                    <TableCell>NPR {route.fares?.[type]?.suv?.toFixed?.(2) || 'N/A'}</TableCell>
                    <TableCell>
                      <Chip 
                        label={route.active ? 'Active' : 'Inactive'} 
                        color={getStatusChipColor(route.active ? 'active' : 'inactive')} 
                        size="small" 
                      />
                    </TableCell>
                    <TableCell>{new Date(route.createdAt).toLocaleDateString()}</TableCell>
                    <TableCell>
                      <IconButton size="small" onClick={() => handleEditRoute(route)}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                      <IconButton size="small" onClick={() => handleDeleteRoute(route)} color="error">
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </React.Fragment>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <RouteDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSave={handleSaveRoute}
        route={selectedRoute}
        isEdit={isEdit}
      />

      <ConfirmDialog
        open={confirmDialogOpen}
        onClose={() => setConfirmDialogOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Route"
        message={`Are you sure you want to delete the route?`}
      />

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Alert onClose={handleCloseSnackbar} severity={snackbar.severity} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default RoutesPage;