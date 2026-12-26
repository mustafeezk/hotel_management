import type { Room, RoomStatus } from '../types/room';

export const getLocalDate = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

export const getLocalTime = () => {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
};

export const formatTimeInput = (value: string) => {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2
    ? `${digits.slice(0, 2)}:${digits.slice(2)}`
    : digits;
};

export const getBookingAtSelectedSlot = (room: Room, selectedSlot: string) =>
  room.bookings.find((booking) => {
    const bookingStart = `${booking.check_in_date} ${booking.check_in_time}`;
    const bookingEnd = `${booking.check_out_date} ${booking.check_out_time}`;
    return bookingStart <= selectedSlot && selectedSlot < bookingEnd;
  });

export const getBookingOnSelectedDate = (room: Room, selectedDate: string) =>
  room.bookings.find((booking) =>
    booking.check_in_date <= selectedDate && selectedDate <= booking.check_out_date
  );

export const getRoomStatus = (room: Room, selectedSlot: string): RoomStatus => {
  if (room.maintenance_status === 'maintenance') return 'maintenance';
  return getBookingAtSelectedSlot(room, selectedSlot) ? 'occupied' : 'available';
};

export const formatDate = (value: string) => value.split('-').reverse().join('/');

export const formatTime = (value: string) => {
  const [hourText, minute] = value.split(':');
  const hour = Number(hourText);
  return `${hour % 12 || 12}:${minute} ${hour >= 12 ? 'PM' : 'AM'}`;
};

export const formatCurrency = (value: number | string) =>
  `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
