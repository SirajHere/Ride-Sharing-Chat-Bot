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
import { getAllDrivers, createDriver, updateDriver, deleteDriver } from '../services/api';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import DriverDialog from '../components/DriverDialog';
import ConfirmDialog from '../components/ConfirmDialog';

const getActiveChipColor = (active) => (active ? 'success' : 'error');

function Drivers() {
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState(null);
  const [isEdit, setIsEdit] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  useEffect(() => {
    fetchDrivers();
  }, []);

  const fetchDrivers = async () => {
    try {
      setLoading(true);
      const response = await getAllDrivers();
      setDrivers(response.data);
      setError(null);
    } catch (err) {
      setError('Failed to fetch drivers.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddDriver = () => {
    setSelectedDriver(null);
    setIsEdit(false);
    setDialogOpen(true);
  };

  const handleEditDriver = (driver) => {
    setSelectedDriver(driver);
    setIsEdit(true);
    setDialogOpen(true);
  };

  const handleDeleteDriver = (driver) => {
    setSelectedDriver(driver);
    setConfirmDialogOpen(true);
  };

  const handleSaveDriver = async (driverData) => {
    try {
      if (isEdit) {
        await updateDriver(selectedDriver._id, driverData);
        setSnackbar({ open: true, message: 'Driver updated successfully!', severity: 'success' });
      } else {
        await createDriver(driverData);
        setSnackbar({ open: true, message: 'Driver created successfully!', severity: 'success' });
      }
      fetchDrivers();
    } catch (error) {
      setSnackbar({ 
        open: true, 
        message: `Failed to ${isEdit ? 'update' : 'create'} driver: ${error.response?.data?.msg || error.message}`, 
        severity: 'error' 
      });
    }
  };

  const handleConfirmDelete = async () => {
    try {
      await deleteDriver(selectedDriver._id);
      setSnackbar({ open: true, message: 'Driver deleted successfully!', severity: 'success' });
      fetchDrivers();
    } catch (error) {
      setSnackbar({ 
        open: true, 
        message: `Failed to delete driver: ${error.response?.data?.msg || error.message}`, 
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
        <Button onClick={fetchDrivers} variant="contained" sx={{ mt: 2 }}>
          Retry
        </Button>
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Driver Management
      </Typography>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
        <Button variant="contained" color="primary" onClick={handleAddDriver}>
          + Add Driver
        </Button>
      </Box>
      <TableContainer component={Paper}>
        <Table sx={{ minWidth: 650 }} aria-label="drivers table">
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Phone Number</TableCell>
              <TableCell>Vehicle Type</TableCell>
              <TableCell>Vehicle Number</TableCell>
              <TableCell>Availability</TableCell>
              <TableCell>Active</TableCell>
              <TableCell>Assigned Locations</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {drivers.map((driver) => (
              <TableRow key={driver._id}>
                <TableCell>{driver.name}</TableCell>
                <TableCell>{driver.phoneNumber}</TableCell>
                <TableCell style={{ textTransform: 'capitalize' }}>{driver.vehicleType}</TableCell>
                <TableCell>{driver.vehicleNumber}</TableCell>
                <TableCell>
                  <Chip
                    label={driver.isAvailable ? 'Available' : 'Unavailable'}
                    color={driver.isAvailable ? 'success' : 'error'}
                    size="small"
                  />
                </TableCell>
                <TableCell>
                  <Chip
                    label={driver.active ? 'Active' : 'Inactive'}
                    color={getActiveChipColor(driver.active)}
                    size="small"
                  />
                </TableCell>
                <TableCell>
                  {driver.assignedLocations && driver.assignedLocations.length > 0
                    ? driver.assignedLocations.join(', ')
                    : 'Not assigned'}
                </TableCell>
                <TableCell>
                  <IconButton size="small" onClick={() => handleEditDriver(driver)}>
                    <EditIcon fontSize="small" />
                  </IconButton>
                  <IconButton size="small" onClick={() => handleDeleteDriver(driver)} color="error">
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <DriverDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSave={handleSaveDriver}
        driver={selectedDriver}
        isEdit={isEdit}
      />

      <ConfirmDialog
        open={confirmDialogOpen}
        onClose={() => setConfirmDialogOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Driver"
        message={`Are you sure you want to delete driver ${selectedDriver?.name}?`}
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

export default Drivers;
