const mongoose = require('mongoose');
const connectDB = require('./db');
const Route = require('./models/Route');
const Driver = require('./models/Driver');

const routes = [
    {
        source: 'Butwal',
        destination: 'Bhairahawa',
        fares: {
            car: 500,
            bike: 300,
            suv: 800
        }
    },
    {
        source: 'Bhairahawa',
        destination: 'Butwal',
        fares: {
            car: 500,
            bike: 300,
            suv: 800
        }
    },
    {
        source: 'Kathmandu',
        destination: 'Bhaktapur',
        fares: {
            car: 500,
            bike: 300,
            suv: 800
        }
    },
    {
        source: 'Lalitpur',
        destination: 'Kathmandu',
        fares: {
            car: 300,
            bike: 200,
            suv: 500
        }
    },
    {
        source: 'Pokhara',
        destination: 'Lekhnath',
        fares: {
            car: 400,
            bike: 250,
            suv: 600
        }
    },
    {
        source: 'Butwal',
        destination: 'Pokhara',
        fares: {
            car: 15000,
            bike: 7000,
            suv: 10000
        }
    }
];

const drivers = [
    {
        name: 'Ram Sharma',
        phoneNumber: '+9779857020252',
        vehicleType: 'car',
        vehicleNumber: 'Ba 1 Ja 1234',
        assignedLocations: ['Butwal', 'Bhairahawa']
    },
    {
        name: 'Sita Thapa',
        phoneNumber: '+9779857020252',
        vehicleType: 'bike',
        vehicleNumber: 'Ba 2 Ja 5678',
        assignedLocations: ['Butwal', 'Bhairahawa']
    },
    {
        name: 'Hari Karki',
        phoneNumber: '+9779857020252',
        vehicleType: 'suv',
        vehicleNumber: 'Ba 3 Ja 9012',
        assignedLocations: ['Butwal', 'Bhairahawa']
    },
    {
        name: 'Mukesh Pandey',
        phoneNumber: '+9779867418195',
        vehicleType: 'bike',
        vehicleNumber: 'Ba 4 Ja 3456'   ,
        assignedLocations: ['Butwal','Bhairahawa']
    },
    {
        name: 'Bishal Rai',
        phoneNumber: '+9779867418195',
        vehicleType: 'suv',
        vehicleNumber: 'Ba 5 Ja 7890',
        assignedLocations: ['Butwal','Bhairahawa']
    },
    {
        name: 'Mukesh Pandeyagaiin',
        phoneNumber: '+9779867418195',
        vehicleType: 'car',
        vehicleNumber: 'Ba 4 Ja 3489'   ,
        assignedLocations: ['Butwal','Bhairahawa']
    }
];

async function seedData() {
    try {
        await connectDB();
        
        // Clear existing data
        await Route.deleteMany({});
        await Driver.deleteMany({});
        
        // Insert new data
        await Route.insertMany(routes);
        await Driver.insertMany(drivers);
        
        console.log('Data seeded successfully!');
        process.exit(0);
    } catch (error) {
        console.error('Error seeding data:', error);
        process.exit(1);
    }
}

seedData(); 