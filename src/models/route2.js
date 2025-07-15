const mongoose = require('mongoose');

const bookDaySchema = new mongoose.Schema({
    fares: {
        fullDay: {
            car: {
                type: Number,
                required: true
            },
            suv: {
                type: Number,
                required: true
            }
        },
        halfDay: {
            car: {
                type: Number,
                required: true
            },
            suv: {
                type: Number,
                required: true
            }
        },
        hourly: {
            car: {
                type: Number,
                required: true
            },
            suv: {
                type: Number,
                required: true
            }
        }
    },
    active: {
        type: Boolean,
        default: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
});

// Auto-update updatedAt
bookDaySchema.pre('save', function (next) {
    this.updatedAt = Date.now();
    next();
});

module.exports = mongoose.model('BookDay', bookDaySchema);
