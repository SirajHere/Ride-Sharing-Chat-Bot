const mongoose = require('mongoose');

const bookingRequestSchema = new mongoose.Schema({
    bookingId: {
        type: String,
        required: true,
        unique: true
    },bookingCode: { type: Number, required: true, unique: true },

    userPhone: {
        type: String,
        required: true
    },
    pickupLocation: String,
    destinationLocation: String,
    pickupLocation2: String,
    vehicleType: String,
    taxitype: String,
    fare: Number,
    hrs : Number,
    noofvehicles: Number,
    scheduledDate: {
        type: Date,
        default: null
    },
    notifiedDrivers: [String], // phone numbers
    acceptedDriver: {
        type: String,
        default: null
    },
    acceptedDriver2: {
        type: [String],  // <-- This means an array of strings
        default: []
      },
      
    status: {
        type: String,
        enum: ['PENDING', 'ASSIGNED', 'CANCELLED','COMPLETED', 'COMPLETION_PENDING','ADMINHANDLED'],
        default: 'PENDING'
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    rating: {
        type: String,
        enum: ['GOOD', 'VERY GOOD', 'EXCELLENT',null],
        default: null}
});

module.exports = mongoose.model('BookingRequest', bookingRequestSchema); 