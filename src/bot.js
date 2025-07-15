const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const connectDB = require('./db');
const UserSession = require('./models/UserSession');
const Route = require('./models/Route');
const Driver = require('./models/Driver');
const BookingRequest = require('./models/BookingRequest');
const BookDay=require('./models/route2');
const { v4: uuidv4 } = require('uuid');
const puppeteer = require('puppeteer');
const axios = require('axios');

// update path correctly


// Utility function to format phone numbers for WhatsApp
function formatPhoneNumber(phoneNumber) {
    // Remove any non-digit characters
    let cleaned = phoneNumber.replace(/\D/g, '');
    
    // If it starts with 0, replace with country code (assuming Nepal +977)
    if (cleaned.startsWith('0')) {
        cleaned = '977' + cleaned.substring(1);
    }
    
    // If it doesn't start with country code, add it (assuming Nepal +977)
    if (!cleaned.startsWith('977')) {
        cleaned = '977' + cleaned;
    }
    
    // Return in WhatsApp format
    return cleaned + '@c.us';
}

// Utility function to safely send messages with error handling
async function safeSendMessage(client, phoneNumber, message) {
    try {
        const formattedNumber = formatPhoneNumber(phoneNumber);
        await client.sendMessage(formattedNumber, message);
        return true;
    } catch (error) {
        console.error(`Error sending message to ${phoneNumber}:`, error);
        return false;
    }
}

// Utility function to safely reset user session
async function safeResetSession(userSession) {
    try {
        userSession.currentState = 'INITIAL';
        userSession.selectedOption = null;
        userSession.vehicleType = null;
        userSession.rideTime = null;
        userSession.scheduledDate = null;
        userSession.pickupLocation = null;
        userSession.destinationLocation = null;
        userSession.fare = null;
        await userSession.save();
        return true;
    } catch (error) {
        console.error('Error resetting session:', error);
        return false;
    }
}

// Initialize WhatsApp client with proper Puppeteer configuration
const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: {
        headless: true,
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-accelerated-2d-canvas',
            '--no-first-run',
            '--no-zygote',
            '--disable-gpu',
            '--disable-extensions'
        ],
        executablePath: puppeteer.executablePath(),
        timeout: 60000
    }
});

// Connect to MongoDB
connectDB();

// Generate QR Code
client.on('qr', (qr) => {
    qrcode.generate(qr, { small: true });
    console.log('QR Code generated. Please scan with WhatsApp.');
});

client.on('ready', () => {
    
    console.log('Phone number:', client.info.me.user);
    console.log('WhatsApp bot is ready!');
    client.ready = true; 
    module.exports.client = client;

});

client.on('disconnected', (reason) => {
    console.log('WhatsApp client was disconnected:', reason);
});

client.on('auth_failure', (message) => {
    console.error('WhatsApp authentication failed:', message);
});

// Add periodic health check
setInterval(async () => {
    try {
        if (client.pupPage && !client.pupPage.isClosed()) {
            // Client is healthy
            console.log('WhatsApp client health check: OK');
        } else {
            console.log('WhatsApp client health check: FAILED - attempting reconnection');
            await client.initialize();
        }
    } catch (error) {
        console.error('Health check error:', error);
    }
}, 5 * 60 * 1000); // Check every 5 minutes

  
// Handle incoming messages
client.on('message', async (message) => {
    if (message.from === 'status@broadcast') return;

    try {
        const phoneNumber = message.from;
        
        // Check if this is a driver response
        if (message.body.toUpperCase().startsWith('A')) {

            await handleDriverResponse(message);
            return;
        }
       
        if (message.body.toUpperCase().startsWith('C')) {
            await handleCancelResponse(message);
            return;
        }
        const userText = message.body.trim().toUpperCase();

        // List of keywords that indicate user confirmation or rating reply
        const confirmKeywords = [ 'YES', 'REACHED','Yes','yes','1'];
        const ratingKeywords = ['GOOD', 'VERY GOOD', 'EXCELLENT','Good', 'Very Good', 'Excellent'];
        const negativeKeywords = ['NO', 'NOT','No','no','2'];
    
        // Check if the message is likely a completion confirmation or rating
        const isCompletionReply =
            confirmKeywords.some(k => userText.includes(k)) ||
            ratingKeywords.some(k => userText.includes(k)) ||
            negativeKeywords.some(k => userText.includes(k));
    
        if (isCompletionReply) {
            const handled = await handleUserCompletionConfirmation(message);
            if (handled) {
                // Stop processing if handled by confirmation handler
                return;
            }
        }
    
        if (message.body.toUpperCase().startsWith('T')) {
            await handleDriverCompletedResponse(message);
            return;
        }
        // Check if user wants to reset their session
        if (message.body.toUpperCase() === 'RESET' || message.body.toUpperCase() === 'START OVER'||message.body.toUpperCase() === 'S'||message.body.toUpperCase() === 'R'||message.body.toUpperCase() === 's'||message.body.toUpperCase() === 'r') {
            await resetUserSession(message);
            return;
        }

        let userSession = await UserSession.findOne({ phoneNumber });

        if (!userSession) {
            userSession = new UserSession({ phoneNumber });
            await userSession.save();
            await sendInitialMessage(message);
            return;
        }

        // Check if session is too old (more than 30 minutes) and reset it
        const lastUpdateTime = userSession.updatedAt || userSession.createdAt;
        if (lastUpdateTime) {
            const sessionAge = Date.now() - lastUpdateTime.getTime();
            if (sessionAge > 5 * 60 * 1000) { // 30 minutes
                await safeResetSession(userSession);
                await sendInitialMessage(message);
                return;
            }
        } else {
            // If no timestamp is available, reset the session
            await safeResetSession(userSession);
            await sendInitialMessage(message);
            return;
        }

        switch (userSession.currentState) {
            case 'INITIAL':
                await handleInitialState(message, userSession);
                break;
            case 'WAITING_FOR_OPTION':
                await handleOptionSelection(message, userSession);
                break;
            case 'WAITING_FOR_VEHICLE_TYPE':
                await handleVehicleTypeSelection(message, userSession);
                break;
            case 'WAITING_FOR_RIDE_TIME':
                await handleRideTimeSelection(message, userSession);
                break;
            case 'WAITING_FOR_DATE':
                await handleDateSelection(message, userSession);
                break;
            case 'WAITING_FOR_SOURCE':
                await handlePickupLocation(message, userSession);
                break;
            case 'WAITING_FOR_DESTINATION':
                await handleDestinationLocation(message, userSession);
                break;
            case 'WAITING_FOR_PICKUP':
                await handlePicks(message, userSession);
                break;
            case 'WAITING_FOR_SOURCEDATE':
                await handlePickupLocationdate(message, userSession);
                break;
            case 'WAITING_FOR_DESTINATIONDATE':
                await handleDestinationLocationdate(message, userSession);
                break;
            case 'WAITING_FOR_PICKUPDATE':
                await handlePicksdate(message, userSession);
                break;    
            case 'WAITING_FOR_CONFIRMATION':
                await handleBookingConfirmation(message, userSession);
                break;
            case 'WAITING_FOR_VEHICLE_TYPE2':
                await handleVehicleTypeSelection2(message, userSession);
                break;
                
            case 'WAITING_FOR_RIDE_TIME2':
                await handleRideTimeSelection2(message, userSession);
                break;
            case 'WAITING_FOR_DATE2':
                await handleDateSelection2(message, userSession);
                break;
            case 'WAITING_FOR_FEATURES':
                await handlefeatures(message, userSession);
                break;
            case 'WAITING_FOR_FEATURES22':
                await handlefeatures22(message, userSession);
                break;    
            case 'WAITING_FOR_SOURCE2':
                await handlePickupLocation2(message, userSession);
                break;
            case 'WAITING_FOR_SOURCE22':
                await handlePickupLocation22(message, userSession);
                break;    
            case 'WAITING_FOR_CONFIRMATION2':
                await handleBookingConfirmation2(message, userSession);
                break;  
            case 'WAITING_FOR_TTLHOUR':
                await handlehourselection(message, userSession);
                break;
            case 'WAITING_FOR_TTLHOUR22':
                await handlehourselection22(message, userSession);
                break;                
            case 'WAITING_FOR_VEHICLE_TYPE3':
                await handleVehicleTypeSelection3(message, userSession);
                break;        
            case 'WAITING_FOR_RIDE_TIME3':
                await handleRideTimeSelection3(message, userSession);
                break;
            case 'WAITING_FOR_DATE3':
                await handleDateSelection3(message, userSession);
                break;
            case 'WAITING_FOR_FEATURES2':
                await handlefeatures2(message, userSession);
                break;
            case 'WAITING_FOR_FEATURES222':
                await handlefeatures222(message, userSession);
                break;    
            case 'WAITING_FOR_SOURCE3':
                await handlePickupLocation3(message, userSession);
                break;
            case 'WAITING_FOR_SOURCE33':
                await handlePickupLocation33(message, userSession);
                break;    
            case 'WAITING_FOR_DESTINATION2':
                await handleDestinationLocation2(message, userSession);
                break;    
            case 'WAITING_FOR_DESTINATION222':
                await handleDestinationLocation222(message, userSession);
                break;       
            case 'WAITING_FOR_CONFIRMATION3':
                await adminhandling(message,userSession)
                break;
            case 'WAITING_FOR_CONFIRMATION33':
                await adminhandling2(message,userSession)
                break;    
            case 'WAITING_FOR_TTLNUMBER':
                await handlenumberselection(message, userSession);
                break; 
            case 'WAITING_FOR_TTLNUMBER2':
                await handlenumberselection2(message, userSession);
                break;              
            default:
                // Reset to initial state if unknown state
                await safeResetSession(userSession);
                await sendInitialMessage(message);
        }
    } catch (error) {
        console.error('Error handling message:', error);
        try {
            await message.reply('Sorry, there was an error processing your request. Please try again.');
        } catch (replyError) {
            console.error('Error sending error message:', replyError);
        }
    }
});

async function sendInitialMessage(message) {
    const welcomeMessage = `Hello! Welcome to EDRIVE Lumbini.

Book Your Ride:
1 - Intercity Ride
2 - Book For A Day
3 - Festive Booking
4 - Support
Reply with 1, 2, 3, or 4`;
    await message.reply(welcomeMessage);
}

async function resetUserSession(message) {
    try {
        const phoneNumber = message.from;
        let userSession = await UserSession.findOne({ phoneNumber });
        
        if (userSession) {
            await safeResetSession(userSession);
        }
        
        await message.reply('Session reset successfully! You can now start a new booking.');
        await sendInitialMessage(message);
    } catch (error) {
        console.error('Error resetting user session:', error);
        await message.reply('Sorry, there was an error resetting your session. Please try again.');
    }
}

async function handleInitialState(message, userSession) {
    userSession.currentState = 'WAITING_FOR_OPTION';
    await userSession.save();
    await handleOptionSelection(message, userSession);
}

