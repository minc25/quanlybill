
import { Platform } from 'react-native';

// Dùng IP máy local hoặc biến môi trường. Với Android Emulator là 10.0.2.2
const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000';

export const authApi = {
  login: async (email: string, password: string) => {
    const response = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    
    const data = await response.json();
    
    if (!response.ok) {
        // Trả về object lỗi chứa status để UI xử lý
        return { 
            success: false, 
            status: response.status, 
            message: data.message || 'Login failed' 
        };
    }
    
    return { success: true, data };
  },

  register: async (email: string, password: string, fullName: string) => {
    const response = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, fullName }),
    });

    const data = await response.json();

    if (!response.ok) {
      return { success: false, message: data.message || 'Register failed' };
    }

    return { success: true, data };
  }
};
