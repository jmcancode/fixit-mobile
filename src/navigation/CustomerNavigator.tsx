import React from 'react';
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import Icon from '@react-native-vector-icons/ionicons';
import {useColors} from '@/theme';
import {HomeScreen} from '@/features/customer/HomeScreen';
import {HomeCheckScreen} from '@/features/customer/HomeCheckScreen';
import {AgreementScreen} from '@/features/customer/AgreementScreen';
import {SignScreen} from '@/features/customer/SignScreen';
import {RequestsScreen} from '@/features/customer/RequestsScreen';
import {PlansScreen} from '@/features/customer/PlansScreen';
import {NewRequestScreen} from '@/features/customer/NewRequestScreen';
import {RequestDetailScreen} from '@/features/customer/RequestDetailScreen';
import {HomeDetailsScreen} from '@/features/customer/HomeDetailsScreen';
import {NotificationsScreen} from '@/features/customer/NotificationsScreen';
import {ProjectScreen} from '@/features/customer/ProjectScreen';
import {ThreadScreen} from '@/features/customer/ThreadScreen';
import {AccountScreen} from '@/features/shared/AccountScreen';
import {EditProfileScreen} from '@/features/shared/EditProfileScreen';
import {DeleteAccountScreen} from '@/features/shared/DeleteAccountScreen';
import {useLayout} from '@/lib/layout';
import {stackHeader, tabBar} from './navTheme';
import {AppTabBar} from './AppTabBar';
import {TabBarScrollProvider} from './tabBarScroll';
import type {CustomerStackParamList, CustomerTabParamList} from './types';

const Tab = createBottomTabNavigator<CustomerTabParamList>();
const Stack = createNativeStackNavigator<CustomerStackParamList>();

const TAB_ICON: Record<keyof CustomerTabParamList, [string, string]> = {
  Home: ['home', 'home-outline'],
  Requests: ['construct', 'construct-outline'],
  Plans: ['pricetags', 'pricetags-outline'],
  Account: ['person-circle', 'person-circle-outline'],
};

const renderTabBar = (props: BottomTabBarProps) => <AppTabBar {...props} />;

function CustomerTabs() {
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
              name={TAB_ICON[route.name][focused ? 0 : 1] as never}
              size={size}
              color={color}
            />
          ),
        })}>
        <Tab.Screen name='Home' component={HomeScreen} />
        <Tab.Screen name='Requests' component={RequestsScreen} />
        <Tab.Screen name='Plans' component={PlansScreen} />
        <Tab.Screen name='Account' component={AccountScreen} />
      </Tab.Navigator>
    </TabBarScrollProvider>
  );
}

export function CustomerNavigator() {
  const c = useColors();
  return (
    <Stack.Navigator screenOptions={stackHeader(c)}>
      <Stack.Screen
        name='CustomerTabs'
        component={CustomerTabs}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name='NewRequest'
        component={NewRequestScreen}
        options={{title: 'Request a fix'}}
      />
      <Stack.Screen
        name='HomeCheck'
        component={HomeCheckScreen}
        options={{title: 'Home check'}}
      />
      <Stack.Screen
        name='Agreement'
        component={AgreementScreen}
        options={({route}) => ({
          title:
            route.params.mode === 'view'
              ? 'Signed agreement'
              : 'Plan agreement',
        })}
      />
      <Stack.Screen
        name='Sign'
        component={SignScreen}
        // A swipe back mid-signature would lose it.
        options={{title: 'Sign', gestureEnabled: false}}
      />
      <Stack.Screen
        name='RequestDetail'
        component={RequestDetailScreen}
        options={{title: 'Visit'}}
      />
      <Stack.Screen
        name='Project'
        component={ProjectScreen}
        options={{title: 'Project'}}
      />
      <Stack.Screen
        name='Thread'
        component={ThreadScreen}
        options={{title: 'Message'}}
      />
      <Stack.Screen
        name='Notifications'
        component={NotificationsScreen}
        options={{title: 'Notifications'}}
      />
      <Stack.Screen
        name='EditProfile'
        component={EditProfileScreen}
        options={{title: 'Your details'}}
      />
      <Stack.Screen
        name='HomeDetails'
        component={HomeDetailsScreen}
        options={{title: 'Your home'}}
      />
      <Stack.Screen
        name='DeleteAccount'
        component={DeleteAccountScreen}
        options={{title: 'Delete account'}}
      />
    </Stack.Navigator>
  );
}