async function handleOptionSelection(message, userSession) {
    try {
        const option = message.body.trim();
        
        switch (option) {
            case '1':
                userSession.selectedOption = 'BOOK_RIDE';
                userSession.taxitype="intercity"
                userSession.currentState = 'WAITING_FOR_VEHICLE_TYPE';
                await userSession.save();
                
                const vehicleMessage = `Please enter your preferred vehicle type:
1 - Car
2 - Bike
3 - Scorpio
(Reply with a number)`;
                await message.reply(vehicleMessage);
                break;
                
            case '2':
                userSession.selectedOption = 'BOOK_RIDE';
                userSession.currentState = 'WAITING_FOR_VEHICLE_TYPE2';
                await userSession.save();
                
                const vehicleMessage2 = `Please enter your preferred vehicle type:
1 - Car
2 - Scorpio
(Reply with a number)`;
                await message.reply(vehicleMessage2);
                break;

                case '3':
                    userSession.selectedOption = 'BOOK_RIDE';
                    userSession.currentState = 'WAITING_FOR_VEHICLE_TYPE3';
                    await userSession.save();
                    
                    const vehicleMessage3 = `Please enter your preferred vehicle type:
1 - Car
2 - Scorpio
(Reply with a number)`;
                    await message.reply(vehicleMessage3);
                    break;
            case '4':
                // Handle support request
                const supportMessage = `For support, please contact:
Phone Number: +9779821066724,+9779857020373
Landline Number:+071-570252
Email:edrivelumbini@gmail.com`;
                userSession.currentState = 'COMPLETED';
                await userSession.save();
                await message.reply(supportMessage);
                break;
                
            default:
                await message.reply('Please reply with 1, 2, or 3.');
        }
    } catch (error) {
        console.error('Error in handleOptionSelection:', error);
        await message.reply('Sorry, there was an error processing your selection. Please try again.');
    }
}

async function handleVehicleTypeSelection(message, userSession) {
    const vehicleType = message.body.trim();
    let selectedType;
    
    switch (vehicleType) {
        case '1':
            selectedType = 'car';
            break;
        case '2':
            selectedType = 'bike';
            break;
        case '3':
            selectedType = 'suv';
            break;
        default:
            await message.reply('Please reply with 1, 2, or 3.');
            return;
    }
    
    userSession.vehicleType = selectedType;
    userSession.currentState = 'WAITING_FOR_RIDE_TIME';
    await userSession.save();
    
    const timeMessage = `When do you want the ride?
1 - Right now
2 - Choose a specific date
(Reply with 1 or 2)`;
    await message.reply(timeMessage);
}
async function handleVehicleTypeSelection2(message, userSession) {
    const vehicleType = message.body.trim();
    let selectedType;
    
    switch (vehicleType) {
        case '1':
            selectedType = 'car';
            break;
        case '2':
            selectedType = 'suv';
            break;
        default:
            await message.reply('Please reply with 1, 2, or 3.');
            return;
    }
    
    userSession.vehicleType = selectedType;
    userSession.currentState = 'WAITING_FOR_RIDE_TIME2';
    await userSession.save();
    
    const timeMessage = `When do you want the ride?
1 - Today
2 - Choose a specific date
(Reply with 1 or 2)`;
    await message.reply(timeMessage);
}
async function handleVehicleTypeSelection3(message, userSession) {
    const vehicleType = message.body.trim();
    let selectedType;
    
    switch (vehicleType) {
        case '1':
            selectedType = 'car';
            break;
        case '2':
            selectedType = 'suv';
            break;
        default:
            await message.reply('Please reply with 1, 2, or 3.');
            return;
    }
    
    userSession.vehicleType = selectedType;
    userSession.currentState = 'WAITING_FOR_RIDE_TIME3';
    await userSession.save();
    
    const timeMessage = `When do you want the ride?
1 - Today
2 - Choose a specific date
(Reply with 1 or 2)`;
    await message.reply(timeMessage);
}
async function handleRideTimeSelection3(message, userSession) {
    const timeOption = message.body.trim();
    
    if (timeOption === '1') {
        userSession.rideTime = 'NOW';
        const today = new Date().toISOString().split('T')[0]; // '2025-07-13' (for example) 
        userSession.scheduledDate = today;
        userSession.currentState = 'WAITING_FOR_FEATURES2';
        await userSession.save();
        const timeMessage2 = `Please Select Your Preference
1 - Wedding
2 - Seminar
(Reply with 1 or 2)`;
        await message.reply(timeMessage2)
        } else if (timeOption === '2') {
        userSession.rideTime = 'SCHEDULED';
        userSession.currentState = 'WAITING_FOR_DATE3';
        await userSession.save();
        await message.reply('Please enter the date of your ride (e.g., 2024-03-20):');
    } else {
        await message.reply('Please reply with 1 or 2.');
    }
}

async function handleDateSelection3(message, userSession) {
    const dateStr = message.body.trim();
    const date = new Date(dateStr);
    
    if (isNaN(date.getTime())) {
        await message.reply('Please enter a valid date in the format YYYY-MM-DD.');
        return;
    }
    
    userSession.scheduledDate = date;
    userSession.currentState = 'WAITING_FOR_FEATURES222';
    await userSession.save();
    const timeMessage2 = `Please Select Your Preference
1 - Wedding
2 - Seminar
(Reply with 1 or 2)`;
    await message.reply(timeMessage2)

}
async function handleRideTimeSelection(message, userSession) {
    const timeOption = message.body.trim();
    
    if (timeOption === '1') {
        userSession.rideTime = 'NOW';
        userSession.currentState = 'WAITING_FOR_SOURCE';
        await userSession.save();
        await message.reply('Enter your pickup location:'
        );
    } else if (timeOption === '2') {
        userSession.rideTime = 'SCHEDULED';
        userSession.currentState = 'WAITING_FOR_DATE';
        await userSession.save();
        await message.reply('Please enter the date of your ride (e.g., 2024-03-20):');
    } else {
        await message.reply('Please reply with 1 or 2.');
    }
}

async function handleDateSelection(message, userSession) {
    const dateStr = message.body.trim();
    const date = new Date(dateStr);
    
    if (isNaN(date.getTime())) {
        await message.reply('Please enter a valid date in the format YYYY-MM-DD.');
        return;
    }
    
    userSession.scheduledDate = date;
    userSession.currentState = 'WAITING_FOR_SOURCEDATE';
    await userSession.save();
    await message.reply('Now, enter your pickup location:');
}
async function handleRideTimeSelection2(message, userSession) {
    const timeOption = message.body.trim();
    
    if (timeOption === '1') {
        userSession.rideTime = 'NOW';
        userSession.currentState = 'WAITING_FOR_FEATURES';
        await userSession.save();
        const timeMessage2 = `Please Select Your Preference
1 - Whole Day(9 Hours)
2 - Half Day(4 Hours)
3 - Hourly
(Reply with 1 , 2 or 3)`;
        await message.reply(timeMessage2)
        } else if (timeOption === '2') {
        userSession.rideTime = 'SCHEDULED';
        userSession.currentState = 'WAITING_FOR_DATE2';
        await userSession.save();
        await message.reply('Please enter the date of your ride (e.g., 2024-03-20):');
    } else {
        await message.reply('Please reply with 1 or 2.');
    }
}

async function handleDateSelection2(message, userSession) {
    const dateStr = message.body.trim();
    const date = new Date(dateStr);
    
    if (isNaN(date.getTime())) {
        await message.reply('Please enter a valid date in the format YYYY-MM-DD.');
        return;
    }
    
    userSession.scheduledDate = date;
    userSession.currentState = 'WAITING_FOR_FEATURES22';
    await userSession.save();
    const timeMessage2 = `Please Select Your Preference.Book For
1 - Whole Day(9 Hours)
2 - Half Day(4 Hours)
3 - Hourly
(Reply with 1 , 2 or 3)`;
    await message.reply(timeMessage2);

}
async function handlefeatures(message, userSession) {
    try {
        const option2= message.body.trim();
        
        switch (option2) {
            case '1':
                const a ="fullDay";
                userSession.taxitype = a;
                userSession.hrs=9;
                userSession.currentState = 'WAITING_FOR_SOURCE2';
                await userSession.save();
                await message.reply('Enter your pickup location:');
                break;

            case '2': 
                const b="halfDay"
                userSession.hrs=4;
                userSession.taxitype=b;
                userSession.currentState = 'WAITING_FOR_SOURCE2';
                await userSession.save();
                await message.reply('Enter your pickup location:');
                break;

            case '3':
                const c="hourly"
                userSession.taxitype=c;
                userSession.currentState = 'WAITING_FOR_TTLHOUR';
                await userSession.save();
                await message.reply(`Enter The Required Hour:
(Eg:For 3hrs type 3)`);
                break;
                                 // Handle support reques
            default:
                await message.reply('Please reply with 1, 2, or 3.');
        }
    } catch (error) {
        console.error('Error in handlefeatrues', error);
        await message.reply('Sorry, there was an error processing your selection. Please try again.');
    }
}
async function handlefeatures22(message, userSession) {
    try {
        const option2= message.body.trim();
        
        switch (option2) {
            case '1':
                const a ="fullDay";
                userSession.taxitype = a;
                userSession.hrs=9;
                userSession.currentState = 'WAITING_FOR_SOURCE22';
                await userSession.save();
                await message.reply('Enter your pickup location:');
                break;

            case '2': 
                const b="halfDay"
                userSession.hrs=4;
                userSession.taxitype=b;
                userSession.currentState = 'WAITING_FOR_SOURCE22';
                await userSession.save();
                await message.reply('Enter your pickup location:');
                break;

            case '3':
                const c="hourly"
                userSession.taxitype=c;
                userSession.currentState = 'WAITING_FOR_TTLHOUR22';
                await userSession.save();
                await message.reply(`Enter The Required Hour:
(Eg:For 3hrs type 3)`);
                break;
                                 // Handle support reques
            default:
                await message.reply('Please reply with 1, 2, or 3.');
        }
    } catch (error) {
        console.error('Error in handlefeatrues', error);
        await message.reply('Sorry, there was an error processing your selection. Please try again.');
    }
}
async function handlefeatures2(message, userSession) {
    try {
        const option2= message.body.trim();
        
        switch (option2) {
            case '1':
                const a ="Wedding";
                userSession.taxitype = a;
                userSession.currentState = 'WAITING_FOR_TTLNUMBER';
                await userSession.save();
                await message.reply(`Enter the Number Of Vehicles:
(Eg:3 for 3vehicles)     `);
                break;

            case '2': 
                const b="Seminar"
                userSession.taxitype=b;
                userSession.currentState = 'WAITING_FOR_TTLNUMBER';
                await userSession.save();
                await message.reply(`Enter the Number Of Vehicles:
(Eg:3 for 3vehicles)     `);
                break;
        // Handle support reques
            default:
                await message.reply('Please reply with 1, 2, or 3.');
        }
    } catch (error) {
        console.error('Error in handlefeatrues', error);
        await message.reply('Sorry, there was an error processing your selection. Please try again.');
    }
}
async function handlefeatures222(message, userSession) {
    try {
        const option2= message.body.trim();
        
        switch (option2) {
            case '1':
                const a ="Wedding";
                userSession.taxitype = a;
                userSession.currentState = 'WAITING_FOR_TTLNUMBER2';
                await userSession.save();
                await message.reply(`Enter the Number Of Vehicles:
(Eg:3 for 3vehicles)     `);
                break;

            case '2': 
                const b="Seminar"
                userSession.taxitype=b;
                userSession.currentState = 'WAITING_FOR_TTLNUMBER2';
                await userSession.save();
                await message.reply(`Enter the Number Of Vehicles:
(Eg:3 for 3vehicles)     `);
                break;
        // Handle support reques
            default:
                await message.reply('Please reply with 1, 2, or 3.');
        }
    } catch (error) {
        console.error('Error in handlefeatrues', error);
        await message.reply('Sorry, there was an error processing your selection. Please try again.');
    }
}
async function handlehourselection(message, userSession) {
    userSession.hrs = message.body.trim();
    userSession.currentState = 'WAITING_FOR_SOURCE2';
    await userSession.save();
    await message.reply('Enter your pickup location:');   
}
async function handlehourselection22(message, userSession) {
    userSession.hrs = message.body.trim();
    userSession.currentState = 'WAITING_FOR_SOURCE22';
    await userSession.save();
    await message.reply('Enter your pickup location:');   
}
async function handlenumberselection(message, userSession) {
    userSession.noofvehicles = message.body.trim();
    userSession.currentState = 'WAITING_FOR_SOURCE3';
    await userSession.save();
    await message.reply('Enter your pickup location:');   
}
async function handlenumberselection2(message, userSession) {
    userSession.noofvehicles = message.body.trim();
    userSession.currentState = 'WAITING_FOR_SOURCE33';
    await userSession.save();
    await message.reply('Enter your pickup location:');   
}
async function handlePickupLocation2(message, userSession) {
    try {
        userSession.pickupLocation = message.body.trim();
        userSession.currentState = 'WAITING_FOR_CONFIRMATION2';
        await userSession.save();

        const vehicleType = userSession.vehicleType; // 'car' or 'suv'
        const taxiType = userSession.taxitype;       // 'fullDay', 'halfDay', 'hourly'

        const fareDoc = await BookDay.findOne({ active: true });

        if (!fareDoc || !fareDoc.fares?.[taxiType]?.[vehicleType]) {
            userSession.currentState = 'COMPLETED';
            await userSession.save();
            await message.reply(
                "Thanks! We don't have a fixed fare for this route yet. Your request has been sent to our administrator. We'll get back to you shortly."
            );
            return;
        }

        const selectedFare = fareDoc.fares[taxiType][vehicleType];
        let finalFare = selectedFare;

if (userSession.hrs && !isNaN(userSession.hrs)) {
    finalFare = selectedFare * Number(userSession.hrs);
}

        userSession.fare = finalFare;
        await userSession.save();

        const confirmationMessage = `The fare for this route is NPR ${finalFare}. Do you want to confirm the booking?
1 - Yes
2 - No
(Reply with 1 or 2)`;
        
        await message.reply(confirmationMessage);

    } catch (error) {
        console.error("Error in handlePickupLocation2:", error);
        await message.reply("Something went wrong while calculating fare. Please try again.");
    }
}
async function handlePickupLocation22(message, userSession) {
    try {
        userSession.pickupLocation = message.body.trim();
        userSession.currentState = 'WAITING_FOR_CONFIRMATION3';
        await userSession.save();

        const vehicleType = userSession.vehicleType; // 'car' or 'suv'
        const taxiType = userSession.taxitype;       // 'fullDay', 'halfDay', 'hourly'

        const fareDoc = await BookDay.findOne({ active: true });

        if (!fareDoc || !fareDoc.fares?.[taxiType]?.[vehicleType]) {
            userSession.currentState = 'COMPLETED';
            await userSession.save();
            await message.reply(
                "Thanks! We don't have a fixed fare for this route yet. Your request has been sent to our administrator. We'll get back to you shortly."
            );
            return;
        }

        const selectedFare = fareDoc.fares[taxiType][vehicleType];
        let finalFare = selectedFare;

if (userSession.hrs && !isNaN(userSession.hrs)) {
    finalFare = selectedFare * Number(userSession.hrs);
}

        userSession.fare = finalFare;
        await userSession.save();

        const confirmationMessage = `The fare for this route is NPR ${finalFare}. Do you want to confirm the booking?
1 - Yes
2 - No
(Reply with 1 or 2)`;
        
        await message.reply(confirmationMessage);

    } catch (error) {
        console.error("Error in handlePickupLocation2:", error);
        await message.reply("Something went wrong while calculating fare. Please try again.");
    }
}


