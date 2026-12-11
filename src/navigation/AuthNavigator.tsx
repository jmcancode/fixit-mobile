import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {useColors} from '@/theme';
import {useAuth} from '@/lib/auth';
import {WelcomeScreen} from '@/features/auth/WelcomeScreen';
import {SignInScreen} from '@/features/auth/SignInScreen';
import {SignUpScreen} from '@/features/auth/SignUpScreen';
import {ForgotPasswordScreen} from '@/features/auth/ForgotPasswordScreen';
import {stackHeader} from './navTheme';
import type {AuthStackParamList} from './types';

const Stack = createNativeStackNavigator<AuthStackParamList>();

export function AuthNavigator() {
  // When a guest taps "Sign in" / "Create account", land directly on that
  // screen. This stack remounts on the guest→auth switch, so
  // initialRouteName applies at exactly the right moment.
  const {guestExitScreen} = useAuth();
  const c = useColors();
  return (
    <Stack.Navigator
      initialRouteName={guestExitScreen}
      screenOptions={{...stackHeader(c), headerTitle: ''}}>
      <Stack.Screen
        name='Welcome'
        component={WelcomeScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen name='SignIn' component={SignInScreen} />
      <Stack.Screen name='SignUp' component={SignUpScreen} />
      <Stack.Screen name='ForgotPassword' component={ForgotPasswordScreen} />
    </Stack.Navigator>
  );
}
