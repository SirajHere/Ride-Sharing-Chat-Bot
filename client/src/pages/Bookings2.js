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
import { io } from 'socket.io-client';
import {
  getAllBookings2,
  createBooking2,
  updateBooking2,
  deleteBooking2,
  getAllRoutes3,
  getAllDrivers3,
} from '../services/api';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import BookingDialog from '../components/BookingDialog2';
import ConfirmDialog from '../components/ConfirmDialog';

const getStatusChipColor = (status) => {
  switch ((status || '').toUpperCase()) {
    case 'PENDING':
      return 'warning';
    case 'ASSIGNED':
    case 'COMPLETION_PENDING':
      return 'primary';
    case 'COMPLETED':
      return 'success';
    case 'CANCELLED':
      return 'error';
    default:
      return 'default';
  }
};

function Bookings() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [isEdit, setIsEdit] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [routes, setRoutes] = useState([]);
  const [driversMap, setDriversMap] = useState({});

  useEffect(() => {
      fetchBookings();
      fetchRoutes();
      fetchDrivers();
    
      const socket = io('http://localhost:4000');
      const audio = new Audio('/notification.mp3'); // for unlocking only
    
      // 🔓 Unlock audio — just prepare, don't play now
      const unlockAudio = () => {
        audio.play().then(() => {
          audio.pause(); // immediately pause to unlock
          audio.currentTime = 0; // rewind
        }).catch(() => {
          // Silently fail if blocked
        });
        window.removeEventListener('click', unlockAudio);
      };
    
      window.addEventListener('click', unlockAudio); // one-time unlock
    
      // 🔔 Handle new booking notification
      socket.on('newBooking', (newBooking) => {
        setBookings((prev) => [newBooking, ...prev]);
    
        // ✅ Create and play a NEW audio instance for each notification
        new Audio('/notification.mp3').play().catch((err) => {
          console.warn('Notification sound error:', err.message);
        });
    
        // ✅ Show snackbar alert
        setSnackbar({
          open: true,
          message: 'New booking added!',
          severity: 'info',
        });
      });
    
      // 🔄 Handle booking updates
      socket.on('bookingUpdated', (updatedBooking) => {
        setBookings((prev) =>
          prev.map((b) => (b._id === updatedBooking._id ? updatedBooking : b))
        );
      });
    
      // 🧹 Cleanup on unmount
      return () => {
        socket.disconnect();
        window.removeEventListener('click', unlockAudio);
      };
    }, []);

  const fetchBookings = async () => {
    try {
      setLoading(true);
      const response = await getAllBookings2();
      setBookings(response.data);
      setError(null);
    } catch (err) {
      setError('Failed to fetch bookings.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchRoutes = async () => {
    try {
      const response = await getAllRoutes3();
      setRoutes(response.data);
    } catch (err) {
      console.error('Failed to fetch routes', err);
    }
  };

  const fetchDrivers = async () => {
    try {
      const response = await getAllDrivers3();
      const driversArray = response.data;
      const map = {};
      driversArray.forEach((driver) => {
        map[driver.phoneNumber] = driver.name;
      });
      setDriversMap(map);
    } catch (err) {
      console.error('Failed to fetch drivers', err);
    }
  };

  const handleAddBooking = () => {
    setSelectedBooking(null);
    setIsEdit(false);
    setDialogOpen(true);
  };

  const handleEditBooking = (booking) => {
    setSelectedBooking(booking);
    setIsEdit(true);
    setDialogOpen(true);
  };

  const handleDeleteBooking = (booking) => {
    setSelectedBooking(booking);
    setConfirmDialogOpen(true);
  };

  const handleSaveBooking = async (bookingData) => {
    try {
      if (isEdit) {
        await updateBooking2(selectedBooking._id, bookingData);
        setSnackbar({ open: true, message: 'Booking updated successfully!', severity: 'success' });
      } else {
        await createBooking2(bookingData);
        setSnackbar({ open: true, message: 'Booking created successfully!', severity: 'success' });
      }
      fetchBookings();
      setDialogOpen(false);
    } catch (error) {
      setSnackbar({
        open: true,
        message: `Failed to ${isEdit ? 'update' : 'create'} booking: ${error.response?.data?.msg || error.message}`,
        severity: 'error',
      });
    }
  };

  const handleConfirmDelete = async () => {
    try {
      await deleteBooking2(selectedBooking._id);
      setSnackbar({ open: true, message: 'Booking deleted successfully!', severity: 'success' });
      fetchBookings();
    } catch (error) {
      setSnackbar({
        open: true,
        message: `Failed to delete booking: ${error.response?.data?.msg || error.message}`,
        severity: 'error',
      });
    }
    setConfirmDialogOpen(false);
  };

  const handleCloseSnackbar = () => {
    setSnackbar({ ...snackbar, open: false });
  };

  const commonCellStyles = {
    fontWeight: 'bold',
    fontSize: '1.1rem',
    border: '1px solid rgba(224, 224, 224, 1)',
    padding: '12px 16px',
    whiteSpace: 'nowrap',
    textAlign: 'left',
  };

  const bodyCellStyles = {
    fontWeight: 'bold',
    textTransform: 'uppercase',
    fontSize: '1.1rem',
    border: '1px solid rgba(224, 224, 224, 1)',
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
        <Button onClick={fetchBookings} variant="contained" sx={{ mt: 2 }}>
          Retry
        </Button>
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Booking Management
      </Typography>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
        <Button variant="contained" color="primary" onClick={handleAddBooking}>
          + Add Booking
        </Button>
      </Box>
      <TableContainer component={Paper} sx={{ boxShadow: 'none' }}>
        <Table sx={{ minWidth: 650 }} aria-label="bookings table">
          <TableHead>
            <TableRow>
              <TableCell sx={commonCellStyles}>Booking ID</TableCell>
              <TableCell sx={commonCellStyles}>Booking Code</TableCell>
              <TableCell sx={commonCellStyles}>User Phone</TableCell>
              <TableCell sx={commonCellStyles}>Pickup Location</TableCell>
              <TableCell sx={commonCellStyles}>Vehicle Type</TableCell>
              <TableCell sx={commonCellStyles}>Booking Type</TableCell>
              <TableCell sx={commonCellStyles}>Total Hours</TableCell>
              <TableCell sx={commonCellStyles}>Fare</TableCell>
              <TableCell sx={commonCellStyles}>Assigned Driver</TableCell>
              <TableCell sx={commonCellStyles}>Driver Name</TableCell>
              <TableCell sx={commonCellStyles}>Status</TableCell>
              <TableCell sx={commonCellStyles}>Rating</TableCell>
              <TableCell sx={commonCellStyles}>Created Date</TableCell>
              <TableCell sx={commonCellStyles}>Created Time</TableCell>
              <TableCell sx={commonCellStyles}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {bookings
              .filter(
                (booking) =>
                  (booking.taxitype === 'fullDay' ||
                    booking.taxitype === 'halfDay' ||
                    booking.taxitype === 'hourly') &&
                  booking.status !== 'ADMINHANDLED'
              )
              .map((booking) => (
                <TableRow key={booking._id}>
                  <TableCell sx={bodyCellStyles}>{booking.bookingId.slice(-8)}</TableCell>
                  <TableCell sx={bodyCellStyles}>{booking.bookingCode}</TableCell>
                  <TableCell sx={bodyCellStyles}>{booking.userPhone?.split('@')[0]}</TableCell>
                  <TableCell sx={bodyCellStyles}>{booking.pickupLocation || '-'}</TableCell>
                  <TableCell sx={bodyCellStyles}>{booking.vehicleType || '-'}</TableCell>
                  <TableCell sx={bodyCellStyles}>{booking.taxitype || '-'}</TableCell>
                  <TableCell sx={bodyCellStyles}>{booking.hrs || '-'}</TableCell>
                  <TableCell sx={bodyCellStyles}>
                    {booking.fare != null ? `NPR ${booking.fare.toFixed(2)}` : '-'}
                  </TableCell>
                  <TableCell sx={bodyCellStyles}>{booking.acceptedDriver || '-'}</TableCell>
                  <TableCell sx={bodyCellStyles}>{driversMap[booking.acceptedDriver] || '-'}</TableCell>
                  <TableCell sx={{ border: '1px solid rgba(224, 224, 224, 1)' }}>
                    <Chip label={booking.status} color={getStatusChipColor(booking.status)} size="small" />
                  </TableCell>
                  <TableCell sx={bodyCellStyles}>{booking.rating || '-'}</TableCell>
                  <TableCell sx={bodyCellStyles}>{new Date(booking.createdAt).toLocaleDateString()}</TableCell>
                  <TableCell sx={bodyCellStyles}>{new Date(booking.createdAt).toLocaleTimeString()}</TableCell>
                  <TableCell sx={{ border: '1px solid rgba(224, 224, 224, 1)' }}>
                    <IconButton size="small" onClick={() => handleEditBooking(booking)}>
                      <EditIcon fontSize="small" />
                    </IconButton>
                    <IconButton size="small" onClick={() => handleDeleteBooking(booking)} color="error">
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </TableContainer>

      <BookingDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSave={handleSaveBooking}
        booking={selectedBooking}
        isEdit={isEdit}
        routes={routes}
      />

      <ConfirmDialog
        open={confirmDialogOpen}
        onClose={() => setConfirmDialogOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Booking"
        message={`Are you sure you want to delete this booking?`}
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

export default Bookings;
