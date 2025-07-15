const mongoose = require('mongoose');
const BookDay = require('./models/route2'); // adjust if your model file has a different name/path

// MongoDB connection URI
const mongoURI = 'mongodb+srv://subham:subham@cluster0.auz8t3d.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0';

async function seedBookDay() {
    try {
        await mongoose.connect(mongoURI, {
            useNewUrlParser: true,
            useUnifiedTopology: true
        });

        console.log('MongoDB connected.');

        // Remove existing documents (optional)
        await BookDay.deleteMany({});

        // Insert demo data
        const demoData = new BookDay({
            fares: {
                fullDay: {
                    car: 2000,
                    suv: 3000
                },
                halfDay: {
                    car: 1200,
                    suv: 1800
                },
                hourly: {
                    car: 300,
                    suv: 450
                }
            },
            active: true
        });

        await demoData.save();
        console.log('Demo BookDay data inserted successfully.');

    } catch (error) {
        console.error('Error inserting BookDay data:', error);
    } finally {
        await mongoose.disconnect();
        console.log('MongoDB disconnected.');
    }
}

seedBookDay();
