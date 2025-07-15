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
  Stack,
  CircularProgress,
  IconButton,
  Snackbar,
  Alert,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Tooltip,
} from '@mui/material';
import { io } from 'socket.io-client';
import { getAllBookings3, createBooking3, updateBooking3, deleteBooking3  ,
  getAllDrivers4,
  updateBooking33,} from '../services/api';
  import EditIcon from '@mui/icons-material/Edit';
  import DirectionsCarIcon from '@mui/icons-material/DirectionsCar';
  import DeleteIcon from '@mui/icons-material/Delete';
  import BookingDialog from '../components/BookingDialog3';
  import ConfirmDialog from '../components/ConfirmDialog';
  import DriverAssignDialog from '../components/DriverAssignDialog3.js';
  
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
      case 'ADMINHANDLED':
        return 'warning';
      default:
        return 'default';
    }
  };

// Common styles for header and body cells with borders
const headerCellStyle = {
  fontWeight: 'bold',
  fontSize: '1.1rem',
  border: '1px solid rgba(224, 224, 224, 1)',
  whiteSpace: 'nowrap',
  textAlign: 'left',
};

const bodyCellStyle = {
  fontWeight: 'bold',
  fontSize: '1.1rem',
  border: '1px solid rgba(224, 224, 224, 1)',
  textTransform: 'uppercase',
  textAlign: 'left',
  whiteSpace: 'nowrap',
};
const createdHeaderCellStyle = {
  ...headerCellStyle,
  backgroundColor: '#f5f5f5',
  textAlign: 'center',
};

