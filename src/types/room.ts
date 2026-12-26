export type RoomStatus = 'available' | 'occupied' | 'maintenance';

export interface RoomBooking {
  booking_id: number;
  guest_name: string;
  phone_number: string;
  check_in_date: string;
  check_in_time: string;
  check_out_date: string;
  check_out_time: string;
  number_of_guests: number;
  total_amount: number | string;
  amount_paid: number | string;
  remaining_balance?: number | string;
  booking_status: 'confirmed' | 'checked_in';
  customer_document_id?: number | null;
}

export interface Room {
  room_id: number;
  room_number: number;
  floor_number: number;
  maintenance_status: 'active' | 'maintenance';
  bookings: RoomBooking[];
}

export interface RoomBookingDetails {
  guestName: string;
  phoneNumber: string;
  checkIn: string;
  checkInTime: string;
  checkOut: string;
  checkOutTime: string;
  numberOfGuests: string;
  amountToPay: string;
  initialAmountPaid: string;
  initialPaymentMethod: 'cash' | 'upi' | 'card' | 'bank_transfer' | 'other';
  purpose: string;
  customerDocuments: { uri: string; name: string; size: number; type: 'image/jpeg' }[];
}

export type PaymentMethod = 'cash' | 'upi' | 'card' | 'bank_transfer';

export interface BookingPayment {
  payment_id: number;
  amount_paid: number | string;
  payment_method: PaymentMethod | 'other';
  transaction_reference: string | null;
  payment_date: string;
}

export interface BookingPaymentSummary {
  bookingId: number;
  totalAmount: number;
  amountPaid: number;
  remainingBalance: number;
  payments: BookingPayment[];
}

export interface NewBookingPayment {
  amount: string;
  paymentMethod: PaymentMethod;
  transactionReference: string;
}

export interface DashboardSummary {
  availableRoomCount: number;
  pendingPaymentCount: number;
  totalPendingAmount: number;
}
