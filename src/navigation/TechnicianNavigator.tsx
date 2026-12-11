import React from 'react';
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import Icon from '@react-native-vector-icons/ionicons';
import {useColors} from '@/theme';
import {TechJobsScreen} from '@/features/technician/TechJobsScreen';
import {TechJobDetailScreen} from '@/features/technician/TechJobDetailScreen';
import {TechCompleteScreen} from '@/features/technician/TechCompleteScreen';
import {AccountScreen} from '@/features/shared/AccountScreen';
import {EditProfileScreen} from '@/features/shared/EditProfileScreen';
import {DeleteAccountScreen} from '@/features/shared/DeleteAccountScreen';
import {useLayout} from '@/lib/layout';
import {stackHeader, tabBar} from './navTheme';
import {AppTabBar} from './AppTabBar';
import {TabBarScrollProvider} from './tabBarScroll';
import type {TechStackParamList, TechTabParamList} from './types';

const Tab = createBottomTabNavigator<TechTabParamList>();
const Stack = createNativeStackNavigator<TechStackParamList>();

const renderTabBar = (props: BottomTabBarProps) => <AppTabBar {...props} />;

function TechTabs() {
  const c = useColors();
  const {wide} = useLayout();
  return (
    <TabBarScrollProvider>
      <Tab.Navigator
        tabBar={renderTabBar}
        screenOptions={({route}) => ({
          ...tabBar(c, wide),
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
    </TabBarScrollProvider>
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