async function handlePickupLocation(message, userSession) {
    userSession.pickupLocation = message.body.trim();
    k="intercity";
    userSession.taxitype=k;
    userSession.currentState = 'WAITING_FOR_DESTINATION';
    await userSession.save();
    await message.reply('Great! Now, enter your destination location:');
}
async function handlePickupLocationdate(message, userSession) {
    userSession.pickupLocation = message.body.trim();
    userSession.currentState = 'WAITING_FOR_DESTINATIONDATE';
    await userSession.save();
    await message.reply('Great! Now, enter your destination location:');
}
async function handlePickupLocation3(message, userSession) {
    userSession.pickupLocation = message.body.trim();
    userSession.currentState = 'WAITING_FOR_DESTINATION2';
    await userSession.save();
    await message.reply('Great! Now, enter your destination location:');
}
async function handlePickupLocation33(message, userSession) {
    userSession.pickupLocation = message.body.trim();
    userSession.currentState = 'WAITING_FOR_DESTINATION222';
    await userSession.save();
    await message.reply('Great! Now, enter your destination location:');
}
async function handleDestinationLocation2(message, userSession) {
   userSession.destinationLocation = message.body.trim();
   userSession.currentState = 'WAITING_FOR_CONFIRMATION3';
   await userSession.save();
   const confirmationMessage = `Do you want to confirm the booking?
1 - Yes
2 - No
(Reply with 1 or 2
Fare Will be Provided By the Admin`;
               await message.reply(confirmationMessage);
 }
 async function handleDestinationLocation222(message, userSession) {
    userSession.destinationLocation = message.body.trim();
    userSession.currentState = 'WAITING_FOR_CONFIRMATION33';
    await userSession.save();
    const confirmationMessage = `Do you want to confirm the booking?
1 - Yes
2 - No
(Reply with 1 or 2)
Fare Will be Provided By the Admin`;
                await message.reply(confirmationMessage);
  }
 
async function handleDestinationLocation(message, userSession) {
    const destination = message.body.trim();
    userSession.destinationLocation = destination;
    userSession.currentState = 'WAITING_FOR_PICKUP';
    await userSession.save();
    await message.reply('Great! Now, enter your exact pickup point:');
}
async function handleDestinationLocationdate(message, userSession) {
    const destination = message.body.trim();
    userSession.destinationLocation = destination;
    userSession.currentState = 'WAITING_FOR_PICKUPDATE';
    await userSession.save();
    await message.reply('Great! Now, enter your exact pickup point:');
}
async function handlePicks(message, userSession){
    const pickup = message.body.trim();
    userSession.pickupLocation2 = pickup;
    // Check if route exists
    const route = await Route.findOne({
        source: userSession.pickupLocation,
        destination: userSession.destinationLocation,
        active: true
    });
    
    if (route) {
        const fare = route.fares[userSession.vehicleType];
        userSession.fare = fare;
        userSession.currentState = 'WAITING_FOR_CONFIRMATION';
        await userSession.save();
        
        const confirmationMessage = `The fare for this route is NPR ${fare}. Do you want to confirm the booking?
1 - Yes
2 - No
(Reply with 1 or 2)`;
        await message.reply(confirmationMessage);
    } else {
        userSession.currentState = 'COMPLETED';
        await userSession.save();
        
        const noRouteMessage = `Thanks! We don't have a fixed fare for this route yet. Your request has been sent to our administrator. We'll get back to you shortly.

To book another ride, type RESET or START OVER.`;
        await message.reply(noRouteMessage);
        // Don't send initial message - user can type RESET if they want to start fresh
    }
}
async function handlePicksdate(message, userSession){
    const pickup = message.body.trim();
    userSession.pickupLocation2 = pickup;
    // Check if route exists
    const route = await Route.findOne({
        source: userSession.pickupLocation,
        destination: userSession.destinationLocation,
        active: true
    });
    
    if (route) {
        const fare = route.fares[userSession.vehicleType];
        userSession.fare = fare;
        userSession.currentState = 'WAITING_FOR_CONFIRMATION3';
        await userSession.save();
        
        const confirmationMessage = `The fare for this route is NPR ${fare}. Do you want to confirm the booking?
1 - Yes
2 - No
(Reply with 1 or 2)`;
        await message.reply(confirmationMessage);
    } else {
        userSession.currentState = 'COMPLETED';
        await userSession.save();
        
        const noRouteMessage = `Thanks! We don't have a fixed fare for this route yet. Your request has been sent to our administrator. We'll get back to you shortly.

To book another ride, type RESET or START OVER.`;
        await message.reply(noRouteMessage);
        // Don't send initial message - user can type RESET if they want to start fresh
    }
}
async function handleBookingConfirmation(message, userSession) {
    try {
        const confirmation = message.body.trim();
        
        if (confirmation === '1') {
            // Create a new booking request
            const bookingId = uuidv4();
            const bookingCode = Math.floor(1000 + Math.random() * 9000); // Generates a 4-digit number like 8742
            const bookingRequest = new BookingRequest({
                bookingId,
                bookingCode,
                userPhone: userSession.phoneNumber,
                pickupLocation: userSession.pickupLocation,
                destinationLocation:userSession.destinationLocation,
                pickupLocation2: userSession.pickupLocation2,
                vehicleType: userSession.vehicleType,
                taxitype:userSession.taxitype,
                fare: userSession.fare,
                hrs: UserSession.hrs,
                
                status: 'PENDING'
            });

           // Find drivers who are eligible and NOT already assigned to any ride
const allEligibleDrivers = await Driver.find({
    assignedLocations: userSession.pickupLocation,
    vehicleType: userSession.vehicleType,
    active: true
});

// Filter out drivers who are already assigned to a booking
const eligibleDrivers = [];

for (const driver of allEligibleDrivers) {
    const hasActiveBooking = await BookingRequest.exists({
        acceptedDriver: driver.phoneNumber,
        status: 'ASSIGNED'
    });

    if (!hasActiveBooking) {
        eligibleDrivers.push(driver);
    }
}


            if (eligibleDrivers.length > 0) {
                // Update booking request with notified drivers
                bookingRequest.notifiedDrivers = eligibleDrivers.map(driver => driver.phoneNumber);
                await bookingRequest.save();

                // Notify all eligible drivers
                const notificationMessage = `New ride request from ${userSession.pickupLocation} to ${userSession.destinationLocation}

Vehicle Type: ${userSession.vehicleType.toUpperCase()}
Boarding Point:${userSession.pickupLocation2}
Fare: NPR ${userSession.fare}
Booking Type:${userSession.taxitype.toUpperCase()}
To accept this ride, reply with: A${bookingCode}`;

                let notifiedCount = 0;
                for (const driver of eligibleDrivers) {
                    const success = await safeSendMessage(client, driver.phoneNumber, notificationMessage);
                    if (success) {
                        notifiedCount++;
                    }
                }

                userSession.currentState = 'COMPLETED';
                await userSession.save();

                const bookingMessage = `Your ride request has been sent to ${notifiedCount} available drivers. You'll be notified once a driver accepts your request.

Booking Code:${bookingCode}
Pickup: ${userSession.pickupLocation}
Destination: ${userSession.destinationLocation}
Boarding Point:${userSession.pickupLocation2}
Vehicle Type: ${userSession.vehicleType.toUpperCase()}
Booking Type:${userSession.taxitype.toUpperCase()}
Fare: NPR ${userSession.fare}
Office Contact:+9779821066724

To book another ride, type RESET or START OVER.`;
                await message.reply(bookingMessage);
            } else {
                const noDriverMessage = `Sorry, no drivers are available at the moment. Your request has been sent to our administrator. We'll get back to you shortly.

To book another ride, type RESET or START OVER.`;
                await message.reply(noDriverMessage);
            }
        } else {
            userSession.currentState = 'COMPLETED';
            await userSession.save();
            try {
                await UserSession.deleteOne({ phoneNumber: userSession.userPhone });
                console.log(`Deleted session for user: ${userSession.userPhone}`);
              } catch (sessionErr) {
                console.error('Failed to delete user session:', sessionErr);
              }
            await message.reply('Booking cancelled. To start a new booking, type RESET or START OVER.');
        }
        
        // Don't send initial message after booking completion
        // User can type RESET or START OVER if they want to start fresh
    } catch (error) {
        console.error('Error in handleBookingConfirmation:', error);
        await message.reply('Sorry, there was an error processing your booking. Please try again.');
    }
}

