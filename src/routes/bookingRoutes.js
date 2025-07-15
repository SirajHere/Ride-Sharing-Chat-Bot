const express = require('express');
const router = express.Router();
const BookingRequest = require('../models/BookingRequest');
const Driver = require('../models/Driver');
const {sendBookingToDriver } = require('../bot.js'); // update path correctly
const { sendDeletingToDriver } = require('../bot.js');
const { sendBookingUpdateToBot } = require('../bot.js'); // adjust path as needed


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
    pickupLocation2,
    vehicleType,
    taxitype,
    fare,
    notifiedDrivers,
    acceptedDriver,  // driver phoneNumber or _id
    status,
    rating
  } = req.body;

  try {
    // Step 1: Mark the driver as unavailable before booking is saved
    console.log('Accepted Driver value:', acceptedDriver);

    const driver = await Driver.findOne({phoneNumber:acceptedDriver});
    console.log('Driver found:', driver); // <-- Add this line

    if (driver) {
      driver.isAvailable = false;
      await driver.save();
    }

    // Step 2: Save the booking
    const newBooking = new BookingRequest({
      bookingId,
      bookingCode,
      userPhone,
      pickupLocation,
      destinationLocation,
      pickupLocation2,
      vehicleType,
      taxitype,
      fare,
      notifiedDrivers,
      acceptedDriver,
      status,
      rating
    });

    const savedBooking = await newBooking.save();

   
    await sendBookingToDriver({
      bookingId,
      bookingCode,
      userPhone,
      pickupLocation,
      destinationLocation,
      pickupLocation2,
      vehicleType,
      taxitype,
      fare,
      notifiedDrivers,
      acceptedDriver: driver, // pass the full driver object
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

    const oldDriverPhone = existingBooking.acceptedDriver;
    const newDriverPhone = updatedFields.acceptedDriver;

    // Step 2: Update booking first
    const updatedBooking = await BookingRequest.findByIdAndUpdate(
      req.params.id,
      { $set: updatedFields },
      { new: true }
    );

    // Step 3: If driver changed, update driver availability
    if (newDriverPhone && newDriverPhone !== oldDriverPhone) {
      // Mark old driver as available
      if (oldDriverPhone) {
        const oldDriver = await Driver.findOne({ phoneNumber: oldDriverPhone });
        if (oldDriver) {
          oldDriver.isAvailable = true;
          await oldDriver.save();
        }
      }

      // Mark new driver as unavailable
      const newDriver = await Driver.findOne({ phoneNumber: newDriverPhone });
      if (newDriver) {
        newDriver.isAvailable = false;
        await newDriver.save();
      }

      // Step 4: Send data to bot.js with old driver phone
      await sendBookingUpdateToBot({
        updatedBooking,
        oldDriverPhone
      });
    } else {
      // Step 4 (if driver didn't change): send update without old driver info
      await sendBookingUpdateToBot({
        updatedBooking
      });
    }

    // Step 5: Respond to frontend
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
    if (booking.acceptedDriver) {
      const driver = await Driver.findOne({ phoneNumber: booking.acceptedDriver });
      if (driver) {
        driver.isAvailable = true;
        await driver.save();
      }
    }
    await sendDeletingToDriver({
      bookingCode:booking.bookingCode,
      acceptedDriver: booking.acceptedDriver,
      userPhone: booking.userPhone // make sure this field exists in booking schema
    });
    // Step 2: Delete the booking
    await BookingRequest.findByIdAndDelete(req.params.id);

    res.json({ msg: 'Booking removed and driver marked as available' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});


module.exports = router;
