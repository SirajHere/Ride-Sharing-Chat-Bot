const express = require('express');
const router = express.Router();
const BookingRequest = require('../models/BookingRequest');
const Driver = require('../models/Driver');
const { sendBookingToDriver3 } = require('../bot.js'); // update path correctly
const { sendDeletingToDriver3 } = require('../bot.js');
const { sendBookingUpdateToBot3 } = require('../bot.js'); 
const { sendUpdateToDriver33 } = require('../bot.js');// adjust path as needed


// Get all booking requests
router.get('/', async (req, res) => {
  try {
    const bookings = await BookingRequest.find();
    res.json(bookings);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Get a booking request by ID
router.get('/:id', async (req, res) => {
  try {
    const booking = await BookingRequest.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ msg: 'Booking not found' });
    }
    res.json(booking);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Create a new booking request
 // make sure to import Driver model at top

router.post('/', async (req, res) => {
  const {
    bookingId,
    bookingCode,
    userPhone,
    pickupLocation,
    destinationLocation,
    vehicleType,
    noofvehicles,
    taxitype,
    fare,
    scheduledDate,
    notifiedDrivers,
    acceptedDriver, 
    acceptedDriver2, // driver phoneNumber or _id
    status,
    rating
  } = req.body;

  try {
    // Step 1: Mark the driver as unavailable before booking is saved
    console.log('reached here');

    
    // Step 2: Save the booking
    const newBooking = new BookingRequest({
      bookingId,
    bookingCode,
    userPhone,
    pickupLocation,
    destinationLocation,
    vehicleType,
    noofvehicles,
    taxitype,
    fare,
    scheduledDate,
    notifiedDrivers,
    acceptedDriver,
    acceptedDriver2,  // driver phoneNumber or _id
    status,
    rating
    });

    const savedBooking = await newBooking.save();
    await sendBookingToDriver3({
      bookingId,
    bookingCode,
    userPhone,
    pickupLocation,
    destinationLocation,
    vehicleType,
    noofvehicles,
    taxitype,
    fare,
    scheduledDate,
    notifiedDrivers,
    acceptedDriver,
    acceptedDriver2,  // driver phoneNumber or _id
    status,
    rating
    });
    

    res.json(savedBooking);
  } catch (err) {
    console.error('Booking creation error:', err.message);
    res.status(500).json({ msg: 'Server Error', error: err.message });
  }
});



// Update a booking request by ID
 // adjust path & function name as needed

 router.put('/:id', async (req, res) => {
  const updatedFields = req.body;

  try {
    // Step 1: Find existing booking
    let existingBooking = await BookingRequest.findById(req.params.id);
    if (!existingBooking) {
      return res.status(404).json({ msg: 'Booking not found' });
    }

    // Step 2: Update booking directly
    const updatedBooking = await BookingRequest.findByIdAndUpdate(
      req.params.id,
      { $set: updatedFields },
      { new: true }
    );

   //Step 3: Notify bot (optional, remove if not needed)
    await sendBookingUpdateToBot3({
      updatedBooking,
    });

    // Step 4: Respond
    res.json(updatedBooking);
  } catch (err) {
    console.error('Booking update error:', err.message);
    res.status(500).json({ msg: 'Server Error', error: err.message });
  }
});

// Delete a booking request by ID
router.delete('/:id', async (req, res) => {
  try {
    const booking = await BookingRequest.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ msg: 'Booking not found' });
    }

    // Step 1: Mark all drivers in acceptedDriver2 as available
    if (Array.isArray(booking.acceptedDriver2) && booking.acceptedDriver2.length > 0) {
      await Driver.updateMany(
        { phoneNumber: { $in: booking.acceptedDriver2 } },
        { isAvailable: true }
      );
    }

    // Step 2: Notify bot or handle external logic
    try {
      await sendDeletingToDriver3({
        bookingCode: booking.bookingCode,
        userPhone: booking.userPhone,
        acceptedDriver2: booking.acceptedDriver2 || []
      });
    } catch (err) {
      console.error('Error in sendDeletingToDriver5:', err);
      // Optional: return res.status(500).json({ msg: 'Failed to update driver' });
    }

    // Step 3: Delete the booking
    await BookingRequest.findByIdAndDelete(req.params.id);

    res.json({ msg: 'Booking deleted and drivers marked as available' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});


// Assign or change driver for a booking
router.put('/assign-driver/:id', async (req, res) => {
  const bookingId = req.params.id;
  const updatedData = req.body;

  // Check acceptedDriver2 array exists and is non-empty
  if (!Array.isArray(updatedData.acceptedDriver2) || updatedData.acceptedDriver2.length === 0) {
    return res.status(400).json({ msg: 'At least one driver is required for assignment' });
  }

  try {
    const booking = await BookingRequest.findOne({ bookingId });
    if (!booking) {
      return res.status(404).json({ msg: 'Booking not found' });
    }

    // Mark all assigned drivers as unavailable
    await Driver.updateMany(
      { phoneNumber: { $in: updatedData.acceptedDriver2 } },
      { isAvailable: false }
    );

    // Update booking fields including acceptedDriver2 array
    Object.assign(booking, updatedData);

    // Change status to ASSIGNED before saving
    booking.status = 'ASSIGNED';

    const savedBooking = await booking.save();

    // Send update to bot or other services
    await sendUpdateToDriver33({
      bookingId: savedBooking.bookingId,
      bookingCode: savedBooking.bookingCode,
      userPhone: savedBooking.userPhone,
      pickupLocation: savedBooking.pickupLocation,
      destinationLocation: savedBooking.destinationLocation,
      pickupLocation2: savedBooking.pickupLocation2,
      vehicleType: savedBooking.vehicleType,
      taxitype: savedBooking.taxitype,
      scheduledDate: savedBooking.scheduledDate,
      fare: savedBooking.fare,
      acceptedDriver2: savedBooking.acceptedDriver2,
      noofvehicles:savedBooking.noofvehicles,  // send the array of drivers
    });

    res.json(savedBooking);
  } catch (err) {
    console.error('Assign driver error:', err.message);
    res.status(500).json({ msg: 'Server Error', error: err.message });
  }
});



module.exports = router;