async function handleDriverResponse(message) {
    try {
        console.log("RAW MESSAGE BODY:", message.body);

        const match = message.body.toUpperCase().match(/^A\s?(\d{4})\b/);
        if (!match) {
            await message.reply("Invalid format. Please send A1234 or A 1234");
            return;
        }
        
        const bookingCode = parseInt(match[1]); 

        // Convert WhatsApp format number to "+977..." format
        const rawPhone = message.from.replace('@c.us', '');   // e.g., "9779742909700"
        const driverPhone = `+${rawPhone}`;                   // e.g., "+9779742909700"

        if (isNaN(bookingCode)) {s
            await message.reply('Invalid format. Please reply with: AXXXX');
            return;
        }

        // Find the booking using bookingCode and normalized driver phone
        const bookingRequest = await BookingRequest.findOne({
            bookingCode,
            status: 'PENDING',
            notifiedDrivers: { $in: [driverPhone] }
        });

        if (!bookingRequest) {
            await message.reply('Invalid code or ride already taken.');
            return;
        }

        // Check if driver is still eligible
        const driver = await Driver.findOne({
            phoneNumber: driverPhone,
            assignedLocations: bookingRequest.pickupLocation,
            vehicleType: bookingRequest.vehicleType,
            active: true
        });

        if (!driver) {
            await message.reply('You are no longer eligible for this ride.');
            return;
        }
        const hasActiveBooking = await BookingRequest.exists({
            acceptedDriver: driverPhone,
            status: 'ASSIGNED'
          });
      
          if (hasActiveBooking) {
            await message.reply('You already have an active ride. Please complete it before accepting another.');
            return;
          }
      
        // Accept the ride
        bookingRequest.acceptedDriver = driverPhone;
        bookingRequest.status = 'ASSIGNED';
       const newBooking= await bookingRequest.save();

        driver.isAvailable = false;
        await driver.save();
        console.log('Booking before notify:', newBooking);
        try {
            await axios.post('http://localhost:4000/api/notify-new-booking',newBooking);
            console.log('Notified server about new booking');
          } catch (error) {
            console.error('Failed to notify server:', error.message);
          }
        const destinationLine = bookingRequest.destinationLocation
    ? `Destination: ${bookingRequest.destinationLocation}\n`
    : '';
    const boardingPointLine = bookingRequest.pickupLocation2
    ? `Boarding Point: ${bookingRequest.pickupLocation2}\n`
    : '';
    const taxiTypeLine = bookingRequest.taxitype
    ? `Taxi Type: ${bookingRequest.taxitype.toUpperCase()}\n`
    : '';
    const hrsline2 = bookingRequest.hrs
    ? `Total Hours: ${bookingRequest.hrs}\n`
    : '';


        // Notify the user
        const userMessage = `Your ride has been confirmed!

Driver: ${driver.name}
Contact: ${driver.phoneNumber.replace('@c.us', '')}
Vehicle: ${driver.vehicleType.toUpperCase()} (${driver.vehicleNumber})
Pickup: ${bookingRequest.pickupLocation}
${destinationLine}${boardingPointLine}${taxiTypeLine}${hrsline2}Fare: NPR ${bookingRequest.fare}
Safe travels!
Office Contact:+9779821066724
If you want to cancel ride type C${bookingCode}  `;
        await safeSendMessage(client, bookingRequest.userPhone, userMessage);

        // Notify the driver
        const driverMessage = `You have been assigned the ride!

User Phone: ${bookingRequest.userPhone.replace('@c.us', '')}
Pickup: ${bookingRequest.pickupLocation}
${destinationLine}${boardingPointLine}${taxiTypeLine}${hrsline2}Fare: NPR ${bookingRequest.fare}
Please contact the user to arrange pickup.
After Ride completion please type:T${bookingCode} `;
        await message.reply(driverMessage);

        // Notify other drivers
        const otherDrivers = bookingRequest.notifiedDrivers.filter(phone => phone !== driverPhone);
        const takenMessage = `This ride has already been accepted by another driver.`;
        for (const phone of otherDrivers) {
            await safeSendMessage(client, phone, takenMessage);
        }
// Clean up user session after booking is complete
try {
    await UserSession.deleteOne({ phoneNumber: bookingRequest.userPhone });
    console.log(`Deleted session for user: ${bookingRequest.userPhone}`);
  } catch (sessionErr) {
    console.error('Failed to delete user session:', sessionErr);
  }
  
    } catch (error) {
        console.error('Error handling driver response:', error);
        await message.reply('Error processing your response. Please try again.');
    }
}

async function handleCancelResponse(message) {
    try {
        const match = message.body.toUpperCase().match(/C\s?(\d{4})/);
        if (!match) {
            await message.reply("Invalid format. Please send A1234 or A 1234");
            return;
        }
        
        const bookingCode = parseInt(match[1]); 

        const userPhone = message.from; // WhatsApp user phone (e.g., "97798xxxxxx@c.us")

        if (isNaN(bookingCode)) {
            await message.reply('Invalid format. Please reply with: CXXXX');
            return;
        }

        // Find booking with status ASSIGNED and matching userPhone
        const bookingRequest = await BookingRequest.findOne({
            bookingCode,
            userPhone,
            status: 'ASSIGNED'
        });

        if (!bookingRequest) {
            await message.reply('No active assigned ride found with this booking code.');
            return;
        }

        const assignedDriverPhone = bookingRequest.acceptedDriver;

        // Update booking status to CANCELLED
        bookingRequest.status = 'CANCELLED';

        const updatedBooking=await bookingRequest.save();
        try {
            await axios.post('http://localhost:4000/api/notify-booking-updated', updatedBooking);
            console.log('Notified server about booking update');
          } catch (error) {
            console.error('Failed to notify server about update:', error.message);
          }

        // Notify the assigned driver and make them available again
        if (assignedDriverPhone) {
            const driver = await Driver.findOne({ phoneNumber: assignedDriverPhone });
            if (driver) {
                driver.isAvailable = true;
                await driver.save();

                const driverMessage = `The user has cancelled the ride (Booking Code: ${bookingCode}). You are now available for other rides.`;
                await safeSendMessage(client, assignedDriverPhone, driverMessage);
            }
        }

        // Inform user
        await message.reply(`Your assigned ride with booking code ${bookingCode} has been cancelled.`);
        try {
            await UserSession.deleteOne({ phoneNumber: bookingRequest.userPhone });
            console.log(`Deleted session for user: ${bookingRequest.userPhone}`);
          } catch (sessionErr) {
            console.error('Failed to delete user session:', sessionErr);
          }

    } catch (error) {
        console.error('Error handling user cancel response:', error);
        await message.reply('There was an error cancelling your ride. Please try again.');
    }
}

async function handleDriverCompletedResponse(message) {
    try {
        const match = message.body.toUpperCase().match(/T\s?(\d{4})/);
        if (!match) {
            await message.reply("Invalid format. Please send T1234 or T 1234");
            return;
        }
        
        const bookingCode = parseInt(match[1]); 
        const driverPhone = `+${message.from.replace('@c.us', '')}`;

        if (isNaN(bookingCode)) {
            await message.reply('Invalid format. Please reply with: TXXXX');
            return;
        }

        // Find booking assigned to this driver
        const bookingRequest = await BookingRequest.findOne({
            bookingCode,
            acceptedDriver: driverPhone,
            status: 'ASSIGNED'
        });
        console.log("hello came here")
        if (!bookingRequest) {
            await message.reply('No active ride found with this booking code.');
            return;
        }

        // Send confirmation prompt to the user
        const userMessage = `Hi! Your driver has marked your ride as completed.

Have you reached your destination safely?
Please reply with one of the following options:

 1.YES - I’ve reached
 2.NO - Not yet

Booking Code: ${bookingCode}`;
        await safeSendMessage(client, bookingRequest.userPhone, userMessage);
        let userSession = await UserSession.findOne({phoneNumber: bookingRequest.userPhone });
        userSession.currentState = 'AWAITING_COMPLETION_CONFIRMATION';
        await userSession.save();
        // Temporarily store for pending confirmation (optional: use session or temporary collection)
        bookingRequest.status = 'COMPLETION_PENDING';
        const updatedBooking= await bookingRequest.save();
        try {
            await axios.post('http://localhost:4000/api/notify-booking-updated', updatedBooking);
            console.log('Notified server about booking update');
          } catch (error) {
            console.error('Failed to notify server about update:', error.message);
          }

        await message.reply('We’ve asked the user to confirm the ride completion. You’ll be updated shortly.');

    } catch (error) {
        console.error('Error handling completed response:', error);
        await message.reply('Error processing your completion. Please try again.');
    }
}

async function handleUserCompletionConfirmation(message) {
    try {
        const userPhone = message.from;
        const userText = message.body.trim().toUpperCase();
        let userSession = await UserSession.findOne({phoneNumber: userPhone });
        if (userSession.currentState !== 'AWAITING_COMPLETION_CONFIRMATION') {
            return false;
        }
        // Find the pending booking
        const bookingRequest = await BookingRequest.findOne({
            userPhone,
            status: 'COMPLETION_PENDING'
        });

        // Step 1: No pending completion
        if (!bookingRequest) {
            // Maybe user is giving a rating after confirmation?
            const completedBooking = await BookingRequest.findOne({
                userPhone,
                status: 'COMPLETED',
                $or: [
                    { rating: { $exists: false } },
                    { rating: null }
                ]
            }).sort({ createdAt: -1 });

            if (completedBooking) {
                const validRatings =['GOOD', 'VERY GOOD', 'EXCELLENT','Good', 'Very Good', 'Excellent']
                const rating = validRatings.find(r => userText.includes(r));
                if (rating) {
                    completedBooking.rating = rating;
                    const updatedBooking=await completedBooking.save();
                    try {
                        await axios.post('http://localhost:4000/api/notify-booking-updated', updatedBooking);
                        console.log('Notified server about booking update');
                      } catch (error) {
                        console.error('Failed to notify server about update:', error.message);
                      }
                    await message.reply(`Thanks for rating the driver as ${rating}!`);
                    return true;
                }
            }

            await message.reply("You don't have any pending ride completion to confirm.");
            return true;
        }
      
        // Step 2: Confirmed?
        const confirmed = userText.includes('YES') || userText.includes('REACHED')|| userText.includes('Yes')|| userText.includes('yes')|| userText.includes('1');
        const notYet = userText.includes('NO') || userText.includes('NOT')||userText.includes('No') || userText.includes('no')|| userText.includes('2');

        if (confirmed) {
            bookingRequest.status = 'COMPLETED';

            await Driver.updateOne(
                { phoneNumber: bookingRequest.acceptedDriver },
                { $set: { isAvailable: true } }
            );

            await bookingRequest.save();
            try {
                await UserSession.deleteOne({ phoneNumber: bookingRequest.userPhone });
                console.log(`Deleted session for user: ${bookingRequest.userPhone}`);
              } catch (sessionErr) {
                console.error('Failed to delete user session:', sessionErr);
              }
    
            await message.reply('Thank you for confirming. We’re glad you arrived safely!');
            await safeSendMessage(client, bookingRequest.acceptedDriver, 'User confirmed ride completion. You are now available for new rides.');
            await message.reply('Please rate your ride: GOOD, VERY GOOD, or EXCELLENT.');
            return true;

        }

        if (notYet) {
            bookingRequest.status = 'ASSIGNED';
            await bookingRequest.save();
            await message.reply('No problem. Let us know once you’ve reached your destination.');
            await safeSendMessage(client, bookingRequest.acceptedDriver, 'User Denied the completion of ride.Call User');
            return true;
        }

        return false; // message not related to confirmation or rating

    } catch (error) {
        console.error('Error in handleUserCompletionConfirmation:', error);
        await message.reply("Something went wrong while processing your confirmation.");
        return true;
    }
}




