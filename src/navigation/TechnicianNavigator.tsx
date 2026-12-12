import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {useColors} from '@/theme';
import {TechJobsScreen} from '@/features/technician/TechJobsScreen';
import {TechJobDetailScreen} from '@/features/technician/TechJobDetailScreen';
import {TechStartScreen} from '@/features/technician/TechStartScreen';
import {TechCompleteScreen} from '@/features/technician/TechCompleteScreen';
import {TechDocumentScreen} from '@/features/technician/TechDocumentScreen';
import {AccountScreen} from '@/features/shared/AccountScreen';
import {EditProfileScreen} from '@/features/shared/EditProfileScreen';
import {DeleteAccountScreen} from '@/features/shared/DeleteAccountScreen';
import {stackHeader} from './navTheme';
import {AppTabs, type TabSpec} from './AppTabs';
import type {TechStackParamList, TechTabParamList} from './types';

const Stack = createNativeStackNavigator<TechStackParamList>();

const TABS: TabSpec<TechTabParamList>[] = [
  {
    name: 'TechJobs',
    component: TechJobsScreen,
    title: 'Jobs',
    icon: ['hammer', 'hammer-outline'],
    symbol: ['hammer.fill', 'hammer'],
  },
  {
    name: 'TechAccount',
    component: AccountScreen,
    title: 'Account',
    icon: ['person-circle', 'person-circle-outline'],
    symbol: ['person.crop.circle.fill', 'person.crop.circle'],
  },
];

function TechTabs() {
  return <AppTabs tabs={TABS} />;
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
        name='TechStart'
        component={TechStartScreen}
        options={{title: 'Start the visit'}}
      />
      <Stack.Screen
        name='TechComplete'
        component={TechCompleteScreen}
        options={{title: 'Finish the report'}}
      />
      <Stack.Screen
        name='TechDocument'
        component={TechDocumentScreen}
        options={({route}) => ({
          title: route.params.kind === 'quote' ? 'Quote' : 'Invoice',
        })}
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
