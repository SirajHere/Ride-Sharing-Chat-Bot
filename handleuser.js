async function handleUserCompletionConfirmation(message) {
    try {
        const userPhone = message.from;  
        const userText = message.body.trim().toUpperCase();

        // Find the pending booking for this user
        const bookingRequest = await BookingRequest.findOne({
            userPhone,
            status: 'COMPLETION_PENDING'
        });

        if (!bookingRequest) {
            await message.reply("You don't have any pending ride completion to confirm.");
            return true; // Handled (even if no booking)
        }

        // Parse confirmation and rating separately
        const confirmed = userText.includes('YES') || userText.includes('REACHED');
        const notYet = userText.includes('NO') || userText.includes('NOT');

        const validRatings = ['GOOD', 'VERY GOOD', 'EXCELLENT'];
        let rating = null;
        for (const r of validRatings) {
            if (userText.includes(r)) {
                rating = r;
                break;
            }
        }

        let replied = false;

        if (confirmed) {
            bookingRequest.status = 'COMPLETED';

            // Make driver available
            await Driver.updateOne(
                { phoneNumber: bookingRequest.acceptedDriver },
                { $set: { isAvailable: true } }
            );

            await message.reply('Thank you for confirming. We’re glad you arrived safely!');
            replied = true;

            // Notify driver
            await safeSendMessage(client, bookingRequest.acceptedDriver, 'User confirmed ride completion. You are now available for new rides.');
        } else if (notYet) {
            bookingRequest.status = 'ASSIGNED'; // revert
            await message.reply('Okay, we’ll wait until you confirm. Let us know once you’ve reached.');
            replied = true;
        }

        if (rating) {
            bookingRequest.rating = rating;
            if (!replied) {
                await message.reply(`Thanks for rating the driver as ${rating}!`);
                replied = true;
            }
        }

        // Save updates once
        await bookingRequest.save();

        return true; // handled
    } catch (error) {
        console.error('Error in handleUserCompletionConfirmation:', error);
        await message.reply("Sorry, something went wrong while processing your confirmation.");
        return true; // handled, even on error
    }
}
