import React, { useState, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import InputAdornment from '@mui/material/InputAdornment';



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
import { getAllDrivers } from '../services/api';

const BookingDialog = ({ open, onClose, onSave, booking = null, isEdit = false, routes = [] }) => {
  const [formData, setFormData] = useState({
    bookingId:'',
    bookingCode: '',
    userPhone: '',
    pickupLocation: '',
    vehicleType: '',
    taxitype: '',
    hrs:'',
    fare: '',
    acceptedDriver: '',
    status: 'ASSIGNED',
    rating: null,
  });
  

  const [errors, setErrors] = useState({});
  const [drivers, setDrivers] = useState([]);
  const [loadingDrivers, setLoadingDrivers] = useState(false);

  // Destructure formData here for useEffect dependencies
  const {  vehicleType,taxitype} = formData;

  // Generate random 4-digit booking code
  const generateBookingCode = () => {
    return Math.floor(1000 + Math.random() * 9000).toString();
  };
  const generateBookingId=()=>{
    return uuidv4();
  };

  useEffect(() => {
    if (open) {
      fetchDrivers();

      // Generate booking code only if NOT editing and no booking code set yet
      if (!isEdit) {
        setFormData(prev => ({
          ...prev,
          bookingId:generateBookingId(),
          bookingCode: generateBookingCode(),
          status: 'ASSIGNED',
          rating: null,
        }));
      }
    }
  }, [open, isEdit]);
  
  
  useEffect(() => {
    if (booking && isEdit) {
      setFormData({
        bookingId: booking.bookingId|| '',
        bookingCode: booking.bookingCode || '',
        userPhone: booking.userPhone || '',
        pickupLocation: booking.pickupLocation || '',
        vehicleType: booking.vehicleType || '',
        taxitype: booking.taxitype || '',
        hrs:booking.hrs||'',
        fare: booking.fare !== undefined ? booking.fare : '',
        acceptedDriver: booking.acceptedDriver || '',
        status: booking.status || 'ASSIGNED',
        rating: booking.rating ?? null,
      });
    } else if (!open) {
      // reset form when dialog closed
      setFormData({
        bookingId:'',
        bookingCode: '',
        userPhone: '',
        pickupLocation: '',
        vehicleType: '',
        taxitype: '',
        hrs:'',
        fare: '',
        acceptedDriver: '',
        status: 'ASSIGNED',
        rating: '',
      });
      setErrors({});
    }
  }, [booking, isEdit, open]);

  // --- FIXED useEffect for fare calculation ---
  useEffect(() => {
    if (routes.length > 0 && vehicleType && taxitype) {
      const matchedRoute = routes.find((route) => route.active); // find active fare record
  
      if (
        matchedRoute?.fares?.[taxitype]?.[vehicleType] !== undefined
      ) {
        const baseRate = matchedRoute.fares[taxitype][vehicleType];
  
        if (taxitype === 'hourly') {
          const calculatedFare = baseRate * Number(formData.hrs);
          if (formData.fare !== calculatedFare) {
            setFormData((prev) => ({
              ...prev,
              fare: calculatedFare,
            }));
          }
        } else {
          if (formData.fare !== baseRate) {
            setFormData((prev) => ({
              ...prev,
              fare: baseRate,
            }));
          }
        }
      }
    }
  }, [vehicleType, taxitype, routes, formData.hrs, formData.fare]);
  
  

  const fetchDrivers = async () => {
    setLoadingDrivers(true);
    try {
      const response = await getAllDrivers();
      const availableDrivers = response.data.filter(driver => driver.isAvailable === true);
      setDrivers(availableDrivers);
    } catch (error) {
      console.error('Error fetching drivers:', error);
    } finally {
      setLoadingDrivers(false);
    }
  };

  const handleChange = (field, value) => {
    if (field === 'userPhone') {
      const digitsOnly = value.replace(/^\+977/, '');
      value = '+977' + digitsOnly;
    }
  
    // Auto-set hrs when taxitype changes
    if (field === 'taxitype') {
      let hrsValue = '';
      if (value === 'fullDay') hrsValue = 9;
      else if (value === 'halfDay') hrsValue = 4;
  
      setFormData(prev => ({
        ...prev,
        [field]: value,
        hrs: hrsValue !== '' ? hrsValue : prev.hrs,
      }));
  
      if (errors.hrs) {
        setErrors(prev => ({
          ...prev,
          hrs: '',
        }));
      }
  
      return; // avoid running rest of handleChange
    }
  
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));
  
    if (errors[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: '',
      }));
    }
  };
  
  
  const validateForm = () => {
    const newErrors = {};
    if (!formData.bookingId) newErrors.bookingId = 'Booking code is required';
    if (!formData.bookingCode) newErrors.bookingCode = 'Booking code is required';
    if (!formData.userPhone.trim()) newErrors.userPhone = 'User phone is required';
    if (!formData.acceptedDriver) newErrors.acceptedDriver = 'Driver is required';
    if (!formData.pickupLocation.trim()) newErrors.pickupLocation = 'Pickup location is required';
    if (!formData.hrs) newErrors.acceptedDriver = 'Hours is required';
    if (!formData.vehicleType) newErrors.vehicleType = 'Vehicle type is required';

    if (formData.fare === '' || formData.fare === null) {
      newErrors.fare = 'Fare is required';
    } else if (isNaN(formData.fare) || Number(formData.fare) <= 0) {
      newErrors.fare = 'Fare must be a number greater than 0';
    }

    const validStatuses = ['PENDING', 'ASSIGNED', 'CANCELLED', 'COMPLETED', 'COMPLETION_PENDING'];
    if (!validStatuses.includes(formData.status)) {
      newErrors.status = 'Invalid status selected';
    }

 

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    if (validateForm()) {
      const bookingData = {
        ...formData,
        fare: Number(formData.fare),
        rating: formData.rating || null,
        hrs: Number(formData.hrs),
      };
      console.log('Submitting booking data:', bookingData);
      onSave(bookingData);
      onClose();
    }
  };

  const handleClose = () => {
    setFormData({
      bookingCode: '',
      userPhone: '',
      pickupLocation: '',
      vehicleType: '',
      taxitype: '',
      hrs:'',
      fare: '',
      acceptedDriver: '',
      status: 'ASSIGNED',
      rating: '',
    });
    setErrors({});
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
      <DialogTitle>{isEdit ? 'Edit Booking' : 'Add New Booking'}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <Box sx={{ display: 'flex', gap: 2 }}>
   


<TextField
  fullWidth
  label="Booking ID"
  value={formData.bookingId || ''}
  onChange={(e) => handleChange('bookingId', e.target.value)}
  error={!!errors.bookingId}
  helperText={errors.bookingId}
  disabled={isEdit}  // disable editing if editing existing booking
/>
<TextField
              fullWidth
              label="Booking Code"
              value={formData.bookingCode}
              onChange={(e) => handleChange('bookingCode', e.target.value)}
              error={!!errors.bookingCode}
              helperText={errors.bookingCode}
              disabled={isEdit} // prevent editing bookingCode once created
            />

<TextField
  fullWidth
  label="User Phone"
  value={formData.userPhone.replace(/^\+977/, '')} // show digits only in input
  onChange={(e) => handleChange('userPhone', e.target.value)} // handle change with prefix add
  error={!!errors.userPhone}
  helperText={errors.userPhone}
  InputProps={{
    startAdornment: <InputAdornment position="start">+977</InputAdornment>,
  }}
/>



          </Box>

          


          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField
              fullWidth
              label="Pickup Location"
              value={formData.pickupLocation}
              onChange={(e) => handleChange('pickupLocation', e.target.value)}
              error={!!errors.pickupLocation}
              helperText={errors.pickupLocation}
            />
          
        
          </Box>
          <FormControl fullWidth error={!!errors.vehicleType}>
            <InputLabel>Vehicle Type</InputLabel>
            <Select
              value={formData.vehicleType}
              label="Vehicle Type"
              onChange={(e) => handleChange('vehicleType', e.target.value)}
            >
              <MenuItem value=""><em>None</em></MenuItem>
              <MenuItem value="car">Car</MenuItem>
              <MenuItem value="suv">SUV</MenuItem>
            </Select>
            {errors.vehicleType && (
              <Typography variant="caption" color="error" sx={{ mt: 0.5, ml: 1.5 }}>
                {errors.vehicleType}
              </Typography>
            )}
          </FormControl>
          <FormControl fullWidth error={!!errors.acceptedDriver}>
  <InputLabel>Driver</InputLabel>
  <Select
    value={formData.acceptedDriver}
    label="Driver"
    onChange={(e) => handleChange('acceptedDriver', e.target.value)}
    disabled={loadingDrivers}
  >
    {drivers
      .filter(driver =>
        driver.assignedLocations.includes(formData.pickupLocation) &&
        driver.vehicleType === formData.vehicleType // ✅ NEW condition
      )
      .map(driver => (
        <MenuItem key={driver._id} value={driver.phoneNumber}>
          {driver.name} - {driver.vehicleNumber} ({driver.vehicleType})
        </MenuItem>
      ))}
  </Select>

  {errors.acceptedDriver && (
    <Typography variant="caption" color="error" sx={{ mt: 0.5, ml: 1.5 }}>
      {errors.acceptedDriver}
    </Typography>
  )}
</FormControl>



<FormControl fullWidth sx={{ mt: 2 }}>
  <InputLabel>Taxi Type</InputLabel>
  <Select
    value={formData.taxitype}
    label="Taxi Type"
    onChange={(e) => handleChange('taxitype', e.target.value)}
  >
    <MenuItem value="fullDay">Full Day</MenuItem>
    <MenuItem value="halfDay">Half Day</MenuItem>
    <MenuItem value="hourly">Hourly</MenuItem>
  </Select>
</FormControl>
<TextField
  fullWidth
  label="Hours"
  type="number"
  inputProps={{ min: 1, step: 1 }} // restrict to integers only
  value={formData.hrs}
  onChange={(e) => handleChange('hrs', e.target.value)}
  error={!!errors.hrs}
  helperText={errors.hrs}
/>


<TextField
  fullWidth
  label="Fare (NPR)"
  type="number"
  value={formData.fare}
  onChange={(e) => handleChange('fare', e.target.value)}
  error={!!errors.fare}
  helperText={
    !!routes.find(route =>
      route.active &&
      route.fares?.[formData.taxitype]?.[formData.vehicleType] !== undefined
    )
      ? (formData.taxitype === 'hourly'
          ? 'Auto-calculated: Hourly rate × total hours'
          : 'Auto-filled based on vehicle & taxi type')
      : errors.fare
  }
  disabled={
    !!routes.find(route =>
      route.active &&
      route.fares?.[formData.taxitype]?.[formData.vehicleType] !== undefined
    )
  }
/>


          <FormControl fullWidth error={!!errors.status}>
            <InputLabel>Status</InputLabel>
            <Select
              value="ASSIGNED"
              label="Status"
              disabled
            >
              <MenuItem value="ASSIGNED">Assigned</MenuItem>
            </Select>
            {errors.status && (
              <Typography variant="caption" color="error" sx={{ mt: 0.5, ml: 1.5 }}>
                {errors.status}
              </Typography>
            )}
          </FormControl>

          <FormControl fullWidth error={!!errors.rating}>
            <InputLabel>Rating</InputLabel>
            <Select
              value={formData.rating || ''}
              label="Rating"
              onChange={(e) => handleChange('rating', e.target.value)}
            >
              <MenuItem value="">None</MenuItem>
              <MenuItem value="GOOD">Good</MenuItem>
              <MenuItem value="VERY GOOD">Very Good</MenuItem>
              <MenuItem value="EXCELLENT">Excellent</MenuItem>
            </Select>
            {errors.rating && (
              <Typography variant="caption" color="error" sx={{ mt: 0.5, ml: 1.5 }}>
                {errors.rating}
              </Typography>
            )}
          </FormControl>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose}>Cancel</Button>
        <Button onClick={handleSubmit} variant="contained">
          {isEdit ? 'Update' : 'Create'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default BookingDialog;