async function handleBookingConfirmation2(message, userSession) {
    try {
        const confirmation = message.body.trim();
        
        if (confirmation === '1') {
            // Create a new booking request
            const bookingId = uuidv4();
            const bookingCode = Math.floor(1000 + Math.random() * 9000); // Generates a 4-digit number like 8742

            const bookingRequest = new BookingRequest({
                bookingId,
                bookingCode,
                userPhone: userSession.phoneNumber,
                pickupLocation: userSession.pickupLocation,
                vehicleType: userSession.vehicleType,
                fare: userSession.fare,
                taxitype:userSession.taxitype,
                hrs: userSession.hrs,
                noofvehicles: userSession.noofvehicles,
                status: 'PENDING'
            });

           // Find drivers who are eligible and NOT already assigned to any ride
const allEligibleDrivers = await Driver.find({
    assignedLocations: userSession.pickupLocation,
    vehicleType: userSession.vehicleType,
    active: true
});

// Filter out drivers who are already assigned to a booking
const eligibleDrivers = [];

for (const driver of allEligibleDrivers) {
    const hasActiveBooking = await BookingRequest.exists({
        acceptedDriver: driver.phoneNumber,
        status: 'ASSIGNED'
    });

    if (!hasActiveBooking) {
        eligibleDrivers.push(driver);
    }
}


            if (eligibleDrivers.length > 0) {
                // Update booking request with notified drivers
                bookingRequest.notifiedDrivers = eligibleDrivers.map(driver => driver.phoneNumber);
                await bookingRequest.save();
                const hrsline = userSession.hrs
                ? `Total Hours: ${userSession.hrs}\n`
                : '';
            
                // Notify all eligible drivers
                const notificationMessage = `New ride request for ${userSession.taxitype.toUpperCase()} Booking

Pickup Location:${userSession.pickupLocation}
Vehicle Type: ${userSession.vehicleType.toUpperCase()}
Booking Type:${userSession.taxitype.toUpperCase()}
${hrsline}Fare: NPR ${userSession.fare}

To accept this ride, reply with: A${bookingCode}`;

                let notifiedCount = 0;
                for (const driver of eligibleDrivers) {
                    const success = await safeSendMessage(client, driver.phoneNumber, notificationMessage);
                    if (success) {
                        notifiedCount++;
                    }
                }

                userSession.currentState = 'COMPLETED';
                await userSession.save();

                const bookingMessage = `Your ride request has been sent to ${notifiedCount} available drivers. You'll be notified once a driver accepts your request.

Booking Code:${bookingCode}
Pickup: ${userSession.pickupLocation}
Vehicle Type: ${userSession.vehicleType.toUpperCase()}
Fare: NPR ${userSession.fare}
Booking Type:${userSession.taxitype.toUpperCase()}
${hrsline}
Office Contact:+9779821066724

To book another ride, type RESET or START OVER.`;
                await message.reply(bookingMessage);
            } else {
                const noDriverMessage = `Sorry, no drivers are available at the moment. Your request has been sent to our administrator. We'll get back to you shortly.

To book another ride, type RESET or START OVER.`;
                await message.reply(noDriverMessage);
            }
        } else {
            userSession.currentState = 'COMPLETED';
            await userSession.save();
            try {
                await UserSession.deleteOne({ phoneNumber: userSession.userPhone });
                console.log(`Deleted session for user: ${userSession.userPhone}`);
              } catch (sessionErr) {
                console.error('Failed to delete user session:', sessionErr);
              }
            
            await message.reply('Booking cancelled. To start a new booking, type RESET or START OVER.');
        }
        
        // Don't send initial message after booking completion
        // User can type RESET or START OVER if they want to start fresh
    } catch (error) {
        console.error('Error in handleBookingConfirmation:', error);
        await message.reply('Sorry, there was an error processing your booking. Please try again.');
    }
}

