import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Box,
  Typography,
} from '@mui/material';

const DriverAssignDialog = ({ open, onClose, booking, drivers = [], onAssign }) => {
  const [formData, setFormData] = useState({
    bookingId: '',
    bookingCode: '',
    userPhone: '',
    pickupLocation: '',
    destinationLocation: '',
    pickupLocation2: '',
    vehicleType: '',
    taxitype: 'intercity',
    scheduledDate: '',
    fare: '',
    acceptedDriver: '',
    status: 'ASSIGNED',
    rating: null,
  });

  const [availableDrivers, setAvailableDrivers] = useState([]);
  const [selectedDriverPhone, setSelectedDriverPhone] = useState('');
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (booking && open) {
      const {
        bookingId,
        bookingCode,
        userPhone,
        pickupLocation,
        destinationLocation,
        pickupLocation2,
        vehicleType,
        taxitype,
        scheduledDate,
        fare,
        acceptedDriver,
        status,
        rating,
      } = booking;

      // Normalize acceptedDriver to a phone number string
      const acceptedDriverPhone =
        acceptedDriver && typeof acceptedDriver === 'object' && acceptedDriver !== null
          ? acceptedDriver.phoneNumber || acceptedDriver.phone || ''
          : acceptedDriver || '';

      setFormData({
        bookingId: bookingId || '',
        bookingCode: bookingCode || '',
        userPhone: userPhone || '',
        pickupLocation: pickupLocation || '',
        destinationLocation: destinationLocation || '',
        pickupLocation2: pickupLocation2 || '',
        vehicleType: vehicleType || '',
        taxitype: taxitype || 'intercity',
        scheduledDate: scheduledDate?.slice(0, 10) || '',
        fare: fare !== undefined ? fare : '',
        acceptedDriver: acceptedDriverPhone,
        status: status || 'ASSIGNED',
        rating: rating ?? null,
      });

      setSelectedDriverPhone(acceptedDriverPhone);

      const filteredDrivers = drivers.filter(
        (driver) =>
          driver.assignedLocations.includes(pickupLocation) &&
          driver.vehicleType === vehicleType &&
          driver.isAvailable === true &&
          driver.active === true
      );

      setAvailableDrivers(filteredDrivers);
    } else if (!open) {
      setFormData({
        bookingId: '',
        bookingCode: '',
        userPhone: '',
        pickupLocation: '',
        destinationLocation: '',
        pickupLocation2: '',
        vehicleType: '',
        taxitype: 'intercity',
        scheduledDate: '',
        fare: '',
        acceptedDriver: '',
        status: 'ADMINHANDLED',
        rating: null,
      });
      setSelectedDriverPhone('');
      setErrors({});
      setAvailableDrivers([]);
    }
  }, [booking, open, drivers]);

  const validate = () => {
    const newErrors = {};
    if (!selectedDriverPhone) {
      newErrors.selectedDriverPhone = 'Please select a driver to assign';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) return;

    // Send full booking data but acceptedDriver only as phone number string
    const updatedBooking = {
      ...formData,
      acceptedDriver: selectedDriverPhone,
      status: 'ADMINHANDLED',
    };
    
    console.log("Sending to backend:");
    console.log(updatedBooking)

    onAssign(updatedBooking);
    onClose();
  };

  const fieldStyle = { display: 'flex', gap: 2 };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Assign Driver</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <Box sx={fieldStyle}>
            <TextField label="Booking ID" fullWidth value={formData.bookingId} disabled />
            <TextField label="User Phone" fullWidth value={formData.userPhone} disabled />
          </Box>

          <Box sx={fieldStyle}>
            <TextField label="Pickup Location" fullWidth value={formData.pickupLocation} disabled />
            <TextField label="Destination Location" fullWidth value={formData.destinationLocation} disabled />
            <TextField label="Boarding Point" fullWidth value={formData.pickupLocation2} disabled />
          </Box>

          <Box sx={fieldStyle}>
            <TextField label="Vehicle Type" fullWidth value={formData.vehicleType} disabled />
            <TextField label="Scheduled Date" fullWidth value={formData.scheduledDate} disabled />
            <TextField label="Fare (NPR)" fullWidth value={formData.fare} disabled />
          </Box>

          <FormControl fullWidth error={!!errors.selectedDriverPhone}>
            <InputLabel>Assign Driver</InputLabel>
            <Select
              value={selectedDriverPhone}
              label="Assign Driver"
              onChange={(e) => setSelectedDriverPhone(e.target.value)}
            >
              {availableDrivers.length > 0 ? (
                availableDrivers.map((driver) => (
                  <MenuItem key={driver.phoneNumber} value={driver.phoneNumber}>
                    {driver.name} - {driver.vehicleNumber} ({driver.vehicleType})
                  </MenuItem>
                ))
              ) : (
                <MenuItem disabled>No available drivers at this location</MenuItem>
              )}
            </Select>
            {errors.selectedDriverPhone && (
              <Typography variant="caption" color="error" sx={{ mt: 0.5, ml: 1 }}>
                {errors.selectedDriverPhone}
              </Typography>
            )}
          </FormControl>
        </Box>
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          onClick={handleSubmit}
          variant="contained"
          color="primary"
          disabled={!selectedDriverPhone}
        >
          Assign
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default DriverAssignDialog;
