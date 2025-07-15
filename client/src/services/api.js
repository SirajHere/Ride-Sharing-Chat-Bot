import axios from 'axios';

const API = axios.create({
  baseURL: 'http://localhost:4000/api',
});

// Dashboard
export const getDashboardSummary = () => API.get('/dashboard');

// Routes CRUD
export const getAllRoutes = () => API.get('/routes');
export const getRouteById = (id) => API.get(`/routes/${id}`);
export const createRoute = (routeData) => API.post('/routes', routeData);
export const updateRoute = (id, routeData) => API.put(`/routes/${id}`, routeData);
export const deleteRoute = (id) => API.delete(`/routes/${id}`);

//Routes2 CURD
export const getAllRoutes22 = () => API.get('/routes2');
export const getRouteById22 = (id) => API.get(`/routes2/${id}`);
export const createRoute22 = (routeData) => API.post('/routes2', routeData);
export const updateRoute22 = (id, routeData) => API.put(`/routes2/${id}`, routeData);
export const deleteRoute22 = (id) => API.delete(`/routes2/${id}`);

// Drivers CRUD
export const getAllDrivers = () => API.get('/drivers');
export const getDriverById = (id) => API.get(`/drivers/${id}`);
export const createDriver = (driverData) => API.post('/drivers', driverData);
export const updateDriver = (id, driverData) => API.put(`/drivers/${id}`, driverData);
export const deleteDriver = (id) => API.delete(`/drivers/${id}`);

// Bookings CRUD
export const getAllBookings = () => API.get('/bookings');
export const getAllRoutes2 = () => API.get('/routes');
export const getAllDrivers2 = () => API.get('/drivers');
export const getBookingById = (id) => API.get(`/bookings/${id}`);
export const createBooking = (bookingData) => API.post('/bookings', bookingData);
export const updateBooking = (id, bookingData) => API.put(`/bookings/${id}`, bookingData);
export const deleteBooking = (id) => API.delete(`/bookings/${id}`); 

export const getAllBookings2 = () => API.get('/bookings2');
export const getAllRoutes3= () => API.get('/routes2');
export const getAllDrivers3 = () => API.get('/drivers');
export const getBookingById2 = (id) => API.get(`/bookings2/${id}`);
export const createBooking2 = (bookingData) => API.post('/bookings2', bookingData);
export const updateBooking2 = (id, bookingData) => API.put(`/bookings2/${id}`, bookingData);
export const deleteBooking2= (id) => API.delete(`/bookings2/${id}`); 

export const getAllBookings3= () => API.get('/bookings3');
export const getAllDrivers4 = () => API.get('/drivers');
export const getAllRoutes4= () => API.get('/routes');
export const getBookingById3 = (id) => API.get(`/bookings3/${id}`);
export const createBooking3 = (bookingData) => API.post('/bookings3', bookingData);
export const updateBooking3 = (id, bookingData) => API.put(`/bookings3/${id}`, bookingData);
export const updateBooking33 = (id, bookingData) => API.put(`/bookings3/assign-driver/${id}`, bookingData);
export const deleteBooking3 = (id) => API.delete(`/bookings3/${id}`); 

export const getAllBookings4= () => API.get('/bookings4');
export const getAllDrivers5 = () => API.get('/drivers');
export const getAllRoutes5= () => API.get('/routes');
export const getBookingById4 = (id) => API.get(`/bookings4/${id}`);
export const createBooking4 = (bookingData) => API.post('/bookings4', bookingData);
export const updateBooking4 = (id, bookingData) => API.put(`/bookings4/${id}`, bookingData);
export const updateBooking44 = (id, bookingData) => API.put(`/bookings4/assign-driver/${id}`, bookingData);
export const deleteBooking4 = (id) => API.delete(`/bookings4/${id}`); 



export const getAllBookings5= () => API.get('/bookings5');
export const getAllDrivers6 = () => API.get('/drivers');
export const getAllRoutes6= () => API.get('/routes2');
export const getBookingById5 = (id) => API.get(`/bookings5/${id}`);
export const createBooking5 = (bookingData) => API.post('/bookings5', bookingData);
export const updateBooking5 = (id, bookingData) => API.put(`/bookings5/${id}`, bookingData);
export const deleteBooking5 = (id) => API.delete(`/bookings5/${id}`); 
export const updateBooking55 = (id, bookingData) => API.put(`/bookings5/assign-driver/${id}`, bookingData);
