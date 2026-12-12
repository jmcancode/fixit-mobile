import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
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
import {stackHeader} from './navTheme';
import {AppTabs, type TabSpec} from './AppTabs';
import type {AdminStackParamList, AdminTabParamList} from './types';

const Stack = createNativeStackNavigator<AdminStackParamList>();

const TABS: TabSpec<AdminTabParamList>[] = [
  {
    name: 'AdminToday',
    component: AdminTodayScreen,
    title: 'Today',
    icon: ['today', 'today-outline'],
    symbol: ['sun.max.fill', 'sun.max'],
  },
  {
    name: 'AdminSchedule',
    component: AdminScheduleScreen,
    title: 'Schedule',
    icon: ['calendar', 'calendar-outline'],
    symbol: ['calendar', 'calendar'],
  },
  {
    name: 'AdminFixIt',
    component: AdminFixItScreen,
    title: 'Fix It',
    icon: ['construct', 'construct-outline'],
    symbol: ['wrench.and.screwdriver.fill', 'wrench.and.screwdriver'],
  },
  {
    name: 'AdminXtm',
    component: AdminXtmScreen,
    title: 'XTM',
    icon: ['business', 'business-outline'],
    symbol: ['building.2.fill', 'building.2'],
  },
  {
    name: 'AdminMore',
    component: AdminMoreScreen,
    title: 'More',
    icon: ['ellipsis-horizontal-circle', 'ellipsis-horizontal-circle-outline'],
    symbol: ['ellipsis.circle.fill', 'ellipsis.circle'],
  },
];

function AdminTabs() {
  return <AppTabs tabs={TABS} />;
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
