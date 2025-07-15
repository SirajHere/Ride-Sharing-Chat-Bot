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
import { getAllRoutes, createRoute, updateRoute, deleteRoute } from '../services/api';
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
      const response = await getAllRoutes();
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
        await updateRoute(selectedRoute._id, routeData);
        setSnackbar({ open: true, message: 'Route updated successfully!', severity: 'success' });
      } else {
        await createRoute(routeData);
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
      await deleteRoute(selectedRoute._id);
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
        Routes Management
      </Typography>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
        <Button variant="contained" color="primary" onClick={handleAddRoute}>
          + Add Route
        </Button>
      </Box>
      <TableContainer component={Paper}>
        <Table sx={{ minWidth: 650 }} aria-label="routes table">
          <TableHead>
            <TableRow>
              <TableCell>Source</TableCell>
              <TableCell>Destination</TableCell>
              <TableCell>Car Fare</TableCell>
              <TableCell>Bike Fare</TableCell>
              <TableCell>SUV Fare</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Created At</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {routes.map((route) => (
              <TableRow key={route._id}>
                <TableCell>{route.source}</TableCell>
                <TableCell>{route.destination}</TableCell>
                <TableCell>NPR {route.fares.car.toFixed(2)}</TableCell>
                <TableCell>NPR {route.fares.bike.toFixed(2)}</TableCell>
                <TableCell>NPR {route.fares.suv.toFixed(2)}</TableCell>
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
        message={`Are you sure you want to delete the route from ${selectedRoute?.source} to ${selectedRoute?.destination}?`}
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
