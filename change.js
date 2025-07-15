async function handleDriverResponse(message) {
    try {
        const driverPhone = message.from;
        const trimmedBody = message.body.trim().toUpperCase();

        if (trimmedBody !== 'ACCEPT') {
            await message.reply('To confirm a ride, please reply with *ACCEPT*.');
            return;
        }

        // Find the most recent pending booking where the driver was notified
        const bookingRequest = await BookingRequest.findOne({
            status: 'PENDING',
            notifiedDrivers: driverPhone
        }).sort({ createdAt: -1 }); // Optional: prioritize recent ones

        if (!bookingRequest) {
            await message.reply('No pending bookings found for you or the ride is no longer available.');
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

        // Update booking request with accepted driver
        bookingRequest.acceptedDriver = driverPhone;
        bookingRequest.status = 'ASSIGNED';
        await bookingRequest.save();

        // Update driver availability
        driver.isAvailable = false;
        await driver.save();

        // Notify the user
        const userMessage = `Your ride has been confirmed!
Driver: ${driver.name}
Contact: ${driver.phoneNumber}
Vehicle: ${driver.vehicleType.toUpperCase()} (${driver.vehicleNumber})
Pickup: ${bookingRequest.pickupLocation}
Destination: ${bookingRequest.destinationLocation}
Fare: NPR ${bookingRequest.fare}

Safe travels!`;
        await safeSendMessage(client, bookingRequest.userPhone, userMessage);

        // Notify the driver
        const driverMessage = `You have been assigned the ride!
User Phone: ${bookingRequest.userPhone}
Pickup: ${bookingRequest.pickupLocation}
Destination: ${bookingRequest.destinationLocation}
Fare: NPR ${bookingRequest.fare}

Please contact the user to arrange pickup.`;
        await message.reply(driverMessage);

        // Notify other drivers
        const otherDrivers = bookingRequest.notifiedDrivers.filter(phone => phone !== driverPhone);
        const takenMessage = `This ride has already been assigned to another driver.`;
        for (const phone of otherDrivers) {
            await safeSendMessage(client, phone, takenMessage);
        }

    } catch (error) {
        console.error('Error handling driver response:', error);
        await message.reply('Sorry, there was an error processing your response. Please try again.');
    }
}
async function handleDriverResponse(message) {
    try {
        const [_, bookingId] = message.body.toUpperCase().split('ACCEPT ');
        const driverPhone = message.from;

        // Find the booking request
        const bookingRequest = await BookingRequest.findOne({
            bookingId,
            status: 'PENDING',
            notifiedDrivers: driverPhone
        });

        if (!bookingRequest) {
            await message.reply('Invalid booking ID or this booking is no longer available.');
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

        // Update booking request with accepted driver
        bookingRequest.acceptedDriver = driverPhone;
        bookingRequest.status = 'ASSIGNED';
        await bookingRequest.save();

        // Update driver availability
        driver.isAvailable = false;
        await driver.save();

        // Notify the user
        const userMessage = `Your ride has been confirmed!
Driver: ${driver.name}
Contact: ${driver.phoneNumber}
Vehicle: ${driver.vehicleType.toUpperCase()} (${driver.vehicleNumber})
Pickup: ${bookingRequest.pickupLocation}
Destination: ${bookingRequest.destinationLocation}
Fare: NPR ${bookingRequest.fare}

Safe travels!`;
        await safeSendMessage(client, bookingRequest.userPhone, userMessage);

        // Notify the driver
        const driverMessage = `You have been assigned the ride!
User Phone: ${bookingRequest.userPhone}
Pickup: ${bookingRequest.pickupLocation}
Destination: ${bookingRequest.destinationLocation}
Fare: NPR ${bookingRequest.fare}

Please contact the user to arrange pickup.`;
        await message.reply(driverMessage);

        // Notify other drivers that the ride is taken
        const otherDrivers = bookingRequest.notifiedDrivers.filter(phone => phone !== driverPhone);
        const takenMessage = `This ride has been assigned to another driver.`;
        for (const phone of otherDrivers) {
            await safeSendMessage(client, phone, takenMessage);
        }

    } catch (error) {
        console.error('Error handling driver response:', error);
        await message.reply('Sorry, there was an error processing your response. Please try again.');
    }
}
