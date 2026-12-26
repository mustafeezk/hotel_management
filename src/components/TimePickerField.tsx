import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

type BookingTime = {
  check_in_date: string;
  check_in_time: string;
  check_out_date: string;
  check_out_time: string;
};

interface Props {
  label: string;
  date: string;
  value: string;
  bookings: BookingTime[];
  onChange: (time: string) => void;
}

const hours = ['12', ...Array.from({ length: 11 }, (_, index) => String(index + 1))];
const minutes = ['00', '15', '30', '45'];
const periods = ['AM', 'PM'] as const;
const rowHeight = 38;

const to24Hour = (hour: string, minute: string, period: string) =>
  `${String((Number(hour) % 12) + (period === 'PM' ? 12 : 0)).padStart(2, '0')}:${minute}`;

const toPickerParts = (value: string) => {
  const [rawHour = '09', minute = '00'] = value.split(':');
  const numericHour = Number(rawHour);
  return {
    hour: String(numericHour % 12 || 12),
    minute: minutes.includes(minute.slice(0, 2)) ? minute.slice(0, 2) : '00',
    period: numericHour >= 12 ? 'PM' as const : 'AM' as const,
  };
};

const isDateFullyBlocked = (date: string, bookings: BookingTime[]) =>
  bookings.some((booking) => date >= booking.check_in_date && date < booking.check_out_date);

const isTimeAvailable = (date: string, time: string, bookings: BookingTime[]) => {
  if (!date || isDateFullyBlocked(date, bookings)) return false;
  const candidate = `${date} ${time}:00`;
  return !bookings.some((booking) => {
    if (date === booking.check_out_date && time < booking.check_out_time.slice(0, 5)) return true;
    const start = `${booking.check_in_date} ${booking.check_in_time}`;
    const end = `${booking.check_out_date} ${booking.check_out_time}`;
    return start <= candidate && candidate < end;
  });
};

