import React from 'react';
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import Icon from '@react-native-vector-icons/ionicons';
import {useColors} from '@/theme';
import {AdminTodayScreen} from '@/features/admin/AdminTodayScreen';
import {AdminScheduleScreen} from '@/features/admin/AdminScheduleScreen';
import {AdminFixItScreen} from '@/features/admin/AdminFixItScreen';
import {AdminXtmScreen} from '@/features/admin/AdminXtmScreen';
import {AdminMoreScreen} from '@/features/admin/AdminMoreScreen';
import {AdminRequestScreen} from '@/features/admin/AdminRequestScreen';
import {AdminMemberScreen} from '@/features/admin/AdminMemberScreen';
import {AdminQuoteScreen} from '@/features/admin/AdminQuoteScreen';
import {AdminDocumentScreen} from '@/features/admin/AdminDocumentScreen';
import {AdminNewDocumentScreen} from '@/features/admin/AdminNewDocumentScreen';
import {AdminThreadScreen} from '@/features/admin/AdminThreadScreen';
import {AdminActivityScreen} from '@/features/admin/AdminActivityScreen';
import {AdminOutreachScreen} from '@/features/admin/AdminOutreachScreen';
import {EditProfileScreen} from '@/features/shared/EditProfileScreen';
import {useLayout} from '@/lib/layout';
import {stackHeader, tabBar} from './navTheme';
import {AppTabBar} from './AppTabBar';
import {TabBarScrollProvider} from './tabBarScroll';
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

const renderTabBar = (props: BottomTabBarProps) => <AppTabBar {...props} />;

function AdminTabs() {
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
    </TabBarScrollProvider>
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
        name='AdminMember'
        component={AdminMemberScreen}
        options={{title: 'Member'}}
      />
      <Stack.Screen
        name='AdminQuote'
        component={AdminQuoteScreen}
        options={{title: 'Quote request'}}
      />
      <Stack.Screen
        name='AdminDocument'
        component={AdminDocumentScreen}
        options={({route}) => ({
          title: route.params.kind === 'quote' ? 'Quote' : 'Invoice',
        })}
      />
      <Stack.Screen
        name='AdminNewDocument'
        component={AdminNewDocumentScreen}
        options={({route}) => ({
          title: route.params.kind === 'quote' ? 'New quote' : 'New invoice',
        })}
      />
      <Stack.Screen
        name='AdminThread'
        component={AdminThreadScreen}
        options={({route}) => ({title: route.params.name ?? 'Message'})}
      />
      <Stack.Screen
        name='AdminOutreach'
        component={AdminOutreachScreen}
        options={{title: 'Outreach'}}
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
