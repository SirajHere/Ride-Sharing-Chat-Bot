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

const RouteDialog = ({ open, onClose, onSave, route = null, isEdit = false }) => {
  const [formData, setFormData] = useState({
    source: '',
    destination: '',
    baseFare: '',
    status: 'active',
    fares: {
      car: '',
      bike: '',
      suv: '',
    },
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (route && isEdit) {
      setFormData({
        source: route.source || '',
        destination: route.destination || '',
        baseFare: route.baseFare || '',
        status: route.active ? 'active' : 'inactive',
        fares: {
          car: route.fares?.car || '',
          bike: route.fares?.bike || '',
          suv: route.fares?.suv || '',
        },
      });
    }
  }, [route, isEdit]);

  const handleChange = (field, value) => {
    if (field.includes('.')) {
      const [parent, child] = field.split('.');
      setFormData(prev => ({
        ...prev,
        [parent]: {
          ...prev[parent],
          [child]: value,
        },
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [field]: value,
      }));
    }

    if (errors[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: '',
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.source.trim()) newErrors.source = 'Source is required';
    if (!formData.destination.trim()) newErrors.destination = 'Destination is required';
    if (!formData.fares.car) newErrors.carFare = 'Car fare is required';
    if (!formData.fares.bike) newErrors.bikeFare = 'Bike fare is required';
    if (!formData.fares.suv) newErrors.suvFare = 'SUV fare is required';

    if (formData.source === formData.destination) {
      newErrors.destination = 'Source and destination cannot be the same';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    if (validateForm()) {
      const routeData = {
        ...formData,
        active: formData.status === 'active',
        baseFare: formData.baseFare || 0,
      };

      onSave(routeData);
      onClose();
    }
  };

  const handleClose = () => {
    setFormData({
      source: '',
      destination: '',
      baseFare: '',
      status: 'active',
      fares: {
        car: '',
        bike: '',
        suv: '',
      },
    });
    setErrors({});
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
      <DialogTitle>
        {isEdit ? 'Edit Route' : 'Add New Route'}
      </DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField
              fullWidth
              label="Source"
              value={formData.source}
              onChange={(e) => handleChange('source', e.target.value)}
              error={!!errors.source}
              helperText={errors.source}
            />
            <TextField
              fullWidth
              label="Destination"
              value={formData.destination}
              onChange={(e) => handleChange('destination', e.target.value)}
              error={!!errors.destination}
              helperText={errors.destination}
            />
          </Box>

          <TextField
            fullWidth
            label="Base Fare (optional)"
            type="number"
            value={formData.baseFare}
            onChange={(e) => handleChange('baseFare', e.target.value)}
          />

          <Typography variant="h6" sx={{ mt: 2 }}>Fares (NPR)</Typography>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField
              fullWidth
              label="Car Fare"
              type="number"
              value={formData.fares.car}
              onChange={(e) => handleChange('fares.car', e.target.value)}
              error={!!errors.carFare}
              helperText={errors.carFare}
            />
            <TextField
              fullWidth
              label="Bike Fare"
              type="number"
              value={formData.fares.bike}
              onChange={(e) => handleChange('fares.bike', e.target.value)}
              error={!!errors.bikeFare}
              helperText={errors.bikeFare}
            />
            <TextField
              fullWidth
              label="SUV Fare"
              type="number"
              value={formData.fares.suv}
              onChange={(e) => handleChange('fares.suv', e.target.value)}
              error={!!errors.suvFare}
              helperText={errors.suvFare}
            />
          </Box>

          <FormControl fullWidth>
            <InputLabel>Status</InputLabel>
            <Select
              value={formData.status}
              label="Status"
              onChange={(e) => handleChange('status', e.target.value)}
            >
              <MenuItem value="active">Active</MenuItem>
              <MenuItem value="inactive">Inactive</MenuItem>
            </Select>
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

export default RouteDialog;
