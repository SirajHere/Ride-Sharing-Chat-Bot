const express = require('express');
const router = express.Router();
const Driver = require('../models/Driver');

// Get all drivers
router.get('/', async (req, res) => {
  try {
    const drivers = await Driver.find();
    res.json(drivers);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Get a single driver by ID
router.get('/:id', async (req, res) => {
  try {
    const driver = await Driver.findById(req.params.id);
    if (!driver) {
      return res.status(404).json({ msg: 'Driver not found' });
    }
    res.json(driver);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Create a new driver
router.post('/', async (req, res) => {
  const { 
    name, 
    phoneNumber, 
    vehicleType, 
    vehicleNumber, 
    assignedLocations, 
    isAvailable, 
    active 
  } = req.body;
  
  try {
    // Check if driver with same phone number already exists
    const existingDriver = await Driver.findOne({ phoneNumber });
    if (existingDriver) {
      return res.status(400).json({ msg: 'Driver with this phone number already exists' });
    }

    const newDriver = new Driver({
      name,
      phoneNumber,
      vehicleType,
      vehicleNumber,
      assignedLocations,
      isAvailable,
      active,
    });
    const driver = await newDriver.save();
    res.json(driver);
  } catch (err) {
    console.error('Driver creation error:', err.message);
    if (err.code === 11000) {
      return res.status(400).json({ msg: 'Driver with this phone number already exists' });
    }
    res.status(500).json({ msg: 'Server Error', error: err.message });
  }
});

// Update a driver by ID
router.put('/:id', async (req, res) => {
  const { 
    name, 
    phoneNumber, 
    vehicleType, 
    vehicleNumber, 
    assignedLocations, 
    isAvailable, 
    active 
  } = req.body;
  
  const driverFields = {};
  if (name) driverFields.name = name;
  if (phoneNumber) driverFields.phoneNumber = phoneNumber;
  if (vehicleType) driverFields.vehicleType = vehicleType;
  if (vehicleNumber) driverFields.vehicleNumber = vehicleNumber;
  if (assignedLocations) driverFields.assignedLocations = assignedLocations;
  if (isAvailable !== undefined) driverFields.isAvailable = isAvailable;
  if (active !== undefined) driverFields.active = active;

  try {
    let driver = await Driver.findById(req.params.id);
    if (!driver) return res.status(404).json({ msg: 'Driver not found' });

    // Check for duplicate phone number if phone number is being updated
    if (phoneNumber && phoneNumber !== driver.phoneNumber) {
      const existingDriver = await Driver.findOne({ 
        phoneNumber, 
        _id: { $ne: req.params.id } 
      });
      if (existingDriver) {
        return res.status(400).json({ msg: 'Driver with this phone number already exists' });
      }
    }

    driver = await Driver.findByIdAndUpdate(
      req.params.id,
      { $set: driverFields },
      { new: true }
    );
    res.json(driver);
  } catch (err) {
    console.error('Driver update error:', err.message);
    if (err.code === 11000) {
      return res.status(400).json({ msg: 'Driver with this phone number already exists' });
    }
    res.status(500).json({ msg: 'Server Error', error: err.message });
  }
});

// Delete a driver by ID
router.delete('/:id', async (req, res) => {
  try {
    const driver = await Driver.findById(req.params.id);
    if (!driver) {
      return res.status(404).json({ msg: 'Driver not found' });
    }
    await Driver.findByIdAndDelete(req.params.id);
    res.json({ msg: 'Driver removed' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

module.exports = router;
