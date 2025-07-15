import React from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
} from '@mui/material';

const getStatusChipColor = (status) => {
  switch (status.toLowerCase()) {
    case 'in progress':
      return 'primary';
    case 'pending':
      return 'warning';
    case 'completed':
      return 'success';
    default:
      return 'default';
  }
};

function RecentRoutesTable({ routes }) {
  return (
    <TableContainer component={Paper}>
      <Table sx={{ minWidth: 650 }} aria-label="recent routes table">
        <TableHead>
          <TableRow>
            <TableCell>Route</TableCell>
            <TableCell>Status</TableCell>
            <TableCell>Fare</TableCell>
            <TableCell>Time</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {routes.map((row) => (
            <TableRow
              key={row.id}
              sx={{ '&:last-child td, &:last-child th': { border: 0 } }}
            >
              <TableCell component="th" scope="row">
                {row.route}
              </TableCell>
              <TableCell>
                <Chip label={row.status} color={getStatusChipColor(row.status)} size="small" />
              </TableCell>
              <TableCell>{row.fare.replace('$', 'NPR ')}</TableCell>
              <TableCell>{row.time}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

export default RecentRoutesTable; 