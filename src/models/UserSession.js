const mongoose = require('mongoose');

const userSessionSchema = new mongoose.Schema({
    phoneNumber: {
        type: String,
        required: true,
        
    },
    currentState: {
        type: String,
        enum: [
            'INITIAL',
            'WAITING_FOR_OPTION',
            'WAITING_FOR_VEHICLE_TYPE',
            'WAITING_FOR_RIDE_TIME',
            'WAITING_FOR_DATE',
            'WAITING_FOR_SOURCE',
            'WAITING_FOR_DESTINATION',
            'WAITING_FOR_PICKUP',
            'WAITING_FOR_SOURCEDATE',
            'WAITING_FOR_DESTINATIONDATE',
            'WAITING_FOR_PICKUPDATE',
            'WAITING_FOR_CONFIRMATION',
            'COMPLETED',
            'WAITING_FOR_SOURCE33',
            'WAITING_FOR_FEATURES222',
            'WAITING_FOR_TTLNUMBER2',
           'WAITING_FOR_CONFIRMATION33',
            'WAITING_FOR_DESTINATION222',
            'AWAITING_COMPLETION_CONFIRMATION',
            'WAITING_FOR_VEHICLE_TYPE2',
            'WAITING_FOR_RIDE_TIME2',
            'WAITING_FOR_DATE2',
            'WAITING_FOR_SOURCE2',
            'WAITING_FOR_SOURCE22',
            'WAITING_FOR_DESTINATION2',
            'WAITING_FOR_PICKUP2',
            'WAITING_FOR_CONFIRMATION2',
            'COMPLETED2',
            'WAITING_FOR_FEATURES222',
            'AWAITING_COMPLETION_CONFIRMATION2',
            'WAITING_FOR_FEATURES',
            'WAITING_FOR_TTLHOUR',
            'WAITING_FOR_FEATURES22',
            'WAITING_FOR_TTLHOUR22',
            'WAITING_FOR_ADMIN',
            'WAITING_FOR_DESTINATION2',
            'WAITING_FOR_TTLNUMBER',
            'WAITING_FOR_SOURCE3',
            'WAITING_FOR_FEATURES2',
            'WAITING_FOR_DATE3',
            'WAITING_FOR_RIDE_TIME3',
            'WAITING_FOR_VEHICLE_TYPE3',
            'WAITING_FOR_CONFIRMATION3',
            'WAITING_FOR_ADMIN'

            
        ],
        default: 'INITIAL'
    },
    selectedOption: {
        type: String,
        enum: ['BOOK_RIDE', 'PRICING', 'SUPPORT'],
        default: null
    },
    vehicleType: {
        type: String,
        enum: ['car', 'bike', 'suv'],
        default: null
    },
    rideTime: {
        type: String,
        enum: ['NOW', 'SCHEDULED'],
        default: null
    },
    scheduledDate: {
        type: Date,
        default: null
    },
    pickupLocation: String,
    destinationLocation: String,
    pickupLocation2: String,
    fare: Number,
    taxitype: String,
    hrs: Number,
    noofvehicles: Number,
    bookingConfirmed: {
        type: Boolean,
        default: false
    },
    driverDetails: {
        name: String,
        phoneNumber: String,
        vehicleType: String,
        vehicleNumber: String
    },
    createdAt: {
        type: Date,
        default: Date.now,
        expires: 3600 // Session expires after 1 hour
    }
}, { timestamps: true });

module.exports = mongoose.model('UserSession', userSessionSchema); 