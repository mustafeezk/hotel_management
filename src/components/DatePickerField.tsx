
import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  StyleSheet,
} from 'react-native';

import { Calendar } from 'react-native-calendars';

interface Props {
  label: string;
  value: string;
  minDate?: string;
  bookings?: Array<{
    check_in_date: string;
    check_in_time: string;
    check_out_date: string;
    check_out_time: string;
  }>;
  onChange: (date: string) => void;
}

const getDateStatus = (
  date: string,
  bookings: NonNullable<Props['bookings']>,
) => {
  const dayStart = `${date} 00:00:00`;
  const nextDate = new Date(`${date}T00:00:00Z`);
  nextDate.setUTCDate(nextDate.getUTCDate() + 1);
  const nextDay = nextDate.toISOString().slice(0, 10);
  const dayEnd = `${nextDay} 00:00:00`;
  const overlapping = bookings.filter((booking) =>
    `${booking.check_in_date} ${booking.check_in_time}` < dayEnd &&
    `${booking.check_out_date} ${booking.check_out_time}` > dayStart
  );

  if (overlapping.some((booking) =>
    `${booking.check_in_date} ${booking.check_in_time}` <= dayStart &&
    `${booking.check_out_date} ${booking.check_out_time}` >= dayEnd
  )) return 'booked';

  if (overlapping.some((booking) => booking.check_out_date === date)) return 'checkout';
  if (overlapping.length > 0) return 'booked';
  return null;
};

const getToday = () => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
};

const DatePickerField = ({
  label,
  value,
  minDate,
  bookings = [],
  onChange,
}: Props) => {
  const [visible, setVisible] = useState(false);

  const minimumDate = minDate || getToday();

  const displayDate = value
    ? value.split('-').reverse().join('/')
    : 'Select date';

  const markedDates = bookings.reduce<Record<string, object>>((marks, booking) => {
    const start = new Date(`${booking.check_in_date}T00:00:00Z`);
    const checkout = new Date(`${booking.check_out_date}T00:00:00Z`);
    for (const day = new Date(start); day <= checkout; day.setUTCDate(day.getUTCDate() + 1)) {
      const date = day.toISOString().slice(0, 10);
      const status = getDateStatus(date, bookings);
      const fullyBooked = bookings.some((item) =>
        date >= item.check_in_date && date < item.check_out_date
      );
      if (!status && !fullyBooked) continue;
      const current = marks[date] as { dots?: Array<{ key: string; color: string }>; selected?: boolean; selectedColor?: string } | undefined;
      const color = status === 'checkout' ? '#EAB308' : '#DC2626';
      marks[date] = {
        ...(current || {}),
        ...(status ? { dots: [{ key: status, color }] } : {}),
        ...(fullyBooked ? { disabled: true, disableTouchEvent: true } : {}),
      };
    }
    return marks;
  }, {});
  if (value) {
    const current = markedDates[value] as { dots?: Array<{ key: string; color: string }> } | undefined;
    markedDates[value] = {
      ...(current || {}),
      selected: true,
      selectedColor: '#2563EB',
    };
  }

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>

      <Pressable
        style={styles.dateInput}
        onPress={() => setVisible(true)}
      >
        <Text style={styles.dateText}>{displayDate}</Text>
        <Text style={styles.calendarIcon}>CAL</Text>
      </Pressable>

      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={() => setVisible(false)}
      >
        <View style={styles.modalBackground}>
          <View style={styles.calendarContainer}>
            <Calendar
              minDate={minimumDate}
              current={minimumDate}
              enableSwipeMonths
              markingType="multi-dot"
              markedDates={markedDates}
              onDayPress={(day) => {
                if (bookings.some((booking) =>
                  day.dateString >= booking.check_in_date &&
                  day.dateString < booking.check_out_date
                )) return;
                onChange(day.dateString);
                setVisible(false);
              }}
            />

            {bookings.length > 0 && (
              <View style={styles.legend}>
                <Text style={styles.legendItem}>🔴 Booked</Text>
                <Text style={styles.legendItem}>🟡 Checkout</Text>
              </View>
            )}

            <Pressable
              style={styles.closeButton}
              onPress={() => setVisible(false)}
            >
              <Text style={styles.closeText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { marginTop: 12 },
  label: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 7,
    color: '#475569',
  },
  dateInput: {
    borderWidth: 1,
    borderColor: '#D8E0EA',
    borderRadius: 11,
    padding: 13,
    backgroundColor: '#FBFCFE',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateText: {
    fontSize: 15,
    color: '#172B4D',
    fontWeight: '600',
  },
  calendarIcon: { color: '#2563EB', fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  modalBackground: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 15,
  },
  calendarContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 12,
  },
  closeButton: {
    padding: 12,
    alignItems: 'center',
  },
  closeText: {
    color: '#2563EB',
    fontWeight: 'bold',
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 18,
    paddingVertical: 8,
  },
  legendItem: {
    fontSize: 12,
    color: '#444444',
  },
});

export default DatePickerField;
