import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, TextInput, ScrollView } from 'react-native';

import styles from '../../CSS/floorStyles';
import DatePickerField from '../../components/DatePickerField';
import RoomBookingForm from '../../components/RoomBookingForm';
import RoomDetailsModal from '../../components/RoomDetailsModal';
import { addBookingPayment, cancelRoomBooking, createRoomBooking, deleteRoomBooking, fetchBookingPayments, fetchRooms } from '../../services/roomApi';
import type { BookingPaymentSummary, NewBookingPayment, Room, RoomBooking, RoomBookingDetails } from '../../types/room';
import {
  formatTimeInput,
  getBookingAtSelectedSlot,
  getLocalDate,
  getLocalTime,
  getRoomStatus,
} from '../../utils/floor';

const Floor = () => {
  const [selectedFloor, setSelectedFloor] = useState('First Floor');
  const [selectedRoom, setSelectedRoom] = useState<number | null>(null);
  const [roomInfo, setRoomInfo] = useState<{ room: Room; booking?: RoomBooking } | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [selectedDate, setSelectedDate] = useState(getLocalDate);
  const [selectedTime, setSelectedTime] = useState(getLocalTime);
  const [followsClock, setFollowsClock] = useState(true);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [roomsError, setRoomsError] = useState('');
  const [paymentSummary, setPaymentSummary] = useState<BookingPaymentSummary | null>(null);
  const [paymentHistoryLoading, setPaymentHistoryLoading] = useState(false);
  const [paymentHistoryError, setPaymentHistoryError] = useState('');

  const loadRooms = useCallback(async () => {
    try {
      setRoomsError('');
      const data = await fetchRooms();
      setRooms(data);
    } catch (error) {
      console.error('Room availability error:', error);
      setRoomsError('Unable to load rooms. Check that the server is running.');
    } finally {
      setLoadingRooms(false);
    }
  }, []);

  useEffect(() => {
    const initialLoad = setTimeout(() => void loadRooms(), 0);
    return () => clearTimeout(initialLoad);
  }, [loadRooms]);

  useEffect(() => {
    const refreshInterval = setInterval(() => void loadRooms(), 30_000);
    return () => clearInterval(refreshInterval);
  }, [loadRooms]);

  useEffect(() => {
    const clockInterval = setInterval(() => {
      if (followsClock) {
        setSelectedDate(getLocalDate());
        setSelectedTime(getLocalTime());
      }
    }, 10_000);
    return () => clearInterval(clockInterval);
  }, [followsClock]);

  const activeBookingId = roomInfo?.booking?.booking_id;
  useEffect(() => {
    let isCurrent = true;
    if (!activeBookingId) {
      void Promise.resolve().then(() => {
        if (!isCurrent) return;
        setPaymentSummary(null);
        setPaymentHistoryError('');
        setPaymentHistoryLoading(false);
      });
      return () => {
        isCurrent = false;
      };
    }

    void Promise.resolve()
      .then(() => {
        if (!isCurrent) return null;
        setPaymentSummary(null);
        setPaymentHistoryLoading(true);
        setPaymentHistoryError('');
        return fetchBookingPayments(activeBookingId);
      })
      .then((summary) => {
        if (isCurrent && summary) setPaymentSummary(summary);
      })
      .catch((error: unknown) => {
        if (!isCurrent) return;
        setPaymentHistoryError(error instanceof Error ? error.message : 'Failed to load payment history');
      })
      .finally(() => {
        if (isCurrent) setPaymentHistoryLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [activeBookingId]);

  const selectedFloorNumber = ['First Floor', 'Second Floor', 'Third Floor']
    .indexOf(selectedFloor) + 1;
  const slotTime = selectedTime.length === 5 ? `${selectedTime}:00` : selectedTime;
  const isSelectedTimeValid = /^([01]\d|2[0-3]):[0-5]\d$/.test(selectedTime);
  const selectedSlot = `${selectedDate} ${slotTime}`;
  const floorRooms = rooms.filter((room) => room.floor_number === selectedFloorNumber);

  const handleBooking = async (details: RoomBookingDetails) => {
    try {
      const response = await createRoomBooking(selectedRoom, details);
      const result = await response.json();

      if (!response.ok) {
        await loadRooms();
        throw new Error(result.message || 'Booking failed');
      }

      alert('Booking created successfully!');
      setSelectedRoom(null);
      await loadRooms();
    } catch (error) {
      console.error('API Error:', error);
      throw error instanceof Error ? error : new Error('Unable to connect to the server');
    }
  };

  const handleAddPayment = async (payment: NewBookingPayment) => {
    if (!activeBookingId) throw new Error('No booking is selected');
    try {
      const summary = await addBookingPayment(activeBookingId, payment);
      setPaymentSummary(summary);
      await loadRooms();
      alert('Payment recorded successfully');
    } catch (error) {
      console.error('Payment API error:', error);
      throw error;
    }
  };

  const handleCancelBooking = async (bookingId: number) => {
    try {
      await cancelRoomBooking(bookingId);
      await loadRooms();
      setRoomInfo(null);
      setPaymentSummary(null);
    } catch (error) {
      console.error('Booking cancellation error:', error);
      throw error;
    }
  };

  const handleDeleteBooking = async (bookingId: number) => {
    try {
      const result = await deleteRoomBooking(bookingId);
      await loadRooms();
      setRoomInfo(null);
      setPaymentSummary(null);
      alert(result.cleanupPending
        ? 'Booking deleted. Document file cleanup is queued and will retry automatically.'
        : 'Booking and its documents deleted successfully.');
    } catch (error) {
      console.error('Booking deletion error:', error);
      throw error;
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Hotel Floor</Text>
      <Text style={styles.subtitle}>Room availability and reservations</Text>

      <View style={styles.dropdownContainer}>
        <Text style={styles.dropdownLabel}>Select Floor</Text>
        <View style={styles.floorSelector}>
          {['First Floor', 'Second Floor', 'Third Floor'].map((floor, index) => (
            <Pressable key={floor} onPress={() => setSelectedFloor(floor)} style={[styles.floorOption, selectedFloor === floor && styles.floorOptionSelected]}>
              <Text style={[styles.floorOptionText, selectedFloor === floor && styles.floorOptionTextSelected]}>{index + 1} Floor</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.availabilityControls}>
        <DatePickerField
          label="Check availability for date"
          value={selectedDate}
          onChange={(date) => {
            setSelectedDate(date);
            setFollowsClock(false);
          }}
        />
        <Text style={styles.availabilityLabel}>Time (24-hour)</Text>
        <TextInput
          style={styles.availabilityTimeInput}
          value={selectedTime}
          onChangeText={(value) => {
            setSelectedTime(formatTimeInput(value));
            setFollowsClock(false);
          }}
          placeholder="HH:MM"
          keyboardType="number-pad"
          maxLength={5}
        />
        <Pressable
          style={styles.currentTimeButton}
          onPress={() => {
            setSelectedDate(getLocalDate());
            setSelectedTime(getLocalTime());
            setFollowsClock(true);
          }}
        >
          <Text style={styles.currentTimeButtonText}>Use current date and time</Text>
        </Pressable>
      </View>

      {loadingRooms ? (
        <Text style={styles.loadingText}>Loading rooms...</Text>
      ) : roomsError ? (
        <Text style={styles.errorText}>{roomsError}</Text>
      ) : !isSelectedTimeValid ? (
        <Text style={styles.errorText}>Enter a valid time in 24-hour HH:MM format.</Text>
      ) : (
        <>
        <View style={styles.roomContainer}>
          {floorRooms.length === 0 ? <Text style={styles.emptyText}>No rooms are listed on this floor.</Text> : null}
          {floorRooms.map((room) => {
            const status = getRoomStatus(room, selectedSlot);
            const statusTextStyle = status === 'available'
              ? styles.statusAvailable
              : status === 'occupied' ? styles.statusOccupied : styles.statusMaintenance;
            return (
              <Pressable
                key={room.room_id}
                android_ripple={status === 'available' ? { color: '#BBF7D0' } : undefined}
                onPress={() => {
                  if (status === 'maintenance') {
                    setRoomInfo({ room });
                  } else if (status === 'occupied') {
                    setRoomInfo({
                      room,
                      booking: getBookingAtSelectedSlot(room, selectedSlot),
                    });
                  } else {
                    setSelectedRoom(room.room_number);
                  }
                }}
                style={({ pressed }) => [styles.room, styles[status], pressed && status === 'available' && { opacity: 0.78, transform: [{ scale: 0.98 }] }]}
              >
                <Text style={styles.roomText}>Room {room.room_number}</Text>
                <Text style={[styles.statusText, statusTextStyle]}>
                  {status === 'occupied' ? 'BOOKED AT SELECTED TIME' : status.toUpperCase()}
                </Text>
                <Text style={styles.roomHint}>{status === 'available' ? 'Tap to book' : 'Tap for details'}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.legend}>
          {[['#16A34A', 'Available'], ['#DC2626', 'Booked'], ['#EA580C', 'Maintenance']].map(([color, label]) => (
            <View key={label} style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: color }]} /><Text style={styles.legendText}>{label}</Text></View>
          ))}
        </View>
        </>
      )}

      <RoomBookingForm
        visible={selectedRoom !== null}
        roomId={selectedRoom}
        bookings={rooms.find((room) => room.room_number === selectedRoom)?.bookings || []}
        onClose={() => setSelectedRoom(null)}
        onSubmit={handleBooking}
      />

      <RoomDetailsModal
        roomInfo={roomInfo}
        paymentSummary={paymentSummary}
        paymentHistoryLoading={paymentHistoryLoading}
        paymentHistoryError={paymentHistoryError}
        onClose={() => setRoomInfo(null)}
        onCancelBooking={handleCancelBooking}
        onDeleteBooking={handleDeleteBooking}
        onBookFutureDates={(roomNumber) => {
          setSelectedRoom(roomNumber);
          setRoomInfo(null);
        }}
        onAddPayment={handleAddPayment}
      />
    </ScrollView>
  );
};

export default Floor;
