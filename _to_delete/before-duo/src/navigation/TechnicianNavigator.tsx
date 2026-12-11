import React from 'react';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import Icon from '@react-native-vector-icons/ionicons';
import {useColors} from '@/theme';
import {TechJobsScreen} from '@/features/technician/TechJobsScreen';
import {TechJobDetailScreen} from '@/features/technician/TechJobDetailScreen';
import {TechCompleteScreen} from '@/features/technician/TechCompleteScreen';
import {AccountScreen} from '@/features/shared/AccountScreen';
import {EditProfileScreen} from '@/features/shared/EditProfileScreen';
import {DeleteAccountScreen} from '@/features/shared/DeleteAccountScreen';
import {stackHeader} from './navTheme';
import type {TechStackParamList, TechTabParamList} from './types';

const Tab = createBottomTabNavigator<TechTabParamList>();
const Stack = createNativeStackNavigator<TechStackParamList>();

function TechTabs() {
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
            name={
              (route.name === 'TechJobs'
                ? focused
                  ? 'hammer'
                  : 'hammer-outline'
                : focused
                ? 'person-circle'
                : 'person-circle-outline') as never
            }
            size={size}
            color={color}
          />
        ),
      })}>
      <Tab.Screen
        name='TechJobs'
        component={TechJobsScreen}
        options={{title: 'Jobs'}}
      />
      <Tab.Screen
        name='TechAccount'
        component={AccountScreen}
        options={{title: 'Account'}}
      />
    </Tab.Navigator>
  );
}

export function TechnicianNavigator() {
  const c = useColors();
  return (
    <Stack.Navigator screenOptions={stackHeader(c)}>
      <Stack.Screen
        name='TechTabs'
        component={TechTabs}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name='TechJobDetail'
        component={TechJobDetailScreen}
        options={{title: 'Job'}}
      />
      <Stack.Screen
        name='TechComplete'
        component={TechCompleteScreen}
        options={{title: 'Visit report'}}
      />
      <Stack.Screen
        name='EditProfile'
        component={EditProfileScreen}
        options={{title: 'Your details'}}
      />
      <Stack.Screen
        name='DeleteAccount'
        component={DeleteAccountScreen}
        options={{title: 'Delete account'}}
      />
    </Stack.Navigator>
  );
}
