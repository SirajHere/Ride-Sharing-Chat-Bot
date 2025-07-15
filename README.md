# WhatsApp RideShare Bot

A WhatsApp bot for handling ride booking requests through WhatsApp messages.

## Features

- WhatsApp-based ride booking system
- Session management for user conversations
- MongoDB integration for storing booking requests
- Simple and intuitive conversation flow

## Prerequisites

- Node.js (v14 or higher)
- MongoDB Atlas account (connection string provided)
- WhatsApp account for the bot

## Setup

1. Install dependencies:
```bash
npm install
```

2. Start the bot:
```bash
npm start
```

3. Scan the QR code that appears in the terminal with WhatsApp on your phone:
   - Open WhatsApp
   - Go to Settings > Linked Devices
   - Click "Link a Device"
   - Scan the QR code shown in the terminal

## Bot Flow

1. User sends any message to the bot number (+9779742909700)
2. Bot asks for pickup location
3. User provides pickup location
4. Bot asks for destination location
5. User provides destination location
6. Bot confirms booking and notifies that admin will contact shortly

## Development

For development with auto-reload:
```bash
npm run dev
```

## Notes

- The bot uses whatsapp-web.js for WhatsApp integration
- Sessions expire after 1 hour of inactivity
- All booking requests are stored in MongoDB
- Admin needs to manually handle fare calculation and driver assignment 