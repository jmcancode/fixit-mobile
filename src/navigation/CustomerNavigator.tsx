import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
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
import {stackHeader} from './navTheme';
import {AppTabs, type TabSpec} from './AppTabs';
import type {CustomerStackParamList, CustomerTabParamList} from './types';

const Stack = createNativeStackNavigator<CustomerStackParamList>();

const TABS: TabSpec<CustomerTabParamList>[] = [
  {
    name: 'Home',
    component: HomeScreen,
    icon: ['home', 'home-outline'],
    symbol: ['house.fill', 'house'],
  },
  {
    name: 'Requests',
    component: RequestsScreen,
    icon: ['construct', 'construct-outline'],
    symbol: ['wrench.and.screwdriver.fill', 'wrench.and.screwdriver'],
  },
  {
    name: 'Plans',
    component: PlansScreen,
    icon: ['pricetags', 'pricetags-outline'],
    symbol: ['tag.fill', 'tag'],
  },
  {
    name: 'Account',
    component: AccountScreen,
    icon: ['person-circle', 'person-circle-outline'],
    symbol: ['person.crop.circle.fill', 'person.crop.circle'],
  },
];

function CustomerTabs() {
  return <AppTabs tabs={TABS} />;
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
