const express = require('express');
const router = express.Router();
const BookingRequest = require('../models/BookingRequest');
const Driver = require('../models/Driver');
const { sendBookingToDriver5 } = require('../bot.js'); // update path correctly
const { sendDeletingToDriver5 } = require('../bot.js');
const { sendBookingUpdateToBot5 } = require('../bot.js'); 
const { sendUpdateToDriver55 } = require('../bot.js');// adjust path as needed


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
    vehicleType,
    taxitype,
    hrs,
    fare,
    scheduledDate,
    notifiedDrivers,
    acceptedDriver,  // driver phoneNumber or _id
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
      vehicleType,
      taxitype,
      hrs,
      fare,
      scheduledDate,
      notifiedDrivers,
      acceptedDriver,
      status,
      rating
    });

    const savedBooking = await newBooking.save();
    await sendBookingToDriver5({
      bookingId,
      bookingCode,
      userPhone,
      pickupLocation,
      vehicleType,
      taxitype,
      hrs,
      fare,
      scheduledDate,
      notifiedDrivers,
      acceptedDriver,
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
    await sendBookingUpdateToBot5({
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

    // Step 1: Find and update the driver
    try {
      await sendDeletingToDriver5({
        bookingCode: booking.bookingCode,
        userPhone: booking.userPhone,
      });
    } catch (err) {
      console.error('Error in sendDeletingToDriver5:', err);
      // Decide if you want to block deletion or ignore driver update failure:
      // return res.status(500).json({ msg: 'Failed to update driver' });
    }

    // Step 2: Delete the booking
    await BookingRequest.findByIdAndDelete(req.params.id);

    res.json({ msg: 'Booking removed and driver marked as available' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// Assign or change driver for a booking
router.put('/assign-driver/:id', async (req, res) => {
  const bookingId = req.params.id;
  const updatedData = req.body;

  if (!updatedData.acceptedDriver) {
    return res.status(400).json({ msg: 'Driver is required for assignment' });
  }

  try {
    const booking = await BookingRequest.findOne({ bookingId: bookingId });
    if (!booking) {
      return res.status(404).json({ msg: 'Booking not found' });
    }

    // Mark the new driver as unavailable by phone number
    await Driver.findOneAndUpdate(
      { phoneNumber: updatedData.acceptedDriver },
      { isAvailable: false }
    );

    // Update booking with all fields from updatedData
    Object.assign(booking, updatedData);

    // Change status to ASSIGNED before saving
    booking.status = 'ASSIGNED';

    const savedBooking = await booking.save();
    console.log('sending to the bot.js')
    await sendUpdateToDriver55({
      bookingId: savedBooking.bookingId,
      bookingCode: savedBooking.bookingCode,
      userPhone: savedBooking.userPhone,
      pickupLocation: savedBooking.pickupLocation,
      vehicleType: savedBooking.vehicleType,
      taxitype: savedBooking.taxitype,
      hrs: savedBooking.hrs,
      fare: savedBooking.fare, // If this exists
      scheduledDate: savedBooking.scheduledDate,
      acceptedDriver: savedBooking.acceptedDriver,
      noofvehicles:savedBooking.noofvehicles,
    });
    res.json(savedBooking);
  } catch (err) {
    console.error('Assign driver error:', err.message);
    res.status(500).json({ msg: 'Server Error', error: err.message });
  }
});



module.exports = router;
