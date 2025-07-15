const mongoose = require('mongoose');

const routeSchema = new mongoose.Schema({
    source: {
        type: String,
        required: true,
        trim: true
    },
    destination: {
        type: String,
        required: true,
        trim: true
    },
    fares: {
        car: {
            type: Number,
            required: true
        },
        bike: {
            type: Number,
            required: true
        },
        suv: {
            type: Number,
            required: true
        }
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

// Create a compound index for source and destination
routeSchema.index({ source: 1, destination: 1 }, { unique: true });

module.exports = mongoose.model('Route', routeSchema); 