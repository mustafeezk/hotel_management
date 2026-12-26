import type {
  BookingPaymentSummary,
  DashboardSummary,
  NewBookingPayment,
  Room,
  RoomBookingDetails,
} from '../types/room';
import { Platform } from 'react-native';
import { API_BASE_URL } from './authApi';
import { notifyAuthExpired } from './authEvents';
import { getStoredAuthToken } from './authStorage';

const authenticatedFetch = async (url: string, options: RequestInit = {}) => {
  const token = await getStoredAuthToken();
  if (!token) {
    notifyAuthExpired();
    throw new Error('Your session has expired. Please sign in again.');
  }

  const response = await fetch(url, {
    ...options,
    headers: {
      ...((options.headers || {}) as Record<string, string>),
      Authorization: `Bearer ${token}`,
    },
  });
  if (response.status === 401) notifyAuthExpired();
  return response;
};

export const fetchDashboardSummary = async (): Promise<DashboardSummary> => {
  const response = await authenticatedFetch(`${API_BASE_URL}/api/dashboard/summary`);
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.message || `Failed to load dashboard summary (HTTP ${response.status})`);
  }
  return result as DashboardSummary;
};

export const fetchRooms = async (): Promise<Room[]> => {
  const response = await authenticatedFetch(`${API_BASE_URL}/api/rooms`);
  if (!response.ok) {
    throw new Error('Failed to load rooms');
  }
  return response.json();
};

export const createRoomBooking = async (roomNumber: number | null, details: RoomBookingDetails) => {
    const form = new FormData();
    form.append('roomNumber', String(roomNumber ?? ''));
    const { customerDocuments, ...bookingDetails } = details;
    Object.entries(bookingDetails).forEach(([key, value]) => form.append(key, String(value)));
    for (const customerDocument of customerDocuments) {
      if (Platform.OS === 'web') {
        const imageBlob = await fetch(customerDocument.uri).then((response) => response.blob());
        form.append('customerDocuments', imageBlob, customerDocument.name);
      } else {
        form.append('customerDocuments', {
          uri: customerDocument.uri,
          name: customerDocument.name,
          type: customerDocument.type,
        } as unknown as Blob);
      }
    }
    return authenticatedFetch(`${API_BASE_URL}/api/bookings`, {
      method: 'POST',
      body: form,
    });
};

export const fetchCustomerDocuments = async (bookingId: number): Promise<{ documentId: number }[]> => {
  const response = await authenticatedFetch(`${API_BASE_URL}/api/bookings/${bookingId}/documents`);
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message || 'Unable to load customer documents');
  return result.documents;
};

export const getCustomerDocumentImageSource = async (bookingId: number, documentId: number) => {
  const url = `${API_BASE_URL}/api/bookings/${bookingId}/documents/${documentId}`;
  if (Platform.OS === 'web') {
    const response = await authenticatedFetch(url);
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new Error(result.message || 'Unable to load customer document');
    }
    return { uri: URL.createObjectURL(await response.blob()) };
  }
  const token = await getStoredAuthToken();
  if (!token) {
    notifyAuthExpired();
    throw new Error('Your session has expired. Please sign in again.');
  }
  return {
    uri: url,
    headers: { Authorization: `Bearer ${token}` },
  };
};

export const cancelRoomBooking = async (bookingId: number): Promise<void> => {
  const response = await authenticatedFetch(`${API_BASE_URL}/api/bookings/${bookingId}/cancel`, {
    method: 'PATCH',
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.message || `Failed to cancel booking (HTTP ${response.status})`);
  }
};

export const deleteRoomBooking = async (bookingId: number): Promise<{ cleanupPending: boolean }> => {
  const response = await authenticatedFetch(`${API_BASE_URL}/api/bookings/${bookingId}`, {
    method: 'DELETE',
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.message || `Failed to delete booking (HTTP ${response.status})`);
  }
  return { cleanupPending: Boolean(result.cleanupPending) };
};

export const fetchBookingPayments = async (bookingId: number): Promise<BookingPaymentSummary> => {
  const response = await authenticatedFetch(`${API_BASE_URL}/api/bookings/${bookingId}/payments`);
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.message || 'Failed to load payment history');
  }
  return result;
};

export const addBookingPayment = async (bookingId: number, payment: NewBookingPayment): Promise<BookingPaymentSummary> => {
  const response = await authenticatedFetch(`${API_BASE_URL}/api/bookings/${bookingId}/payments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payment),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.message || 'Failed to record payment');
  }
  return result;
};