const createdBodyCellStyle = {
  ...bodyCellStyle,
  textAlign: 'center',
};
const isToday = (dateString) => {
  const today = new Date();
  const date = new Date(dateString);
  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  );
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
    const [sortOrder, setSortOrder] = useState('desc');
    const [drivers, setDrivers] = useState([]);
    const [driversMap, setDriversMap] = useState({});
    const [assignDialogOpen, setAssignDialogOpen] = useState(false);
    const [assigningBooking, setAssigningBooking] = useState(null);
    useEffect(() => {
      fetchBookings();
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
   const handleOpenAssignDialog = (booking) => {
      setAssigningBooking(booking);
      setAssignDialogOpen(true);
    };
  
    const handleAssignDriver = async (updatedBooking) => {
      try {
        await updateBooking33(updatedBooking.bookingId, updatedBooking);
        setSnackbar({ open: true, message: 'Driver assigned successfully!', severity: 'success' });
        fetchBookings();
        setAssignDialogOpen(false);
      } catch (err) {
        setSnackbar({ open: true, message: 'Failed to assign driver', severity: 'error' });
      }
    };
  
  const fetchBookings = async () => {
    try {
      setLoading(true);
      const response = await getAllBookings3();
      setBookings(response.data);
      setError(null);
    } catch (err) {
      setError('Failed to fetch bookings.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddBooking = () => {
    setSelectedBooking(null);
    setIsEdit(false);
    setDialogOpen(true);
  };
  const fetchDrivers = async () => {
    try {
      const response = await getAllDrivers4();
      setDrivers(response.data);
  
      // Build map: { phoneNumber: name }
      const map = {};
      response.data.forEach((driver) => {
        map[driver.phoneNumber] = driver.name;
      });
      setDriversMap(map);
    } catch (err) {
      console.error('Failed to fetch drivers', err);
    }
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
        await updateBooking3(selectedBooking._id, bookingData);
        setSnackbar({ open: true, message: 'Booking updated successfully!', severity: 'success' });
      } else {
        await createBooking3(bookingData);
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
      await deleteBooking3(selectedBooking._id);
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
  const handleSortChange = (event) => {
    setSortOrder(event.target.value);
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
  const filteredBookings = bookings
  .filter(
    (booking) => ['Wedding', 'Seminar'].includes(booking.taxitype)
  )
  .sort((a, b) => {
    const dateA = new Date(a.scheduledDate);
    const dateB = new Date(b.scheduledDate);
    return sortOrder === 'asc' ? dateA - dateB : dateB - dateA;
  });

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Booking Management
      </Typography>
      <Box  sx={{
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
          mb: 2,
          gap: 2,
          flexWrap: 'wrap',
        }}>
        <Button variant="contained" color="primary" onClick={handleAddBooking}>
          + Add Booking
        </Button>
        <FormControl sx={{ minWidth: 200 }} size="small">
                  <InputLabel id="sort-order-label">Sort by Created Date</InputLabel>
                  <Select
                    labelId="sort-order-label"
                    id="sort-order-select"
                    value={sortOrder}
                    label="Sort by Created Date"
                    onChange={handleSortChange}
                  >
                    <MenuItem value="asc">Oldest to Newest</MenuItem>
                    <MenuItem value="desc">Newest to Oldest</MenuItem>
                  </Select>
                </FormControl>
      </Box>
      <TableContainer component={Paper}>
        <Table sx={{ minWidth: 650 }} aria-label="bookings table">
          <TableHead>
            <TableRow>
              <TableCell sx={headerCellStyle}>Booking ID</TableCell>
              <TableCell sx={headerCellStyle}>Booking Code</TableCell>
              <TableCell sx={headerCellStyle}>User Phone</TableCell>
              <TableCell sx={headerCellStyle}>Pickup Location</TableCell>
              <TableCell sx={headerCellStyle}>Destination Location</TableCell>
              <TableCell sx={headerCellStyle}>Vehicle Type</TableCell>
              <TableCell sx={headerCellStyle}>No.Of.Vehicels</TableCell>
              <TableCell sx={headerCellStyle}>Scheduled Date</TableCell>
              <TableCell sx={headerCellStyle}>Booking Type</TableCell>
              <TableCell sx={headerCellStyle}>Fare</TableCell>
              <TableCell sx={headerCellStyle}>Assigned Drivers</TableCell>
              <TableCell sx={headerCellStyle}>Drivers Name</TableCell>
              <TableCell sx={headerCellStyle}>Status</TableCell>
              <TableCell sx={createdHeaderCellStyle}>Created Date</TableCell>
              <TableCell sx={createdHeaderCellStyle}>Created Time</TableCell>
              <TableCell sx={headerCellStyle}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredBookings.map((booking) => (
                <TableRow key={booking._id}>
                  <TableCell sx={bodyCellStyle}>{booking.bookingId.slice(-8)}</TableCell>
                  <TableCell sx={bodyCellStyle}>{booking.bookingCode}</TableCell>
                  <TableCell sx={bodyCellStyle}>{booking.userPhone?.split('@')[0]}</TableCell>
                  <TableCell sx={bodyCellStyle}>{booking.pickupLocation || '-'}</TableCell>
                  <TableCell sx={bodyCellStyle}>{booking.destinationLocation || '-'}</TableCell>
                  <TableCell sx={bodyCellStyle}>{booking.vehicleType || '-'}</TableCell>
                  <TableCell sx={bodyCellStyle}>{booking.noofvehicles || '-'}</TableCell>
                   <TableCell sx={bodyCellStyle}>{booking.scheduledDate ? booking.scheduledDate.slice(0, 10) : '-'}</TableCell>
                  
                  <TableCell sx={bodyCellStyle}>{booking.taxitype || '-'}</TableCell>
                    <TableCell sx={bodyCellStyle}>
                                    {booking.fare != null ? `NPR ${booking.fare.toFixed(2)}` : ''}
                                  </TableCell>
                                  <TableCell sx={bodyCellStyle}>
  {booking.acceptedDriver2 && booking.acceptedDriver2.length > 0 ? (
    booking.acceptedDriver2.map((number, index) => (
      <div key={index}>{number}</div>
    ))
  ) : (
    '-'
  )}
</TableCell>


<TableCell sx={{ ...bodyCellStyle, verticalAlign: 'top' }}>
  {booking.acceptedDriver2 && booking.acceptedDriver2.length > 0 ? (
    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
      {booking.acceptedDriver2.map((phone, index) => {
        const name = driversMap[phone] || 'Unknown';
        return (
          <Tooltip key={index} title={name} arrow>
            <Chip
              label={name}
              size="small"
              sx={{
                mb: 0.5,
                fontWeight: 500,
                textTransform: 'capitalize',
                backgroundColor: '#e3f2fd',
                color: '#1565c0',
              }}
            />
          </Tooltip>
        );
      })}
    </Stack>
  ) : (
    '-'
  )}
</TableCell>

                  <TableCell sx={{ ...bodyCellStyle, padding: '6px 8px' }}>
                    <Chip label={booking.status} color={getStatusChipColor(booking.status)} size="small" />
                  </TableCell>
                  <TableCell sx={createdBodyCellStyle}>{new Date(booking.createdAt).toLocaleDateString()}</TableCell>
                  <TableCell sx={createdBodyCellStyle}>{new Date(booking.createdAt).toLocaleTimeString()}</TableCell>
                  <TableCell sx={{ border: '1px solid rgba(224, 224, 224, 1)', whiteSpace: 'nowrap' }}>
                    <IconButton size="small" onClick={() => handleEditBooking(booking)}>
                      <EditIcon fontSize="small" />
                    </IconButton>
                    <IconButton size="small" onClick={() => handleDeleteBooking(booking)} color="error">
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                    <IconButton
                    size="small"
                    onClick={() => handleOpenAssignDialog(booking)}
                    color="primary"
                    disabled={!isToday(booking.scheduledDate)}
                  >
                    <DirectionsCarIcon fontSize="small" />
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
      />

      <ConfirmDialog
        open={confirmDialogOpen}
        onClose={() => setConfirmDialogOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Booking"
        message={`Are you sure you want to delete this booking?`}
      />
       <DriverAssignDialog
        open={assignDialogOpen}
        onClose={() => setAssignDialogOpen(false)}
        booking={assigningBooking}
        onAssign={handleAssignDriver}
        drivers={drivers}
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
