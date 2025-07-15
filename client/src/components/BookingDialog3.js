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


const BookingDialog = ({ open, onClose, onSave, booking = null, isEdit = false, }) => {
  const [formData, setFormData] = useState({
    bookingId:'',
    bookingCode: '',
    userPhone: '',
    pickupLocation: '',
    destinationLocation:'',
    vehicleType: '',
    noofvehicles:'',
    scheduledDate:'',
    taxitype: '',
    fare: '',
    status: 'ADMINHANDLED',
    rating: null,
  });
  

  const [errors, setErrors] = useState({});


  // Destructure formData here for useEffect dependencies



  // Generate random 4-digit booking code
  const generateBookingCode = () => {
    return Math.floor(1000 + Math.random() * 9000).toString();
  };
  const generateBookingId=()=>{
    return uuidv4();
  };

  useEffect(() => {
    if (open) {
     

      // Generate booking code only if NOT editing and no booking code set yet
      if (!isEdit) {
        setFormData(prev => ({
          ...prev,
          bookingId:generateBookingId(),
          bookingCode: generateBookingCode(),
          status: 'ADMINHANDLED',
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
        destinationLocation:booking.destinationLocation||'',
        vehicleType: booking.vehicleType || '',
        noofvehicles: booking.noofvehicles || '',
        scheduledDate: booking.scheduledDate || '',
        taxitype: booking.taxitype || '',
        fare: booking.fare !== undefined ? booking.fare : '',
        status: booking.status || 'ADMINHANDLED',
        rating: booking.rating ?? null,
      });
    } else if (!open) {
      // reset form when dialog closed
      setFormData({
        bookingId:'',
        bookingCode: '',
        userPhone: '',
        pickupLocation: '',
        destinationLocation:'',
        vehicleType: '',
        noofvehicles:'',
        scheduledDate:'',
        taxitype: '',
        fare: '',
  
        status: 'ADMINHANDLED',
        rating: null,
      });
      setErrors({});
    }
  }, [booking, isEdit, open]);

  // --- FIXED useEffect for fare calculation ---
 

 
 
  const handleChange = (field, value) => {
    if (field === 'userPhone') {
      // Remove any existing +977 prefix, then add +977 again
      const digitsOnly = value.replace(/^\+977/, '');
      value = '+977' + digitsOnly;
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

    if (!formData.pickupLocation.trim()) newErrors.pickupLocation = 'Pickup location is required';
    if (!formData.destinationLocation.trim()) newErrors.destinationLocation = 'Pickup location is required';


    if (!formData.vehicleType) newErrors.vehicleType = 'Vehicle type is required';



    const validStatuses = ['PENDING', 'ASSIGNED', 'CANCELLED', 'COMPLETED', 'COMPLETION_PENDING','ADMINHANDLED'];
    if (!validStatuses.includes(formData.status)) {
      newErrors.status = 'Invalid status selected';
    }

 

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    if (validateForm()) {
      console.log('✅ Create button clicked');
      const bookingData = {
        ...formData,
        rating: formData.rating || null,
        scheduledDate: formData.scheduledDate || null,
      };

      onSave(bookingData);
      onClose();
    }
  };

  const handleClose = () => {
    setFormData({
        bookingId:'',
        bookingCode: '',
        userPhone: '',
        pickupLocation: '',
        destinationLocation:'',
        vehicleType: '',
        noofvehicles:'',
        scheduledDate:'',
        taxitype: '',
        fare: '',
    
        status: 'ADMINHANDLED',
        rating: null,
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
            <TextField
              fullWidth
              label="Destination Location"
              value={formData.destinationLocation}
              onChange={(e) => handleChange('destinationLocation', e.target.value)}
              error={!!errors.destinationLocation}
              helperText={errors.destinationLocation}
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
          


         <FormControl fullWidth sx={{ mt: 2 }}>
           <InputLabel>Taxi Type</InputLabel>
           <Select
             value={formData.taxitype}
             label="Taxi Type"
             onChange={(e) => handleChange('taxitype', e.target.value)}
           >
             <MenuItem value="Wedding">Wedding</MenuItem>
             <MenuItem value="Seminar">Seminar</MenuItem>
           </Select>
         </FormControl>
         <TextField
  fullWidth
  label="Number of Vehicles"
  type="number"
  inputProps={{ min: 1, step: 1 }}
  value={formData.noofvehicles}
  onChange={(e) => handleChange('noofvehicles', e.target.value)} // ✅ updates correct field
  error={!!errors.noofvehicles}
  helperText={errors.noofvehicles}
/>

  

          <TextField
  fullWidth
  label="Scheduled Date"
  type="date"
  value={formData.scheduledDate || ''}
  onChange={(e) => handleChange('scheduledDate', e.target.value)}
  InputLabelProps={{ shrink: true }}
/>



          
          <FormControl fullWidth error={!!errors.status}>
            <InputLabel>Status</InputLabel>
            <Select
              value="ADMINHANDLED"
              label="Status"
              disabled
            >
              <MenuItem value="ADMINHANDLED">ADMINHANDLED</MenuItem>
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
