const express = require('express');
const router = express.Router();
const Route = require('../models/route2');

// Get all routes
router.get('/', async (req, res) => {
  try {
    const routes = await Route.find();
    res.json(routes);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Get a single route by ID
router.get('/:id', async (req, res) => {
  try {
    const route = await Route.findById(req.params.id);
    if (!route) {
      return res.status(404).json({ msg: 'Route not found' });
    }
    res.json(route);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Create a new route
router.post('/', async (req, res) => {
  const { source, destination, distance, estimatedTime, baseFare, status, drivers, fares, active } = req.body;
  try {
    // Check if route already exists
    const existingRoute = await Route.findOne({ source, destination });
    if (existingRoute) {
      return res.status(400).json({ msg: 'Route already exists between these locations' });
    }

    const newRoute = new Route({
      source,
      destination,
      distance,
      estimatedTime,
      baseFare,
      status,
      drivers,
      fares,
      active,
    });
    const route = await newRoute.save();
    res.json(route);
  } catch (err) {
    console.error('Route creation error:', err.message);
    if (err.code === 11000) {
      return res.status(400).json({ msg: 'Route already exists between these locations' });
    }
    res.status(500).json({ msg: 'Server Error', error: err.message });
  }
});

// Update a route by ID
router.put('/:id', async (req, res) => {
  const { source, destination, distance, estimatedTime, baseFare, status, drivers, fares, active } = req.body;
  const routeFields = {};
  if (source) routeFields.source = source;
  if (destination) routeFields.destination = destination;
  if (distance) routeFields.distance = distance;
  if (estimatedTime) routeFields.estimatedTime = estimatedTime;
  if (baseFare) routeFields.baseFare = baseFare;
  if (status) routeFields.status = status;
  if (drivers) routeFields.drivers = drivers;
  if (fares) routeFields.fares = fares;
  if (active !== undefined) routeFields.active = active;

  try {
    let route = await Route.findById(req.params.id);
    if (!route) return res.status(404).json({ msg: 'Route not found' });

    // Check for duplicate if source or destination is being updated
    if ((source || destination) && (source !== route.source || destination !== route.destination)) {
      const existingRoute = await Route.findOne({ 
        source: source || route.source, 
        destination: destination || route.destination,
        _id: { $ne: req.params.id }
      });
      if (existingRoute) {
        return res.status(400).json({ msg: 'Route already exists between these locations' });
      }
    }

    route = await Route.findByIdAndUpdate(
      req.params.id,
      { $set: routeFields },
      { new: true }
    );
    res.json(route);
  } catch (err) {
    console.error('Route update error:', err.message);
    if (err.code === 11000) {
      return res.status(400).json({ msg: 'Route already exists between these locations' });
    }
    res.status(500).json({ msg: 'Server Error', error: err.message });
  }
});

// Delete a route by ID
router.delete('/:id', async (req, res) => {
  try {
    const route = await Route.findById(req.params.id);
    if (!route) {
      return res.status(404).json({ msg: 'Route not found' });
    }
    await Route.findByIdAndDelete(req.params.id);
    res.json({ msg: 'Route removed' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

module.exports = router; 