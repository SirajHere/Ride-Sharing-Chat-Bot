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
  Chip,
} from '@mui/material';

const DriverDialog = ({ open, onClose, onSave, driver = null, isEdit = false }) => {
  const [formData, setFormData] = useState({
    name: '',
    phoneNumber: '',
    vehicleType: 'car',
    vehicleNumber: '',
    isAvailable: true,
    active: true,
    assignedLocations: [],
  });

  const [errors, setErrors] = useState({});
  const [locationInput, setLocationInput] = useState('');

  const vehicleTypes = ['car', 'bike', 'suv'];
  const commonLocations = ['Kathmandu', 'Lalitpur', 'Bhaktapur', 'Pokhara', 'Butwal', 'Bhairahawa', 'Lekhnath'];

  useEffect(() => {
    if (driver && isEdit) {
      setFormData({
        name: driver.name || '',
        phoneNumber: driver.phoneNumber || '',
        vehicleType: driver.vehicleType || 'car',
        vehicleNumber: driver.vehicleNumber || '',
        isAvailable: driver.isAvailable !== undefined ? driver.isAvailable : true,
        active: driver.active !== undefined ? driver.active : true,
        assignedLocations: driver.assignedLocations || [],
      });
    }
  }, [driver, isEdit]);

  const handleChange = (field, value) => {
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

  const handleAddLocation = () => {
    if (locationInput.trim() && !formData.assignedLocations.includes(locationInput.trim())) {
      setFormData(prev => ({
        ...prev,
        assignedLocations: [...prev.assignedLocations, locationInput.trim()],
      }));
      setLocationInput('');
    }
  };

  const handleRemoveLocation = (locationToRemove) => {
    setFormData(prev => ({
      ...prev,
      assignedLocations: prev.assignedLocations.filter(location => location !== locationToRemove),
    }));
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) newErrors.name = 'Name is required';
    if (!formData.phoneNumber.trim()) newErrors.phoneNumber = 'Phone number is required';
    if (!formData.vehicleNumber.trim()) newErrors.vehicleNumber = 'Vehicle number is required';

    // Nepal phone validation
    const phoneRegex = /^(\+977|977)?[0-9]{10}$/;
    if (formData.phoneNumber && !phoneRegex.test(formData.phoneNumber.replace(/\s/g, ''))) {
      newErrors.phoneNumber = 'Please enter a valid Nepali phone number';
    }

    // vehicleType validation
    if (!vehicleTypes.includes(formData.vehicleType)) {
      newErrors.vehicleType = 'Please select a valid vehicle type';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    if (validateForm()) {
      onSave(formData);
      onClose();
    }
  };

  const handleClose = () => {
    setFormData({
      name: '',
      phoneNumber: '',
      vehicleType: 'car',
      vehicleNumber: '',
      isAvailable: true,
      active: true,
      assignedLocations: [],
    });
    setErrors({});
    setLocationInput('');
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
      <DialogTitle>{isEdit ? 'Edit Driver' : 'Add New Driver'}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField
              fullWidth
              label="Full Name"
              value={formData.name}
              onChange={(e) => handleChange('name', e.target.value)}
              error={!!errors.name}
              helperText={errors.name}
            />
            <TextField
              fullWidth
              label="Phone Number"
              value={formData.phoneNumber}
              onChange={(e) => handleChange('phoneNumber', e.target.value)}
              error={!!errors.phoneNumber}
              helperText={errors.phoneNumber}
              placeholder="+9779857000000"
            />
          </Box>

          <Box sx={{ display: 'flex', gap: 2 }}>
            <FormControl fullWidth error={!!errors.vehicleType}>
              <InputLabel>Vehicle Type</InputLabel>
              <Select
                value={formData.vehicleType}
                label="Vehicle Type"
                onChange={(e) => handleChange('vehicleType', e.target.value)}
              >
                {vehicleTypes.map(type => (
                  <MenuItem key={type} value={type}>
                    {type.charAt(0).toUpperCase() + type.slice(1)}
                  </MenuItem>
                ))}
              </Select>
              {errors.vehicleType && (
                <Box sx={{ color: 'error.main', mt: 0.5, ml: 1 }}>
                  {errors.vehicleType}
                </Box>
              )}
            </FormControl>

            <TextField
              fullWidth
              label="Vehicle Number"
              value={formData.vehicleNumber}
              onChange={(e) => handleChange('vehicleNumber', e.target.value)}
              error={!!errors.vehicleNumber}
              helperText={errors.vehicleNumber}
              placeholder="Ba 1 Ja 1234"
            />
          </Box>

          <Box sx={{ display: 'flex', gap: 2 }}>
            <FormControl fullWidth>
              <InputLabel>Availability</InputLabel>
              <Select
                value={formData.isAvailable}
                label="Availability"
                onChange={(e) => handleChange('isAvailable', e.target.value === 'true')}
              >
                <MenuItem value={true}>Available</MenuItem>
                <MenuItem value={false}>Unavailable</MenuItem>
              </Select>
            </FormControl>
            <FormControl fullWidth>
              <InputLabel>Active</InputLabel>
              <Select
                value={formData.active}
                label="Active"
                onChange={(e) => handleChange('active', e.target.value === 'true')}
              >
                <MenuItem value={true}>Active</MenuItem>
                <MenuItem value={false}>Inactive</MenuItem>
              </Select>
            </FormControl>
          </Box>

          <Box>
            <TextField
              fullWidth
              label="Add Assigned Location"
              value={locationInput}
              onChange={(e) => setLocationInput(e.target.value)}
              onKeyPress={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddLocation();
                }
              }}
              helperText="Press Enter to add location"
            />
            <Box sx={{ mt: 1, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {formData.assignedLocations.map((location, index) => (
                <Chip
                  key={index}
                  label={location}
                  onDelete={() => handleRemoveLocation(location)}
                  color="primary"
                  variant="outlined"
                />
              ))}
            </Box>
            <Box sx={{ mt: 1 }}>
              <small>Quick add: </small>
              {commonLocations.map(location => (
                <Chip
                  key={location}
                  label={location}
                  size="small"
                  onClick={() => {
                    if (!formData.assignedLocations.includes(location)) {
                      setFormData(prev => ({
                        ...prev,
                        assignedLocations: [...prev.assignedLocations, location],
                      }));
                    }
                  }}
                  sx={{ mr: 0.5, mb: 0.5 }}
                />
              ))}
            </Box>
          </Box>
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

export default DriverDialog;