async function adminhandling(message, userSession) {
    try {
        const confirmation = message.body.trim();
        console.log(confirmation)
        if (confirmation === '1') {
            // Create a new booking request
            const bookingId = uuidv4();
            const bookingCode = Math.floor(1000 + Math.random() * 9000); // Generates a 4-digit number like 8742

            const bookingRequest = new BookingRequest({
                bookingId,
                bookingCode,
                userPhone: userSession.phoneNumber,
                pickupLocation: userSession.pickupLocation,
                destinationLocation:userSession.destinationLocation,
                pickupLocation2:userSession.pickupLocation2,
                vehicleType: userSession.vehicleType,
                fare: userSession.fare,
                taxitype:userSession.taxitype,
                hrs:userSession.hrs,
                noofvehicles: userSession.noofvehicles,
                scheduledDate:userSession.scheduledDate,
                status: 'PENDING'
            });
bookingRequest.status = 'ADMINHANDLED';
const newBooking=await bookingRequest.save();
try {
    await axios.post('http://localhost:4000/api/notify-new-booking', newBooking);
    console.log('Notified server about new booking');
  } catch (error) {
    console.error('Failed to notify server:', error.message);
  }
console.log("Booking request saved");
const destinationLine2 = bookingRequest.destinationLocation
? `Destination: ${bookingRequest.destinationLocation}\n`
: '';
const scheduledDateStr = bookingRequest.scheduledDate
  ? new Date(bookingRequest.scheduledDate).toLocaleDateString('en-US', {
      weekday: 'long',  // shows: Monday, Tuesday, etc.
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone: 'Asia/Kathmandu' // Optional: adjust for local timezone
    })
  : null;

const timeline = scheduledDateStr
  ? `Scheduled Date: ${scheduledDateStr}\n`
  : '';
const sourceLine2 = bookingRequest.pickupLocation
? `Pickup: ${bookingRequest.pickupLocation}\n`
: '';
const boardingpoint2 = bookingRequest.pickupLocation2
? `Boarding Point: ${bookingRequest.pickupLocation2}\n`
: '';
const types = bookingRequest.taxitype
? `Booking Type: ${bookingRequest.taxitype.toUpperCase()}\n`
: '';
const novehcile = bookingRequest.noofvehicles
? `No of Vehicles: ${bookingRequest.noofvehicles}\n`
: '';
const fareline = bookingRequest.fare
? `Fare: ${bookingRequest.fare}\n`
: '';
const hrsline2 =
  bookingRequest.hrs && bookingRequest.taxitype !== 'intercity'
    ? `Total Hours: ${bookingRequest.hrs}\n`
    : '';
const bookingMessage = `Your ride request has been sent to Admin. You'll be notified by the admin soon.

Booking Code:${bookingCode}
Vehicle Type: ${userSession.vehicleType.toUpperCase()}
${sourceLine2}${destinationLine2}${boardingpoint2}${types}${hrsline2}${novehcile}${timeline}${fareline}Office Contact:+9779821066724

To book another ride, type RESET or START OVER.`;
                await message.reply(bookingMessage);
const adminmessage = `New Ride Request For ${userSession.taxitype.toUpperCase()}

Booking ID: ${bookingId}
Booking Code:${bookingCode}
${sourceLine2}${destinationLine2}${boardingpoint2}${types}${novehcile}${fareline}User Phone: ${bookingRequest.userPhone.replace('@c.us', '')}
                
Please Contact the user at ${bookingRequest.userPhone.replace('@c.us', '')}`;
                const phoneNumber = "9779800000000@c.us";
                await safeSendMessage(client, phoneNumber, adminmessage);
                           
                              userSession.currentState = 'COMPLETED';
                                await userSession.save();
                                try {
                                    await UserSession.deleteOne({ phoneNumber: bookingRequest.userPhone });
                                    console.log(`Deleted session for user: ${bookingRequest.userPhone}`);
                                  } catch (sessionErr) {
                                    console.error('Failed to delete user session:', sessionErr);
                                  }
                                
                                return;

        } 
        if (confirmation==='2'){
            userSession.currentState = 'COMPLETED';
            await userSession.save();
            try {
                await UserSession.deleteOne({ phoneNumber: bookingRequest.userPhone });
                console.log(`Deleted session for user: ${bookingRequest.userPhone}`);
              } catch (sessionErr) {
                console.error('Failed to delete user session:', sessionErr);
              }
            await message.reply('Booking cancelled. To start a new booking, type RESET or START OVER.');
            
        }
    } catch (error) {
        console.error('Error in handleBookingConfirmation:', error);
        await message.reply('Sorry, there was an error processing your booking. Please try again.');
    }
}
async function adminhandling2(message, userSession) {
    try {

        const confirmation = message.body.trim();
        console.log(confirmation)
        if (confirmation === '1') {
            // Create a new booking request
            const bookingId = uuidv4();
            const bookingCode = Math.floor(1000 + Math.random() * 9000); // Generates a 4-digit number like 8742

            const bookingRequest = new BookingRequest({
                bookingId,
                bookingCode,
                userPhone: userSession.phoneNumber,
                pickupLocation: userSession.pickupLocation,
                destinationLocation:userSession.destinationLocation,
                pickupLocation2:userSession.pickupLocation2,
                vehicleType: userSession.vehicleType,
                fare: userSession.fare,
                taxitype:userSession.taxitype,
                noofvehicles: userSession.noofvehicles,
                scheduledDate:userSession.scheduledDate,
                status: 'PENDING'
            });
bookingRequest.status = 'ADMINHANDLED';
const newBooking=await bookingRequest.save();
try {
    await axios.post('http://localhost:4000/api/notify-new-booking', newBooking);
    console.log('Notified server about new booking');
  } catch (error) {
    console.error('Failed to notify server:', error.message);
  }
console.log("Booking request saved");
const destinationLine2 = bookingRequest.destinationLocation
? `Destination: ${bookingRequest.destinationLocation}\n`
: '';
const sourceLine2 = bookingRequest.pickupLocation
? `Pickup: ${bookingRequest.pickupLocation}\n`
: '';
const boardingpoint2 = bookingRequest.pickupLocation2
? `Boarding Point: ${bookingRequest.pickupLocation2}\n`
: '';
const types = bookingRequest.taxitype
? `Type: ${bookingRequest.taxitype}\n`
: '';
const novehcile = bookingRequest.noofvehicles
? `No of Vehicles: ${bookingRequest.noofvehicles}\n`
: '';
const hrsline2 = bookingRequest.hrs
? `Total Hours: ${bookingRequest.hrs}\n`
: '';
const fareline = bookingRequest.fare
? `Fare: ${bookingRequest.fare}\n`
: '';
const scheduledDateStr = bookingRequest.scheduledDate
  ? new Date(bookingRequest.scheduledDate).toLocaleDateString('en-US', {
      weekday: 'long',  // shows: Monday, Tuesday, etc.
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone: 'Asia/Kathmandu' // Optional: adjust for local timezone
    })
  : null;

const timeline = scheduledDateStr
  ? `Scheduled Date: ${scheduledDateStr}\n`
  : '';
const bookingMessage = `Your ride request has been sent to Admin. You'll be notified by the admin soon.

Booking Code:${bookingCode}
Vehicle Type: ${userSession.vehicleType.toUpperCase()}
${sourceLine2}${destinationLine2}${boardingpoint2}${types}${hrsline2}${timeline}${novehcile}${fareline}Office Contact:+9779821066724

To book another ride, type RESET or START OVER.`;
                await message.reply(bookingMessage);
const adminmessage = `New Ride Request For ${userSession.taxitype.toUpperCase()}

Booking Code:${bookingCode}
${sourceLine2}${destinationLine2}${boardingpoint2}${types}${novehcile}${fareline}User Phone: ${bookingRequest.userPhone.replace('@c.us', '')}
                
Please Contact the user at ${bookingRequest.userPhone.replace('@c.us', '')}`;
                const phoneNumber = "9779800000000@c.us";
                await safeSendMessage(client, phoneNumber, adminmessage);
                           
                                userSession.currentState = 'COMPLETED';
                                await userSession.save();
                                try {
                                    await UserSession.deleteOne({ phoneNumber: bookingRequest.userPhone });
                                    console.log(`Deleted session for user: ${bookingRequest.userPhone}`);
                                  } catch (sessionErr) {
                                    console.error('Failed to delete user session:', sessionErr);
                                  }
                                return;

        } 
        if (confirmation==='2'){
            userSession.currentState = 'COMPLETED';
            await userSession.save();
            try {
                await UserSession.deleteOne({ phoneNumber: bookingRequest.userPhone });
                console.log(`Deleted session for user: ${bookingRequest.userPhone}`);
              } catch (sessionErr) {
                console.error('Failed to delete user session:', sessionErr);
              }
            await message.reply('Booking cancelled. To start a new booking, type RESET or START OVER.');
        }
    } catch (error) {
        console.error('Error in handleBookingConfirmation:', error);
        await message.reply('Sorry, there was an error processing your booking. Please try again.');
    }
}
module.exports.sendBookingToDriver = async function (bookingData) {
    console.log('reached in modeule')
    const bookingCode = bookingData.bookingCode;
    const userPhone = bookingData.userPhone;
    const pickupLocation = bookingData.pickupLocation;
    const destinationLocation = bookingData.destinationLocation;
    const pickupLocation2 = bookingData.pickupLocation;
    const vehicleType = bookingData.vehicleType;
    const taxitype = bookingData.taxitype;
    const fare = bookingData.fare;
    const driver2=bookingData.acceptedDriver;
    console.log('driver12')
    console.log(driver2)
    const destinationLine = destinationLocation
    ? `Destination: ${destinationLocation}\n`
    : '';
    const boardingPointLine = pickupLocation2
    ? `Boarding Point: ${pickupLocation2}\n`
    : '';
    const taxiTypeLine = taxitype
    ? `Taxi Type: ${taxitype.toUpperCase()}\n`
    : '';
    const userMessage = `Your Ride Request Has Been Processed And Confirmed!

Driver: ${driver2.name}
Contact: ${driver2.phoneNumber.replace('@c.us', '')}
Vehicle: ${vehicleType.toUpperCase()} (${driver2.vehicleNumber})
Pickup: ${pickupLocation}
${destinationLine}${boardingPointLine}${taxiTypeLine}Fare: NPR ${fare}
Safe travels!
Office Contact:+9779821066724
If you want to cancel ride type C${bookingCode} `;
        await safeSendMessage(client, userPhone, userMessage);

        const driverMessage = `You have been assigned the ride!

User Phone: ${userPhone.replace('@c.us', '')}
Pickup: ${pickupLocation}
${destinationLine}${boardingPointLine}${taxiTypeLine}Fare: NPR ${fare}
Please contact the user to arrange pickup.
After Ride completion please type:T${bookingCode}`;
        await safeSendMessage(client,driver2.phoneNumber ,driverMessage);
};
module.exports.sendDeletingToDriver = async function (bookingData) {
    const bookingCode = bookingData.bookingCode;
    const driverPhone=bookingData.acceptedDriver;
    const userPhone=bookingData.userPhone;
    const driverMessage = `The user has cancelled the ride (Booking Code: ${bookingCode}). You are now available for other rides.`;
    await safeSendMessage(client, driverPhone, driverMessage);
    const usermessage=`Your Ride Has Been Cancelled For (Booking Code: ${bookingCode})`
    await safeSendMessage(client, userPhone, usermessage);
};
module.exports.sendBookingUpdateToBot = async function ({ updatedBooking, oldDriverPhone = null }) {
    if (oldDriverPhone) {
        const bookingCode=updatedBooking.bookingCode;
        const olddriverMessage = `The user has cancelled the ride (Booking Code: ${bookingCode}). You are now available for other rides.`;
        await safeSendMessage(client, oldDriverPhone,  olddriverMessage);
        const destinationLine = updatedBooking.destinationLocation
        ? `Destination: ${updatedBooking.destinationLocation}\n`
        : '';
        const boardingPointLine = updatedBooking.pickupLocation2
        ? `Boarding Point: ${updatedBooking.pickupLocation2}\n`
        : '';
        const taxiTypeLine = updatedBooking.taxitype
        ? `Taxi Type: ${updatedBooking.taxitype.toUpperCase()}\n`
        : '';
        const newdriverMessage = `You have been assigned the ride!

User Phone: ${updatedBooking.userPhone.replace('@c.us', '')}
Pickup: ${updatedBooking.pickupLocation}
${destinationLine}${boardingPointLine}${taxiTypeLine}Fare: NPR ${updatedBooking.fare}
Please contact the user to arrange pickup.
After Ride completion please type:T${bookingCode}`;
        await safeSendMessage(client,updatedBooking.acceptedDriver ,newdriverMessage);
        const driver = await Driver.findOne({ phoneNumber: updatedBooking.acceptedDriver });
        const userMessage = `Your Ride Has Been Updated!
    
Driver: ${driver.name}
Contact: ${driver.phoneNumber.replace('@c.us', '')}
Vehicle: ${updatedBooking.vehicleType.toUpperCase()} (${driver.vehicleNumber})
Pickup: ${updatedBooking.pickupLocation}
${destinationLine}${boardingPointLine}${taxiTypeLine}Fare: NPR ${updatedBooking.fare}
Safe travels!
Office Contact:+9779821066724
If you want to cancel ride type C${updatedBooking.bookingCode}`;
        await safeSendMessage(client, updatedBooking.userPhone, userMessage);
    } else {
      // Driver was not changed, just updated booking info
      const driver = await Driver.findOne({ phoneNumber: updatedBooking.acceptedDriver });
      const destinationLine2= updatedBooking.destinationLocation
      ? `Destination: ${updatedBooking.destinationLocation}\n`
      : '';
      const boardingPointLine2= updatedBooking.pickupLocation2
      ? `Boarding Point: ${updatedBooking.pickupLocation2}\n`
      : '';
      const taxiTypeLine2= updatedBooking.taxitype
      ? `Taxi Type: ${updatedBooking.taxitype.toUpperCase()}\n`
      : '';
      const userMessage = `Your Ride Has Been Updated!
     
Driver: ${driver.name}
Contact: ${driver.phoneNumber.replace('@c.us', '')}
Vehicle: ${updatedBooking.vehicleType.toUpperCase()} (${driver.vehicleNumber})
Pickup: ${updatedBooking.pickupLocation}
${destinationLine2}${boardingPointLine2}${taxiTypeLine2}Fare: NPR ${updatedBooking.fare}
Safe travels!
Office Contact:+9779821066724
If you want to cancel ride type C${updatedBooking.bookingCode}`;
        await safeSendMessage(client, updatedBooking.userPhone, userMessage);
        const destinationLine = updatedBooking.destinationLocation
        ? `Destination: ${updatedBooking.destinationLocation}\n`
        : '';
        const boardingPointLine = updatedBooking.pickupLocation2
        ? `Boarding Point: ${updatedBooking.pickupLocation2}\n`
        : '';
        const taxiTypeLine = updatedBooking.taxitype
        ? `Taxi Type: ${updatedBooking.taxitype.toUpperCase()}\n`
        : '';
        const newdriverMessage = `Your Assigned Ride has been updated!
User Phone: ${updatedBooking.userPhone.replace('@c.us', '')}
Pickup: ${updatedBooking.pickupLocation}
${destinationLine}${boardingPointLine}${taxiTypeLine}
Fare: NPR ${updatedBooking.fare}
Please contact the user to arrange pickup.
After Ride completion please type:T${updatedBooking.bookingCode} `;
        await safeSendMessage(client,updatedBooking.acceptedDriver ,newdriverMessage);
        
  
      // 👉 Notify driver about the update
      // sendWhatsAppMessage(updatedBooking.acceptedDriver, `Your assigned booking ${updatedBooking.bookingCode} has been updated.`);
    }
  };
  
  
