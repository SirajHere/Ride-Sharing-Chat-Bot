const express = require('express');
const cors = require('cors');
const http = require('http'); // Add this
const { Server } = require('socket.io'); // Add this
require('dotenv').config();
const connectDB = require('./db');

const dashboardRoutes = require('./routes/dashboardRoutes');
const routeRoutes = require('./routes/routeRoutes');
const routeRoutes2 = require('./routes/routeRoutes2');
const driverRoutes = require('./routes/driverRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const bookingRoutes2 = require('./routes/bookingRoutes2');
const bookingRoutes3 = require('./routes/bookingRoutes3');
const bookingRoutes4 = require('./routes/bookingRoutes4');
const bookingRoutes5 = require('./routes/bookingRoutes5');

const app = express();
const PORT = process.env.PORT || 4000;

connectDB();

// CORS setup for your React app
app.use(cors({
  origin: 'http://localhost:3000',
  methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
  credentials: true,
}));

app.use(express.json());

app.use('/api/dashboard', dashboardRoutes);
app.use('/api/routes', routeRoutes);
app.use('/api/routes2', routeRoutes2);
app.use('/api/drivers', driverRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/bookings2', bookingRoutes2);
app.use('/api/bookings3', bookingRoutes3);
app.use('/api/bookings4', bookingRoutes4);
app.use('/api/bookings5', bookingRoutes5);

app.get('/', (req, res) => {
  res.send('API is running...');
});

// Create HTTP server wrapping Express app
const server = http.createServer(app);

// Create Socket.IO server
const io = new Server(server, {
  cors: {
    origin: 'http://localhost:3000', // your React app origin
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// Listen for socket connections
io.on('connection', (socket) => {
  console.log('New client connected:', socket.id);

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// New POST API route for bot to notify new booking
app.post('/api/notify-new-booking', (req, res) => {
  const newBooking = req.body;
  
  // Emit 'newBooking' event to all connected clients
  io.emit('newBooking', newBooking);

  console.log('Broadcasted new booking:', newBooking.bookingId);

  res.status(200).json({ message: 'Notification broadcasted to clients' });
});
// Notify clients about booking update
app.post('/api/notify-booking-updated', (req, res) => {
  const updatedBooking = req.body;

  // Broadcast update event to all clients
  io.emit('bookingUpdated', updatedBooking);

  console.log('Broadcasted booking update:', updatedBooking.bookingId);

  res.status(200).json({ message: 'Booking update broadcasted' });
});

// Use server.listen instead of app.listen to support socket.io
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
