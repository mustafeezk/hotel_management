import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';

import styles from '../../CSS/DashBoardStyles';
import { useAuth } from '../../context/AuthContext';
import { fetchDashboardSummary } from '../../services/roomApi';
import type { DashboardSummary } from '../../types/room';

const Dashboard: React.FC = () => {
  const { manager, signOut } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async (pullToRefresh = false) => {
    if (pullToRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError('');
    try {
      const data = await fetchDashboardSummary();
      setSummary(data);
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadDashboard();
    }, [loadDashboard])
  );

  const formatCurrency = (amount: number) =>
    `\u20B9${Number(amount || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void loadDashboard(true)}
          tintColor="#2563EB"
          colors={['#2563EB']}
        />
      }
    >
      <View style={styles.headingRow}>
        <View style={styles.headingCopy}>
          <Text style={styles.heading}>Good day</Text>
          <Text style={styles.subtitle}>Welcome, {manager?.name}. Your hotel at a glance.</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={() => void signOut()} style={styles.logoutButton}>
          <Text style={styles.logoutText}>Log out</Text>
        </Pressable>
      </View>

      {loading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color="#2563EB" />
          <Text style={styles.loadingText}>Loading dashboard...</Text>
        </View>
      )}

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {summary ? (
        <>
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>Available rooms</Text>
              <View style={[styles.iconBadge, { backgroundColor: '#DCFCE7' }]}><Text style={[styles.iconText, { color: '#16A34A' }]}>{'\u2713'}</Text></View>
            </View>
            <Text style={styles.cardValue}>{summary.availableRoomCount.toLocaleString('en-IN')}</Text>
            <Text style={styles.cardTitle}>Ready for your next guest</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>Pending payments</Text>
              <View style={[styles.iconBadge, { backgroundColor: '#EFF6FF' }]}><Text style={[styles.iconText, { color: '#3B82F6' }]}>{'\u20B9'}</Text></View>
            </View>
            <Text style={styles.cardValue}>{summary.pendingPaymentCount.toLocaleString('en-IN')}</Text>
            <Text style={styles.metricLabel}>Total amount to collect</Text>
            <Text style={styles.amountValue}>{formatCurrency(summary.totalPendingAmount)}</Text>
          </View>
        </>
      ) : null}

      {error && !summary ? (
        <Pressable style={styles.retryButton} onPress={() => void loadDashboard()}>
          <Text style={styles.retryButtonText}>Try again</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
};

export default Dashboard;
