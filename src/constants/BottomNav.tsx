import React from 'react';
import { Image, View } from 'react-native';
import { Tabs } from 'expo-router';

import styles from '../CSS/BottomNavStyles';

const BottomNav = () => (
  <Tabs
    screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: '#2563EB',
      tabBarInactiveTintColor: '#94A3B8',
      tabBarHideOnKeyboard: true,
      tabBarStyle: styles.bar,
      tabBarItemStyle: styles.item,
      tabBarLabelStyle: styles.label,
    }}
  >
    <Tabs.Screen
      name="DashBoard"
      options={{
        title: 'Home',
        tabBarIcon: ({ color, focused }) => (
          <View style={[styles.iconSlot, focused && styles.activeIconSlot]}>
            <Image
              source={require('../../assets/images/tabIcons/home.png')}
              style={[styles.icon, { tintColor: color }]}
            />
          </View>
        ),
      }}
    />
    <Tabs.Screen
      name="Floor"
      options={{
        title: 'Floors',
        tabBarIcon: ({ color, focused }) => (
          <View style={[styles.iconSlot, focused && styles.activeIconSlot]}>
            <Image
              source={require('../../assets/images/tabIcons/explore.png')}
              style={[styles.icon, { tintColor: color }]}
            />
          </View>
        ),
      }}
    />
  </Tabs>
);

export default BottomNav;
