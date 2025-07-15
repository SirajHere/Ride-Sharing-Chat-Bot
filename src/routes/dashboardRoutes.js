const express = require('express');
const router = express.Router();
const Driver = require('../models/Driver');
const Booking = require('../models/BookingRequest');
const Route = require('../models/Route');

// Get dashboard summary data
router.get('/', async (req, res) => {
  try {
    // Count active drivers
    const activeDrivers = await Driver.countDocuments({ isAvailable: true });

    // Count bookings created today
    const todayBookings = await Booking.countDocuments({
      createdAt: {
        $gte: new Date().setHours(0, 0, 0, 0),
        $lt: new Date().setHours(23, 59, 59, 999),
      },
    });

    // Calculate total revenue from completed bookings
    const totalRevenueAgg = await Booking.aggregate([
      { $match: { status: 'COMPLETED' } },
      { $group: { _id: null, totalFare: { $sum: '$fare' } } }
    ]);
    const totalRevenue = totalRevenueAgg[0]?.totalFare || 0;

    // Get 3 most recent routes
    const recentRoutes = await Route.find()
      .sort({ createdAt: -1 })
      .limit(3);

    res.json({
      activeDrivers,
      todayBookings,
      totalRevenue,
      recentRoutes: recentRoutes.map(route => ({
        id: route._id,
        route: `${route.source} → ${route.destination}`,
        status: route.active ? 'active' : 'inactive',
        fare: `NPR ${route.fares.car.toFixed(2)}`,
        time: new Date(route.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      }))
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

module.exports = router;
