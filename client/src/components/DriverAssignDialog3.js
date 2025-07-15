import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  Box,
  Typography,
  Select,
  MenuItem,
  Checkbox,
  ListItemText,
  FormControl,
  InputLabel,
  Grid,
  Divider,
} from '@mui/material';

const DriverAssignDialog = ({ open, onClose, booking, drivers = [], onAssign }) => {
  const [formData, setFormData] = useState({
    bookingId: '',
    bookingCode: '',
    userPhone: '',
    pickupLocation: '',
    destinationlOCATION:'',
    vehicleType: '',
    taxitype: '',
    fare: '',
    scheduledDate: '',
    acceptedDriver2: [],
    status: 'ASSIGNED',
    rating: null,
    noofvehicles: '',
  });

  const [availableDrivers, setAvailableDrivers] = useState([]);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (booking && open) {
      const {
        bookingId,
        bookingCode,
        userPhone,
        pickupLocation,
        destinationLocation,
        vehicleType,
        taxitype,
        fare,
        scheduledDate,
        acceptedDriver2 = [],
        status,
        rating,
        noofvehicles = 1,
      } = booking;

      setFormData({
        bookingId,
        bookingCode,
        userPhone,
        pickupLocation,
        destinationLocation,
        vehicleType,
        taxitype,
        fare: fare || '',
        scheduledDate: scheduledDate?.slice(0, 10),
        acceptedDriver2,
        status: status || 'ASSIGNED',
        rating: rating ?? null,
        noofvehicles,
      });

      const filteredDrivers = drivers.filter(
        (driver) =>
          driver.assignedLocations.includes(pickupLocation) &&
          driver.vehicleType === vehicleType &&
          driver.isAvailable &&
          driver.active
      );

      setAvailableDrivers(filteredDrivers);
    } else if (!open) {
      setFormData({
        bookingId: '',
        bookingCode: '',
        userPhone: '',
        pickupLocation: '',
        destinationLocation:'',
        vehicleType: '',
        taxitype: '',
        fare: '',
        scheduledDate: '',
        acceptedDriver2: [],
        status: 'ASSIGNED',
        rating: null,
        noofvehicles: '',
      });
      setErrors({});
      setAvailableDrivers([]);
    }
  }, [booking, open, drivers]);

  const handleFareChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      fare: e.target.value,
    }));
  };

  const handleDriverChange = (event) => {
    const selected = event.target.value;
    if (selected.length <= formData.noofvehicles) {
      setFormData((prev) => ({
        ...prev,
        acceptedDriver2: selected,
      }));
    }
  };

  const validate = () => {
    const newErrors = {};
    if (formData.acceptedDriver2.length === 0) {
      newErrors.acceptedDriver2 = 'Please select at least one driver';
    }
    if (formData.fare === '' || isNaN(formData.fare) || Number(formData.fare) <= 0) {
      newErrors.fare = 'Fare is required and must be a positive number';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) return;

    const updatedBooking = {
      ...formData,
      status: 'ASSIGNED',
    };

    onAssign(updatedBooking);
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ fontWeight: 600 }}>Assign Driver(s)</DialogTitle>
      <DialogContent dividers>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Typography variant="subtitle1" fontWeight={600} color="primary">
            Booking Information
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <TextField label="Booking ID" fullWidth value={formData.bookingId} disabled />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField label="Booking Code" fullWidth value={formData.bookingCode} disabled />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField label="User Phone" fullWidth value={formData.userPhone} disabled />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField label="Pickup Location" fullWidth value={formData.pickupLocation} disabled />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField label="Destination Location" fullWidth value={formData.destinationLocation} disabled />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField label="Vehicle Type" fullWidth value={formData.vehicleType.toUpperCase()} disabled />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField label="Booking Type" fullWidth value={formData.taxitype.toUpperCase()} disabled />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField label="No Of Vehicles" fullWidth value={formData.noofvehicles} disabled />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField label="Scheduled Date" fullWidth value={formData.scheduledDate} disabled />
            </Grid>
           
          </Grid>
          <Grid item xs={12} sm={6}>
              <TextField
                label="Fare (NPR)"
                fullWidth
                value={formData.fare}
                onChange={handleFareChange}
                error={!!errors.fare}
                helperText={errors.fare}
              />
            </Grid>
          <Divider sx={{ my: 1 }} />

          <Typography variant="subtitle1" fontWeight={600} color="primary">
            Assign Driver(s)
          </Typography>
          <FormControl fullWidth error={!!errors.acceptedDriver2}>
            <InputLabel>Drivers</InputLabel>
            <Select
              multiple
              value={formData.acceptedDriver2}
              onChange={handleDriverChange}
              renderValue={(selected) => selected.join(', ')}
              label="Drivers"
            >
              {availableDrivers.length > 0 ? (
                availableDrivers.map((driver) => (
                  <MenuItem
                    key={driver.phoneNumber}
                    value={driver.phoneNumber}
                    disabled={
                      !formData.acceptedDriver2.includes(driver.phoneNumber) &&
                      formData.acceptedDriver2.length >= formData.noofvehicles
                    }
                  >
                    <Checkbox checked={formData.acceptedDriver2.includes(driver.phoneNumber)} />
                    <ListItemText
                      primary={`${driver.name} - ${driver.vehicleNumber} (${driver.vehicleType})`}
                    />
                  </MenuItem>
                ))
              ) : (
                <MenuItem disabled>No drivers available</MenuItem>
              )}
            </Select>
            {errors.acceptedDriver2 && (
              <Typography variant="caption" color="error" sx={{ ml: 1 }}>
                {errors.acceptedDriver2}
              </Typography>
            )}
          </FormControl>
          <Typography variant="body2" color="text.secondary">
            Selected {formData.acceptedDriver2.length} of {formData.noofvehicles} vehicle(s)
          </Typography>
        </Box>
      </DialogContent>

      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} variant="outlined">
          Cancel
        </Button>
        <Button
          onClick={handleSubmit}
          variant="contained"
          color="primary"
          disabled={formData.acceptedDriver2.length === 0}
        >
          Assign Driver(s)
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default DriverAssignDialog;
