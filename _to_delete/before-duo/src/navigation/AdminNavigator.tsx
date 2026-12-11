import React from 'react';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import Icon from '@react-native-vector-icons/ionicons';
import {useColors} from '@/theme';
import {AdminTodayScreen} from '@/features/admin/AdminTodayScreen';
import {AdminScheduleScreen} from '@/features/admin/AdminScheduleScreen';
import {AdminFixItScreen} from '@/features/admin/AdminFixItScreen';
import {AdminXtmScreen} from '@/features/admin/AdminXtmScreen';
import {AdminMoreScreen} from '@/features/admin/AdminMoreScreen';
import {AdminRequestScreen} from '@/features/admin/AdminRequestScreen';
import {AdminQuoteScreen} from '@/features/admin/AdminQuoteScreen';
import {AdminThreadScreen} from '@/features/admin/AdminThreadScreen';
import {AdminActivityScreen} from '@/features/admin/AdminActivityScreen';
import {EditProfileScreen} from '@/features/shared/EditProfileScreen';
import {stackHeader} from './navTheme';
import type {AdminStackParamList, AdminTabParamList} from './types';

const Tab = createBottomTabNavigator<AdminTabParamList>();
const Stack = createNativeStackNavigator<AdminStackParamList>();

const ICONS: Record<keyof AdminTabParamList, string> = {
  AdminToday: 'today',
  AdminSchedule: 'calendar',
  AdminFixIt: 'construct',
  AdminXtm: 'business',
  AdminMore: 'ellipsis-horizontal-circle',
};

function AdminTabs() {
  const c = useColors();
  return (
    <Tab.Navigator
      screenOptions={({route}) => ({
        headerShown: false,
        tabBarActiveTintColor: c.brandInk,
        tabBarInactiveTintColor: c.textMuted,
        tabBarStyle: {backgroundColor: c.surface, borderTopColor: c.border},
        tabBarIcon: ({focused, color, size}) => (
          <Icon
            name={`${ICONS[route.name]}${focused ? '' : '-outline'}` as never}
            size={size}
            color={color}
          />
        ),
      })}>
      <Tab.Screen
        name='AdminToday'
        component={AdminTodayScreen}
        options={{title: 'Today'}}
      />
      <Tab.Screen
        name='AdminSchedule'
        component={AdminScheduleScreen}
        options={{title: 'Schedule'}}
      />
      <Tab.Screen
        name='AdminFixIt'
        component={AdminFixItScreen}
        options={{title: 'Fix It'}}
      />
      <Tab.Screen
        name='AdminXtm'
        component={AdminXtmScreen}
        options={{title: 'XTM'}}
      />
      <Tab.Screen
        name='AdminMore'
        component={AdminMoreScreen}
        options={{title: 'More'}}
      />
    </Tab.Navigator>
  );
}

/**
 * Admin mode: the owner's view of both businesses. Reached from Account,
 * "Open the app as: Admin", for accounts with the admin claim.
 */
export function AdminNavigator() {
  const c = useColors();
  return (
    <Stack.Navigator screenOptions={stackHeader(c)}>
      <Stack.Screen
        name='AdminTabs'
        component={AdminTabs}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name='AdminRequest'
        component={AdminRequestScreen}
        options={{title: 'Request'}}
      />
      <Stack.Screen
        name='AdminQuote'
        component={AdminQuoteScreen}
        options={{title: 'Quote request'}}
      />
      <Stack.Screen
        name='AdminThread'
        component={AdminThreadScreen}
        options={({route}) => ({title: route.params.name ?? 'Message'})}
      />
      <Stack.Screen
        name='AdminActivity'
        component={AdminActivityScreen}
        options={{title: 'Admin activity'}}
      />
      <Stack.Screen
        name='EditProfile'
        component={EditProfileScreen}
        options={{title: 'Your details'}}
      />
    </Stack.Navigator>
  );
}
