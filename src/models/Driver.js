const mongoose = require('mongoose');

const driverSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    phoneNumber: {
        type: String,
        required: true,
        trim: true
    },
    vehicleType: {
        type: String,
        enum: ['car', 'bike', 'suv'],
        required: true
    },
    vehicleNumber: {
        type: String,
        required: true,
        trim: true
    },
    assignedLocations: [{
        type: String,
        trim: true
    }],
    isAvailable: {
        type: Boolean,
        default: true
    },
    active: {
        type: Boolean,
        default: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
    
});

module.exports = mongoose.model('Driver', driverSchema); 