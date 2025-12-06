
import { Bill, BillStatus, BillResponse } from '../../../types';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform, Alert } from 'react-native';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000';

export interface CreateBillPayload {
  carrierName: string;
  packageCount: number;
  note?: string;
  imageUrls: string[]; 
}

export interface BillFilterParams {
  search?: string;
  status?: BillStatus;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

const MOCK_DATA_POOL: Bill[] = Array.from({ length: 50 }).map((_, i) => {
  const carriers = ['Giao Hàng Tiết Kiệm', 'Viettel Post', 'J&T Express', 'Ninja Van', 'GrabExpress'];
  const statuses: BillStatus[] = ['PENDING_PRODUCTION', 'DELIVERING', 'PARTIAL_DELIVERY', 'COMPLETED'];
  const mockImages = [
    'https://images.unsplash.com/photo-1625246333195-f8196ba02926?q=80&w=1000&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?q=80&w=1000&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1566576912906-253805175659?q=80&w=1000&auto=format&fit=crop'
  ];
  const date = new Date();
  date.setDate(date.getDate() - Math.floor(Math.random() * 30));

  return {
    id: `mock-bill-${i}`,
    userId: 'user-mock',
    carrierName: carriers[Math.floor(Math.random() * carriers.length)],
    packageCount: Math.floor(Math.random() * 50) + 1,
    status: statuses[Math.floor(Math.random() * statuses.length)],
    note: Math.random() > 0.5 ? 'Hàng dễ vỡ, xin nhẹ tay. Giao trước 5h chiều.' : 'Giao hành chính',
    imageUrls: [mockImages[Math.floor(Math.random() * mockImages.length)]],
    deliveryDate: date,
    createdAt: date,
    updatedAt: new Date(),
  };
});

export const billsApi = {
  create: async (payload: CreateBillPayload, token: string) => {
    try {
      const response = await fetch(`${API_URL}/bills`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.message || 'Không thể tạo vận đơn');
      }

      return { success: true, data };
    } catch (error: any) {
      console.error('Create Bill Error:', error);
      return { success: false, message: error.message };
    }
  },
  
  fetchBills: async (params: BillFilterParams): Promise<BillResponse> => {
    await new Promise(resolve => setTimeout(resolve, 600));

    let filtered = [...MOCK_DATA_POOL];

    if (params.search) {
      const lowerSearch = params.search.toLowerCase();
      filtered = filtered.filter(item => 
        item.carrierName.toLowerCase().includes(lowerSearch) ||
        (item.note && item.note.toLowerCase().includes(lowerSearch))
      );
    }

    if (params.status) {
      filtered = filtered.filter(item => item.status === params.status);
    }

    if (params.startDate) {
      const start = new Date(params.startDate);
      start.setHours(0, 0, 0, 0);
      filtered = filtered.filter(item => new Date(item.deliveryDate) >= start);
    }
    if (params.endDate) {
      const end = new Date(params.endDate);
      end.setHours(23, 59, 59, 999);
      filtered = filtered.filter(item => new Date(item.deliveryDate) <= end);
    }

    filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const page = params.page || 1;
    const limit = params.limit || 10;
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    
    const data = filtered.slice(startIndex, endIndex);
    const nextCursor = endIndex < filtered.length ? (page + 1).toString() : undefined;

    return {
      data,
      nextCursor
    };
  },

  fetchBillDetail: async (id: string): Promise<Bill> => {
    await new Promise(resolve => setTimeout(resolve, 600)); 

    const found = MOCK_DATA_POOL.find(b => b.id === id);
    const base = found || MOCK_DATA_POOL[0];
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    return {
      ...base,
      creator: {
        id: 'user-1',
        email: 'staff@billflow.com',
        fullName: 'Nguyễn Văn A',
        role: 'USER',
        isApproved: true,
        createdAt: oneDayAgo
      },
      logs: [
        {
          id: 'log-1',
          billId: base.id,
          actorId: 'user-1',
          newStatus: base.status,
          logNote: `Trạng thái hiện tại: ${base.status}`,
          createdAt: now
        }
      ]
    };
  },
  
  updateStatus: async (billId: string, status: BillStatus, token: string) => {
    try {
      const response = await fetch(`${API_URL}/bills/${billId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Cập nhật trạng thái thất bại');
      return { success: true, data };
    } catch (error: any) {
      console.error('Update Status Error:', error);
      return { success: false, message: error.message };
    }
  },

  annotate: async (billId: string, base64Image: string, token: string) => {
    try {
      const response = await fetch(`${API_URL}/bills/${billId}/annotate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ imageUrl: base64Image }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Gửi ảnh ghi chú thất bại');
      return { success: true, data };
    } catch (error: any) {
      console.error('Annotate Error:', error);
      return { success: false, message: error.message };
    }
  },

  // --- NEW: OCR Service ---
  scanBill: async (base64Image: string, token: string) => {
    try {
      const response = await fetch(`${API_URL}/bills/ocr`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ image: base64Image }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error('OCR Failed');
      return { success: true, data }; // data: { carrierName, packageCount, rawText }
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  },

  // --- NEW: Export Excel Service ---
  exportBills: async (token: string, filters: BillFilterParams) => {
    try {
      // Build Query String
      const params = new URLSearchParams();
      if (filters.search) params.append('search', filters.search);
      if (filters.status) params.append('status', filters.status);
      if (filters.startDate) params.append('startDate', filters.startDate);
      if (filters.endDate) params.append('endDate', filters.endDate);

      const downloadUrl = `${API_URL}/bills/export?${params.toString()}`;

      // Expo File System
      const fileUri = FileSystem.documentDirectory + 'BillFlow_Report.xlsx';
      
      const downloadRes = await FileSystem.downloadAsync(downloadUrl, fileUri, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (downloadRes.status !== 200) {
        throw new Error("Không thể tải file báo cáo");
      }

      // Check sharing availability
      if (!(await Sharing.isAvailableAsync())) {
         throw new Error("Thiết bị không hỗ trợ chia sẻ file");
      }

      await Sharing.shareAsync(fileUri, {
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        dialogTitle: 'Xuất Báo Cáo BillFlow',
        UTI: 'com.microsoft.excel.xlsx'
      });

      return { success: true };
    } catch (error: any) {
      console.error("Export Error:", error);
      return { success: false, message: error.message };
    }
  },

  getMockToken: () => 'mock-jwt-token-for-development'
};