// Initialize the client
module.exports.sendBookingToDriver2 = async function (bookingData) {
    const bookingCode = bookingData.bookingCode;
    const userPhone = bookingData.userPhone;
    const pickupLocation = bookingData.pickupLocation;
    const vehicleType = bookingData.vehicleType;
    const taxitype = bookingData.taxitype;
    const hrs=bookingData.hrs;
    const fare = bookingData.fare;
    const driver=bookingData.acceptedDriver
  

    const taxiTypeLine = taxitype
    ? `Booking Type: ${taxitype.toUpperCase()}\n`
    : '';
    const hrsline = hrs
    ? `Total Hours: ${hrs}\n`
    : '';
    const userMessage = `Your Ride Request Has Been Processed And Confirmed!
    
Driver: ${driver.name}
Contact: ${driver.phoneNumber}
Vehicle: ${vehicleType.toUpperCase()} (${driver.vehicleNumber})
Pickup: ${pickupLocation}
${taxiTypeLine}${hrsline}Fare: NPR ${fare}
Safe travels!
Office Contact:+9779821066724
If you want to cancel ride type C${bookingCode}  `;
        await safeSendMessage(client, userPhone, userMessage);

        const driverMessage = `You have been assigned the ride!

User Phone: ${userPhone.replace('@c.us', '')}
Pickup: ${pickupLocation}
${taxiTypeLine}${hrsline}Fare: NPR ${fare}
Please contact the user to arrange pickup.
After Ride completion please type:T${bookingCode} `;
        await safeSendMessage(client,driver.phoneNumber ,driverMessage);
};
module.exports.sendDeletingToDriver2 = async function (bookingData) {
    const bookingCode = bookingData.bookingCode;
    const driverPhone=bookingData.acceptedDriver;
    const userPhone=bookingData.userPhone;
    const driverMessage = `The user has cancelled the ride (Booking Code: ${bookingCode}). You are now available for other rides.`;
    await safeSendMessage(client, driverPhone, driverMessage);
    const usermessage=`Your Ride Has Been Cancelled For (Booking Code: ${bookingCode})`
    await safeSendMessage(client, userPhone, usermessage);
};
module.exports.sendBookingUpdateToBot2 = async function ({ updatedBooking, oldDriverPhone = null }) {
    if (oldDriverPhone) {
        const bookingCode=updatedBooking.bookingCode;
        const hrs=updatedBooking.hrs;
        const vehicleType=updatedBooking.vehicleType;
        const fare=updatedBooking.fare;
        const olddriverMessage = `The user has cancelled the ride (Booking Code: ${bookingCode}). You are now available for other rides.`;
        await safeSendMessage(client, oldDriverPhone,  olddriverMessage);
  
    
        const taxiTypeLine = updatedBooking.taxitype
        ? `Taxi Type: ${updatedBooking.taxitype.toUpperCase()}\n`
        : '';
        const hrsline = hrs
        ? `Total Hours: ${hrs}\n`
        : '';
        const newdriverMessage = `You have been assigned the ride!

User Phone: ${updatedBooking.userPhone.replace('@c.us', '')}
Pickup: ${updatedBooking.pickupLocation}
${taxiTypeLine}${hrsline}Fare: NPR ${fare}
Please contact the user to arrange pickup.
After Ride completion please type:T${bookingCode} `;
        await safeSendMessage(client,updatedBooking.acceptedDriver ,newdriverMessage);
        const driver = await Driver.findOne({ phoneNumber: updatedBooking.acceptedDriver });
        const userMessage = `Your Ride Has Been Updated!

Driver: ${driver.name}
Contact: ${driver.phoneNumber}
Vehicle: ${vehicleType.toUpperCase()} (${driver.vehicleNumber})
${taxiTypeLine}Pickup: ${updatedBooking.pickupLocation}
Fare: NPR ${updatedBooking.fare}
Safe travels!
Office Contact:+9779821066724
If you want to cancel ride type C${updatedBooking.bookingCode}  `;
        await safeSendMessage(client, updatedBooking.userPhone, userMessage);
    } else {
      // Driver was not changed, just updated booking info
      const driver = await Driver.findOne({ phoneNumber: updatedBooking.acceptedDriver });
      const hrs=updatedBooking.hrs;
      const vehicleType=updatedBooking.vehicleType;
      const fare=updatedBooking.fare;
      const destinationLine = updatedBooking.destinationLocation
      ? `Destination: ${updatedBooking.destinationLocation}\n`
      : '';
      const boardingPointLine = updatedBooking.pickupLocation2
      ? `Boarding Point: ${updatedBooking.pickupLocation2}\n`
      : '';
      const taxiTypeLine = updatedBooking.taxitype
      ? `Taxi Type: ${updatedBooking.taxitype.toUpperCase()}\n`
      : '';
      const hrsline = hrs
      ? `Total Hours: ${hrs}\n`
      : '';
      const userMessage = `Your Ride Has Been Updated!
    
Driver: ${driver.name}
Contact: ${driver.phoneNumber}
Vehicle: ${vehicleType.toUpperCase()} (${driver.vehicleNumber})
Pickup: ${updatedBooking.pickupLocation}
${destinationLine}${boardingPointLine}${taxiTypeLine}${hrsline}Fare: NPR ${updatedBooking.fare}
Safe travels!
If you want to cancel ride type C${updatedBooking.bookingCode}  `;
        await safeSendMessage(client, updatedBooking.userPhone, userMessage);
      
        const newdriverMessage = `Your Assigned Ride Has Been Updated!
User Phone: ${updatedBooking.userPhone.replace('@c.us', '')}
Pickup: ${updatedBooking.pickupLocation}
${destinationLine}${boardingPointLine}${taxiTypeLine}${hrsline}Fare: NPR ${fare}
Please contact the user to arrange pickup.
After Ride completion please type:T${bookingCode} `;
        await safeSendMessage(client,updatedBooking.acceptedDriver ,newdriverMessage);
        
  
      // 👉 Notify driver about the update
      // sendWhatsAppMessage(updatedBooking.acceptedDriver, `Your assigned booking ${updatedBooking.bookingCode} has been updated.`);
    }
  };
  
  module.exports.sendBookingToDriver4 = async function (bookingData) {
    const bookingCode = bookingData.bookingCode;
    const userPhone = bookingData.userPhone;
    const pickupLocation = bookingData.pickupLocation;
    const destinationLocation = bookingData.destinationLocation;
    const pickupLocation2 = bookingData.pickupLocation;
    const vehicleType = bookingData.vehicleType;
    const taxitype = bookingData.taxitype;
    const scheduledDate=bookingData.scheduledDate;
    const fare = bookingData.fare;
    const destinationLine2 = destinationLocation
    ? `Destination: ${destinationLocation}\n`
    : '';
    const sourceLine2 = pickupLocation
    ? `Pickup: ${pickupLocation}\n`
    : '';
    const boardingpoint2 = pickupLocation2
    ? `Boarding Point: ${pickupLocation2}\n`
    : '';
    const types = taxitype
    ? `Booking Type: ${taxitype.toUpperCase()}\n`
    : '';
    const scheduledDateStr =bookingData.scheduledDate
    ? new Date(bookingData.scheduledDate).toLocaleDateString('en-US', {
        weekday: 'long',  // shows: Monday, Tuesday, etc.
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        timeZone: 'Asia/Kathmandu' // Optional: adjust for local timezone
      })
    : null;
  
  const date = scheduledDateStr
    ? `Scheduled Date: ${scheduledDateStr}\n`
    : '';
    const fareline = fare
    ? `Fare: ${fare}\n`
    : '';
    const bookingmessage = `Your Ride Request Information. You'll be notified by admin soon.

Booking Code:${bookingCode}
Vehicle Type: ${vehicleType.toUpperCase()}
${sourceLine2}${destinationLine2}${boardingpoint2}${types}${date}${fareline}Office Contact:+9779821066724
To book another ride, type RESET or START OVER.`;
        
    await safeSendMessage(client,userPhone,bookingmessage);
};
module.exports.sendDeletingToDriver4 = async function (bookingData) {
    const bookingCode = bookingData.bookingCode;
    const userPhone=bookingData.userPhone;
    const usermessage=`Your Ride Has Been Cancelled For (Booking Code: ${bookingCode})`
    await safeSendMessage(client, userPhone, usermessage);
};
module.exports.sendBookingUpdateToBot4 = async function ({updatedBooking}) {
    const bookingCode=updatedBooking.bookingCode;
     const destinationLine = updatedBooking.destinationLocation
     ? `Destination: ${updatedBooking.destinationLocation}\n`
     : '';
     const boardingPointLine = updatedBooking.pickupLocation2
     ? `Boarding Point: ${updatedBooking.pickupLocation2}\n`
     : '';
     const taxiTypeLine = updatedBooking.taxitype
     ? `Taxi Type: ${updatedBooking.taxitype.toUpperCase()}\n`
     : '';
    const scheduledDateStr = updatedBooking.scheduledDate
  ? new Date(updatedBooking.scheduledDate).toLocaleDateString('en-US', {
      weekday: 'long',  // shows: Monday, Tuesday, etc.
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone: 'Asia/Kathmandu' // Optional: adjust for local timezone
    })
  : null;

const date = scheduledDateStr
  ? `Scheduled Date: ${scheduledDateStr}\n`
  : '';
    const userMessage = `Your Ride Request Has Been Updated

Booking Code:${bookingCode}   
Vehicle Type: ${updatedBooking.vehicleType.toUpperCase()} 
Pickup: ${updatedBooking.pickupLocation}
${destinationLine}${boardingPointLine}${taxiTypeLine}${date}Fare: NPR ${updatedBooking.fare}
Office Contact:+9779821066724
  `;
        await safeSendMessage(client, updatedBooking.userPhone, userMessage);
  };
  module.exports.sendUpdateToDriver44 = async function (data) {

    console.log('Data before reading bookingCode:', data);
       console.log(data.bookingCode); // This line throws error if data is undefined

    const driver = await Driver.findOne({ phoneNumber: data.acceptedDriver });
     const destinationLine = data.destinationLocation
     ? `Destination: ${data.destinationLocation}\n`
     : '';
     const boardingPointLine = data.pickupLocation2
     ? `Boarding Point: ${data.pickupLocation2}\n`
     : '';
     const taxiTypeLine =data.taxitype
     ? `Taxi Type: ${data.taxitype.toUpperCase()}\n`
     : '';
     const scheduledDateStr = data.scheduledDate
  ? new Date(data.scheduledDate).toLocaleDateString('en-US', {
      weekday: 'long',  // shows: Monday, Tuesday, etc.
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone: 'Asia/Kathmandu' // Optional: adjust for local timezone
    })
  : null;

  const date = scheduledDateStr
    ? `Scheduled Date: ${scheduledDateStr}\n`
    : '';
     const userMessage = `Your Ride Request Has Been Confirmed!
    
Driver: ${driver.name}
Contact: ${driver.phoneNumber}
Vehicle: ${data.vehicleType.toUpperCase()} (${driver.vehicleNumber})
Pickup: ${data.pickupLocation}
${destinationLine}${boardingPointLine}${taxiTypeLine}${date}Fare: NPR ${data.fare}
Safe travels!
Office Contact:+9779821066724
If you want to cancel ride type C${data.bookingCode} `;
    await safeSendMessage(client,data.userPhone, userMessage);
    
    const driverMessage = `You Have Been Assigned the Ride!

User Phone: ${data.userPhone.replace('@c.us', '')}
Pickup: ${data.pickupLocation}
${destinationLine}${boardingPointLine}${taxiTypeLine}${date}Fare: NPR ${data.fare}
Please contact the user to arrange pickup.
After Ride completion please type:T${data.bookingCode} `;
        await safeSendMessage(client,driver.phoneNumber ,driverMessage);
  };





  module.exports.sendBookingToDriver5 = async function (bookingData) {
    const bookingCode = bookingData.bookingCode;
    const userPhone = bookingData.userPhone;
    const pickupLocation = bookingData.pickupLocation;
    const vehicleType = bookingData.vehicleType;
    const taxitype = bookingData.taxitype;
    const hrs=bookingData.hrs;
    const scheduledDate=bookingData.scheduledDate;
    const fare = bookingData.fare;
    const sourceLine2 = pickupLocation
    ? `Pickup: ${pickupLocation}\n`
    : '';
    const types = taxitype
    ? `Booking Type: ${taxitype.toUpperCase()}\n`
    : '';
    const scheduledDateStr =scheduledDate
    ? new Date(scheduledDate).toLocaleDateString('en-US', {
        weekday: 'long',  // shows: Monday, Tuesday, etc.
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        timeZone: 'Asia/Kathmandu' // Optional: adjust for local timezone
      })
    : null;
  
    const date = scheduledDateStr
    ? `Scheduled Date: ${scheduledDateStr}\n`
    : '';
    const fareline = fare
    ? `Fare: ${fare}\n`
    : '';
    const hrsline = hrs
    ? `Total Hour: ${hrs}\n`
    : '';
    const bookingmessage = `Your Ride Request Information. You'll be notified by admin soon.

Booking Code:${bookingCode}
Vehicle Type: ${vehicleType.toUpperCase()}
${sourceLine2}${types}${hrsline}${date}${fareline}Offie Contact:+9779821066724
To book another ride, type RESET or START OVER.`;
        
    await safeSendMessage(client,userPhone,bookingmessage);
};
module.exports.sendDeletingToDriver5 = async function (bookingData) {
    const bookingCode = bookingData.bookingCode;
    const userPhone=bookingData.userPhone;
    const usermessage=`Your Ride Has Been Cancelled For (Booking Code: ${bookingCode})`
    await safeSendMessage(client, userPhone, usermessage);
};
module.exports.sendBookingUpdateToBot5 = async function ({updatedBooking}) {
    const bookingCode=updatedBooking.bookingCode;
     const taxiTypeLine = updatedBooking.taxitype
     ? `Booking Type: ${updatedBooking.taxitype.toUpperCase()}\n`
     : '';
     const scheduledDateStr =updatedBooking.scheduledDate
     ? new Date(updatedBooking.scheduledDate).toLocaleDateString('en-US', {
         weekday: 'long',  // shows: Monday, Tuesday, etc.
         year: 'numeric',
         month: '2-digit',
         day: '2-digit',
         timeZone: 'Asia/Kathmandu' // Optional: adjust for local timezone
       })
     : null;
   
     const date = scheduledDateStr
     ? `Scheduled Date: ${scheduledDateStr}\n`
     : '';
     const hrs = updatedBooking.hrs
     ? `Total Hour: ${updatedBooking.hrs}\n`
     : '';
     
    const userMessage = `Your Ride Request Has Been Updated

Booking Code:${bookingCode}   
Vehicle Type: ${updatedBooking.vehicleType.toUpperCase()} 
Pickup: ${updatedBooking.pickupLocation}
${taxiTypeLine}${hrs}${date}Fare: NPR ${updatedBooking.fare}
Offie Contact:+9779821066724
  `;
        await safeSendMessage(client, updatedBooking.userPhone, userMessage);
  };
  module.exports.sendUpdateToDriver55 = async function (data) {

    console.log('Data before reading bookingCode:', data);
       console.log(data.bookingCode); // This line throws error if data is undefined

    const driver = await Driver.findOne({ phoneNumber: data.acceptedDriver });
    
     const taxiTypeLine =data.taxitype
     ? `Taxi Type: ${data.taxitype.toUpperCase()}\n`
     : '';
     const scheduledDateStr = data.scheduledDate
     ? new Date(data.scheduledDate).toLocaleDateString('en-US', {
         weekday: 'long',  // shows: Monday, Tuesday, etc.
         year: 'numeric',
         month: '2-digit',
         day: '2-digit',
         timeZone: 'Asia/Kathmandu' // Optional: adjust for local timezone
       })
     : null;
   
     const date = scheduledDateStr
       ? `Scheduled Date: ${scheduledDateStr}\n`
       : '';
     const hrs = data.hrs
     ? `Total Hour: ${data.hrs}\n`
     : '';
     const userMessage = `Your Ride Request Has Been Confirmed!
    
Driver: ${driver.name}
Contact: ${driver.phoneNumber}
Vehicle: ${data.vehicleType.toUpperCase()} (${driver.vehicleNumber})
Pickup: ${data.pickupLocation}
${taxiTypeLine}${hrs}${date}Fare: NPR ${data.fare}
Safe travels!
Offie Contact:+9779821066724
If you want to cancel ride type C${data.bookingCode}  `;
    await safeSendMessage(client,data.userPhone, userMessage);
    
    const driverMessage = `You Have been Assigned The Ride!

User Phone: ${data.userPhone.replace('@c.us', '')}
Pickup: ${data.pickupLocation}
${taxiTypeLine}${hrs}${date}Fare: NPR ${data.fare}
Please contact the user to arrange pickup.
After Ride completion please type:T${data.bookingCode} `;
        await safeSendMessage(client,driver.phoneNumber ,driverMessage);
  };
    
