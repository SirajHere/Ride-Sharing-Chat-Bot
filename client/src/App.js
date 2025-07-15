import React from 'react';
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import DashboardLayout from './components/DashboardLayout';
import Dashboard from './pages/Dashboard';
import RoutesPage from './pages/RoutesPage';
import RoutesPage2 from './pages/RoutesPage2';
import Drivers from './pages/Drivers';
import Bookings from './pages/Bookings1';
import Bookings2 from './pages/Bookings2';
import Bookings3 from './pages/Bookings3';
import Bookings4 from './pages/Bookings4';
import Bookings5 from './pages/Bookings5';
import Settings from './pages/Settings';

function App() {
  return (
    <Router>
      <DashboardLayout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/routes" element={<RoutesPage />} />
          <Route path="/routes2" element={<RoutesPage2 />} />
          <Route path="/drivers" element={<Drivers />} />
          <Route path="/bookings" element={<Bookings />} />
          <Route path="/bookings2" element={<Bookings2 />} />
          <Route path="/bookings3" element={<Bookings3 />} />
          <Route path="/bookings4" element={<Bookings4/>} />
          <Route path="/bookings5" element={<Bookings5/>} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </DashboardLayout>
    </Router>
  );
}

export default App;