const TimePickerField = ({ label, date, value, bookings, onChange }: Props) => {
  const [visible, setVisible] = useState(false);
  const parts = toPickerParts(value || '09:00');
  const [hour, setHour] = useState(parts.hour);
  const [minute, setMinute] = useState(parts.minute);
  const [period, setPeriod] = useState<'AM' | 'PM'>(parts.period);
  const hourList = useRef<any>(null);
  const minuteList = useRef<any>(null);
  const allTimes = useMemo(() => periods.flatMap((ampm) =>
    hours.flatMap((itemHour) => minutes.map((itemMinute) => ({
      hour: itemHour,
      minute: itemMinute,
      period: ampm,
      value: to24Hour(itemHour, itemMinute, ampm),
    }))),
  ).sort((first, second) => first.value.localeCompare(second.value)), []);
  const availableTimes = allTimes.filter((time) => isTimeAvailable(date, time.value, bookings));
  const isDisabled = !date || availableTimes.length === 0;

  useEffect(() => {
    if (!date) return;
    const valueIsAvailable = value && isTimeAvailable(date, value, bookings);
    if (valueIsAvailable) return;
    onChange(availableTimes[0]?.value || '');
  }, [date, bookings, value, availableTimes, onChange]);

  const openPicker = () => {
    if (isDisabled) return;
    const current = toPickerParts(value || '09:00');
    const selectedIsAvailable = isTimeAvailable(date, to24Hour(current.hour, current.minute, current.period), bookings);
    const initial = selectedIsAvailable
      ? current
      : toPickerParts(availableTimes[0].value);
    setHour(initial.hour);
    setMinute(initial.minute);
    setPeriod(initial.period);
    if (!selectedIsAvailable) onChange(availableTimes[0].value);
    setVisible(true);
    requestAnimationFrame(() => {
      hourList.current?.scrollTo({ y: Math.max(0, hours.indexOf(initial.hour) * rowHeight), animated: false });
      minuteList.current?.scrollTo({ y: Math.max(0, minutes.indexOf(initial.minute) * rowHeight), animated: false });
    });
  };

  const choose = (nextHour: string, nextMinute: string, nextPeriod: 'AM' | 'PM') => {
    if (!isTimeAvailable(date, to24Hour(nextHour, nextMinute, nextPeriod), bookings)) return;
    setHour(nextHour);
    setMinute(nextMinute);
    setPeriod(nextPeriod);
    onChange(to24Hour(nextHour, nextMinute, nextPeriod));
  };

  const availableForPeriod = (candidate: 'AM' | 'PM') =>
    availableTimes.some((time) => time.period === candidate);

  const availableHours = (candidatePeriod: 'AM' | 'PM') => hours.filter((itemHour) =>
    minutes.some((itemMinute) => isTimeAvailable(date, to24Hour(itemHour, itemMinute, candidatePeriod), bookings))
  );

  const availableMinutes = minutes.filter((itemMinute) =>
    isTimeAvailable(date, to24Hour(hour, itemMinute, period), bookings)
  );

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <Pressable style={[styles.field, isDisabled && styles.fieldDisabled]} onPress={openPicker} disabled={isDisabled}>
        <Text style={[styles.fieldText, isDisabled && styles.disabledText]}>
          {value ? `${toPickerParts(value).hour}:${value.slice(3, 5)} ${toPickerParts(value).period}` : (date ? 'Choose a time' : 'Select a date first')}
        </Text>
        <Text style={styles.fieldHint}>{isDisabled && date ? 'No available times' : 'Select time'}</Text>
      </Pressable>

      <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
        <View style={styles.backdrop}>
          <View style={styles.modal}>
            <Text style={styles.title}>{label}</Text>
            <Text style={styles.subtitle}>{date ? date.split('-').reverse().join('/') : ''}</Text>
            <View style={styles.columns}>
              <View style={styles.column}>
                <Text style={styles.columnLabel}>Hour</Text>
                <ScrollView ref={hourList} style={styles.scroll} showsVerticalScrollIndicator>
                  {hours.map((item) => {
                    const enabled = availableHours(period).includes(item);
                    return <Pressable key={item} disabled={!enabled} onPress={() => {
                      const compatibleMinute = minutes.find((candidate) =>
                        isTimeAvailable(date, to24Hour(item, candidate, period), bookings));
                      if (compatibleMinute) choose(item, compatibleMinute, period);
                    }} style={[styles.option, item === hour && styles.selectedOption]}>
                      <Text style={[styles.optionText, !enabled && styles.disabledText, item === hour && styles.selectedText]}>{item}</Text>
                    </Pressable>;
                  })}
                </ScrollView>
              </View>
              <View style={styles.column}>
                <Text style={styles.columnLabel}>Minute</Text>
                <ScrollView ref={minuteList} style={styles.scroll} showsVerticalScrollIndicator>
                  {minutes.map((item) => {
                    const enabled = availableMinutes.includes(item);
                    return <Pressable key={item} disabled={!enabled} onPress={() => choose(hour, item, period)} style={[styles.option, item === minute && styles.selectedOption]}>
                      <Text style={[styles.optionText, !enabled && styles.disabledText, item === minute && styles.selectedText]}>{item}</Text>
                    </Pressable>;
                  })}
                </ScrollView>
              </View>
              <View style={styles.periodColumn}>
                <Text style={styles.columnLabel}>Period</Text>
                {periods.map((item) => {
                  const enabled = availableForPeriod(item);
                  return <Pressable key={item} disabled={!enabled} onPress={() => {
                    const compatibleHour = hours.find((candidateHour) => minutes.some((candidateMinute) =>
                      isTimeAvailable(date, to24Hour(candidateHour, candidateMinute, item), bookings)));
                    const compatibleMinute = compatibleHour && minutes.find((candidateMinute) =>
                      isTimeAvailable(date, to24Hour(compatibleHour, candidateMinute, item), bookings));
                    if (compatibleHour && compatibleMinute) choose(compatibleHour, compatibleMinute, item);
                  }} style={[styles.option, item === period && styles.selectedOption]}>
                    <Text style={[styles.optionText, !enabled && styles.disabledText, item === period && styles.selectedText]}>{item}</Text>
                  </Pressable>;
                })}
              </View>
            </View>
            <Text style={styles.earliest}>Earliest available: {toPickerParts(availableTimes[0]?.value || '00:00').hour}:{availableTimes[0]?.value.slice(3, 5) || '--'} {toPickerParts(availableTimes[0]?.value || '00:00').period}</Text>
            <Pressable style={styles.done} onPress={() => setVisible(false)}><Text style={styles.doneText}>Done</Text></Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { marginTop: 12 },
  label: { fontSize: 14, fontWeight: '700', marginBottom: 7, color: '#475569' },
  field: { borderWidth: 1, borderColor: '#D8E0EA', backgroundColor: '#FBFCFE', borderRadius: 11, padding: 13, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  fieldDisabled: { backgroundColor: '#F1F5F9' },
  fieldText: { color: '#172B4D', fontSize: 15, fontWeight: '600' },
  fieldHint: { color: '#64748B', fontSize: 12 },
  disabledText: { color: '#AAA' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 },
  modal: { backgroundColor: '#FFF', borderRadius: 18, padding: 18 },
  title: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  subtitle: { fontSize: 13, color: '#666', textAlign: 'center', marginTop: 4 },
  columns: { flexDirection: 'row', gap: 10, marginTop: 18 },
  column: { flex: 1 },
  periodColumn: { width: 62 },
  columnLabel: { textAlign: 'center', color: '#666', marginBottom: 6, fontSize: 12 },
  scroll: { height: 190, borderRadius: 8, backgroundColor: '#F7F7F7' },
  option: { height: rowHeight, alignItems: 'center', justifyContent: 'center', borderRadius: 6 },
  selectedOption: { backgroundColor: '#DBEAFE' },
  optionText: { fontSize: 16, color: '#222' },
  selectedText: { color: '#1D4ED8', fontWeight: '700' },
  earliest: { textAlign: 'center', color: '#555', fontSize: 13, marginTop: 14 },
  done: { alignItems: 'center', padding: 12, marginTop: 8 },
  doneText: { color: '#172B4D', fontWeight: '700' },
});

export default TimePickerField;