// Initialize the client
module.exports.sendDeletingToDriver3 = async function (bookingData) {
    const { bookingCode, userPhone, acceptedDriver2 } = bookingData;
  
    const userMessage = `Your Ride Has Been Cancelled For (Booking Code: ${bookingCode})`;
    await safeSendMessage(client, userPhone, userMessage);
  
    // ✅ If drivers were assigned, notify each of them too
    if (Array.isArray(acceptedDriver2) && acceptedDriver2.length > 0) {
      const driverMessage = `Your assigned ride (Booking Code: ${bookingCode}) has been cancelled. You are now available for other rides.`;
  
      for (const driverPhone of acceptedDriver2) {
        await safeSendMessage(client, driverPhone, driverMessage);
  
        // Optional: perform more actions, like updating DB, logging, etc.
      }
    } else {
      // ✅ No drivers were assigned, optionally do something or just skip
      console.log(`No assigned drivers to notify for Booking Code: ${bookingCode}`);
    }
  };
  module.exports.sendBookingToDriver3 = async function (bookingData) {
    const bookingCode = bookingData.bookingCode;
    const userPhone = bookingData.userPhone;
    const pickupLocation = bookingData.pickupLocation;
    const destinationLocation = bookingData.destinationLocation;
    const vehicleType = bookingData.vehicleType;
    const taxitype = bookingData.taxitype;
    const noofvehicles=bookingData.noofvehicles;;
    const scheduledDate=bookingData.scheduledDate;
    const sourceLine2 = pickupLocation
    ? `Pickup: ${pickupLocation}\n`
    : '';
    const destinationLine2 = destinationLocation
    ? `Destination: ${pickupLocation}\n`
    : '';
    const types = taxitype
    ? `Booking Type: ${taxitype}\n`
    : '';
    const scheduledDateStr =scheduledDate
    ? new Date(scheduledDate).toLocaleDateString('en-US', {
        weekday: 'long',  // shows: Monday, Tuesday, etc.
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        timeZone: 'Asia/Kathmandu' // Optional: adjust for local timezone
      })
    : null;
  
    const date = scheduledDateStr
    ? `Scheduled Date: ${scheduledDateStr}\n`
    : '';
    const hrsline = noofvehicles
    ? `No Of Vehicles: ${noofvehicles}\n`
    : '';
    const bookingmessage = `Your Ride Request Has Been Processed And Confirmed.

Booking Code:${bookingCode}
Vehicle Type: ${vehicleType.toUpperCase()}
${sourceLine2}${destinationLine2}${types}${hrsline}${date}Office Contact:+9779821066724
To book another ride, type RESET or START OVER.`;
        
    await safeSendMessage(client,userPhone,bookingmessage);
}; 
module.exports.sendBookingUpdateToBot3 = async function ({updatedBooking}) {
    const bookingCode=updatedBooking.bookingCode;
     const taxiTypeLine = updatedBooking.taxitype
     ? `Booking Type: ${updatedBooking.taxitype.toUpperCase()}\n`
     : '';
     const scheduledDateStr =updatedBooking.scheduledDate
     ? new Date(updatedBooking.scheduledDate).toLocaleDateString('en-US', {
         weekday: 'long',  // shows: Monday, Tuesday, etc.
         year: 'numeric',
         month: '2-digit',
         day: '2-digit',
         timeZone: 'Asia/Kathmandu' // Optional: adjust for local timezone
       })
     : null;
   
     const date = scheduledDateStr
     ? `Scheduled Date: ${scheduledDateStr}\n`
     : '';
     const hrs = updatedBooking.noofvehicles
     ? `No Of Vehicles: ${updatedBooking.noofvehicles}\n`
     : '';
    const userMessage = `Your Ride Request Has Been Updated

Booking Code:${bookingCode}   
Vehicle Type: ${updatedBooking.vehicleType.toUpperCase()} 
Pickup: ${updatedBooking.pickupLocation}
Destination:${updatedBooking.destinationLocation}
${taxiTypeLine}${hrs}${date}Office Contact:+9779821066724
  `;
        await safeSendMessage(client, updatedBooking.userPhone, userMessage);
  };

  module.exports.sendUpdateToDriver33= async function (data) {
    const drivers = await Driver.find({ phoneNumber: { $in: data.acceptedDriver2 } });
  
    const taxiTypeLine = data.taxitype ? `Booking Type: ${data.taxitype.toUpperCase()}\n` : '';
    const scheduledDateStr =data.scheduledDate
    ? new Date(data.scheduledDate).toLocaleDateString('en-US', {
        weekday: 'long',  // shows: Monday, Tuesday, etc.
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        timeZone: 'Asia/Kathmandu' // Optional: adjust for local timezone
      })
    : null;
  
    const dateLine = scheduledDateStr
    ? `Scheduled Date: ${scheduledDateStr}\n`
    : '';
    const hrsLine = data.noofvehicles ? `No Of Vehicles: ${data.noofvehicles}\n` : '';
  
    // Build driver lines with numbering and contact
    const driverLines = drivers
      .map((driver, i) => `${i + 1}. ${driver.name} — Contact: ${driver.phoneNumber} (${driver.vehicleNumber})`)
      .join('\n');
  
    const userMessage = `Your Ride Request Has been confirmed!

Pickup: ${data.pickupLocation}
Destination:${data.destinationLocation}
Vehicle: ${data.vehicleType.toUpperCase()}
${taxiTypeLine}${hrsLine}${dateLine}Fare: NPR ${data.fare}
Driver(s) Assigned:
${driverLines}
Office Contact:+9779821066724
Safe travels!
If you want to cancel ride type C${data.bookingCode}`;
  
    await safeSendMessage(client, data.userPhone, userMessage);
  
    // Send message to each driver
    for (const driver of drivers) {
        const taxiTypeLine = data.taxitype ? `Booking Type: ${data.taxitype.toUpperCase()}\n` : '';
        const scheduledDateStr =data.scheduledDate
        ? new Date(data.scheduledDate).toLocaleDateString('en-US', {
            weekday: 'long',  // shows: Monday, Tuesday, etc.
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            timeZone: 'Asia/Kathmandu' // Optional: adjust for local timezone
          })
        : null;
      
        const dateLine = scheduledDateStr
        ? `Scheduled Date: ${scheduledDateStr}\n`
        : '';
        const hrsLine = data.noofvehicles ? `No Of Vehicles: ${data.noofvehicles}\n` : '';
        console.log('fare:', data.fare, 'noofvehicles:', data.noofvehicles);

      const driverMessage = `You Have Been Assigned The Ride!

User Phone: ${data.userPhone.replace('@c.us', '')}
Pickup: ${data.pickupLocation}
Destination:${data.destinationLocation}
${taxiTypeLine}${hrsLine}${dateLine}Fare per Driver: NPR ${(data.fare / data.noofvehicles).toFixed(2)}
Please contact the user to arrange pickup.
After Ride completion please type:T${data.bookingCode}`;
  
      await safeSendMessage(client, driver.phoneNumber, driverMessage);
    }
  };
  
    client.ready=false;
    client.initialize();
