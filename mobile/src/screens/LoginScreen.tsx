
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { authApi } from '../services/auth';
import { VI } from '../../../lang/vi';
// import AsyncStorage from '@react-native-async-storage/async-storage'; // Uncomment khi chạy thật

export default function LoginScreen({ navigation }: any) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert(VI.common.appName, VI.validation.required);
      return;
    }

    setLoading(true);
    try {
      const result = await authApi.login(email, password);

      if (result.success) {
        // Lưu token
        // await AsyncStorage.setItem('userToken', result.data.access_token);
        // await AsyncStorage.setItem('userData', JSON.stringify(result.data.user));
        Alert.alert(VI.common.appName, VI.auth.loginSuccess);
        // navigation.replace('Home');
      } else {
        // Xử lý lỗi Gatekeeper (403)
        if (result.status === 403) {
             Alert.alert(VI.auth.waitingApproval, VI.auth.accountLocked);
        } else {
             Alert.alert(VI.common.appName, VI.auth.loginFailed);
        }
      }
    } catch (error) {
      Alert.alert(VI.common.appName, VI.common.unknown);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50 justify-center px-6">
      <View className="items-center mb-10">
        <View className="w-20 h-20 bg-blue-600 rounded-full items-center justify-center mb-4 shadow-lg">
          <Text className="text-white text-3xl font-bold">BF</Text>
        </View>
        <Text className="text-3xl font-bold text-gray-800">{VI.common.appName}</Text>
        <Text className="text-gray-500 mt-2">{VI.common.login}</Text>
      </View>

      <View className="space-y-4">
        <TextInput
          className="bg-white p-4 rounded-xl border border-gray-200 text-gray-800"
          placeholder={VI.auth.emailPlaceholder}
          placeholderTextColor="#9CA3AF"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        
        <TextInput
          className="bg-white p-4 rounded-xl border border-gray-200 text-gray-800"
          placeholder={VI.auth.passwordPlaceholder}
          placeholderTextColor="#9CA3AF"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />

        <TouchableOpacity
          className={`bg-blue-600 p-4 rounded-xl shadow-md ${loading ? 'opacity-70' : ''}`}
          onPress={handleLogin}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text className="text-white text-center font-bold text-lg">{VI.common.login}</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity 
          className="bg-white border border-gray-300 p-4 rounded-xl mt-2 flex-row justify-center items-center"
          onPress={() => console.log('Google Login Mock')}
        >
          <Text className="text-gray-700 font-medium">Google Login (Demo)</Text>
        </TouchableOpacity>
      </View>

      <View className="mt-8 flex-row justify-center">
        <Text className="text-gray-500">{VI.auth.needAccount} </Text>
        <TouchableOpacity onPress={() => navigation.navigate('Register')}>
          <Text className="text-blue-600 font-bold">Đăng ký ngay</Text>
        </TouchableOpacity>
      </View>
      
      <View className="mt-10 items-center">
         <Text className="text-xs text-gray-400">Admin Demo: admin / Hung@2409</Text>
      </View>
    </SafeAreaView>
  );
}
