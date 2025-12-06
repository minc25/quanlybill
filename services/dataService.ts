import { Bill, BillStatus, User, UserRole, BillLog } from '../types';
import { VI } from '../lang/vi';

// Helper to simulate delay
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Mock Data Keys
const USERS_KEY = 'billflow_users';
const BILLS_KEY = 'billflow_bills';
const CURRENT_USER_KEY = 'billflow_current_user';

// Helper to hydrate Dates from JSON strings (since LocalStorage stores strings)
const hydrateUser = (u: any): User => ({
  ...u,
  createdAt: new Date(u.createdAt)
});

const hydrateBill = (b: any): Bill => ({
  ...b,
  deliveryDate: new Date(b.deliveryDate),
  createdAt: new Date(b.createdAt),
  updatedAt: new Date(b.updatedAt),
  logs: (b.logs || []).map((l: any) => ({
    ...l,
    createdAt: new Date(l.createdAt)
  }))
});

// Helper to safely save to localStorage
const safeSetItem = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch (e) {
    console.error("LocalStorage Quota Exceeded:", e);
    throw new Error("Bộ nhớ trình duyệt đã đầy (Quota Exceeded). Vui lòng xóa bớt dữ liệu hoặc không tải ảnh quá lớn.");
  }
};

// Helper to handle "Mock Upload" to avoid localStorage quota limits
// In a real app, this logic happens on the server (upload to S3/Firebase)
const mockUploadImage = (imageUrl: string): string => {
  // If it's a real URL, keep it
  if (imageUrl.startsWith('http')) return imageUrl;
  
  // If it's a base64 string, checks its length. 
  // LocalStorage usually has 5MB limit. Storing full images will crash it immediately.
  // We replace large base64 strings with a placeholder to simulate a cloud URL.
  if (imageUrl.startsWith('data:image') && imageUrl.length > 5000) {
    console.warn("MOCK UPLOAD: Base64 image too large for LocalStorage. Replaced with placeholder.");
    // Simulate a unique URL using Unsplash for better visuals
    return `https://images.unsplash.com/photo-1566576912906-253805175659?q=80&w=800&auto=format&fit=crop&t=${Date.now()}`;
  }
  return imageUrl;
};

// Seed Admin
const SEED_ADMIN: User = {
  id: 'admin-001',
  email: 'admin',
  fullName: 'Administrator',
  role: 'ADMIN',
  isApproved: true,
  createdAt: new Date()
};

// Initial Setup
const initializeStorage = () => {
  try {
    if (!localStorage.getItem(USERS_KEY)) {
      localStorage.setItem(USERS_KEY, JSON.stringify([SEED_ADMIN]));
    }
    if (!localStorage.getItem(BILLS_KEY)) {
      localStorage.setItem(BILLS_KEY, JSON.stringify([]));
    }
  } catch (e) {
    console.error("Failed to initialize storage", e);
  }
};

initializeStorage();

export const dataService = {
  // --- AUTH ---
  login: async (email: string, password: string): Promise<{ success: boolean; user?: User; error?: string }> => {
    await delay(500);
    const usersRaw = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
    const users: User[] = usersRaw.map(hydrateUser);
    
    // Hardcoded logic for Admin
    if (email === 'admin' && password === 'Hung@2409') {
      const admin = users.find(u => u.role === 'ADMIN') || SEED_ADMIN;
      localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(admin));
      return { success: true, user: admin };
    }

    const user = users.find(u => u.email === email);
    if (user) {
       if (!user.isApproved) {
         return { success: false, error: VI.auth.accountLocked };
       }
       localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user));
       return { success: true, user };
    }

    return { success: false, error: VI.auth.loginFailed };
  },

  register: async (email: string, password: string, fullName: string): Promise<{ success: boolean; error?: string }> => {
    await delay(500);
    try {
      const usersRaw = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
      const users: User[] = usersRaw.map(hydrateUser);
      
      if (users.find(u => u.email === email)) {
        return { success: false, error: "Email đã tồn tại" };
      }

      const newUser: User = {
        id: crypto.randomUUID(),
        email,
        fullName,
        role: 'USER',
        isApproved: false,
        createdAt: new Date()
      };

      // Store as JSON (Date becomes string)
      users.push(newUser);
      safeSetItem(USERS_KEY, JSON.stringify(users));
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },

  logout: () => {
    localStorage.removeItem(CURRENT_USER_KEY);
  },

  getCurrentUser: (): User | null => {
    const u = localStorage.getItem(CURRENT_USER_KEY);
    return u ? hydrateUser(JSON.parse(u)) : null;
  },

  // --- USERS (ADMIN) ---
  getPendingUsers: async (): Promise<User[]> => {
    await delay(300);
    const usersRaw = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
    const users: User[] = usersRaw.map(hydrateUser);
    return users.filter(u => !u.isApproved && u.role !== 'ADMIN');
  },

  approveUser: async (userId: string): Promise<void> => {
    await delay(300);
    try {
      const usersRaw = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
      const updated = usersRaw.map((u: any) => u.id === userId ? { ...u, isApproved: true } : u);
      safeSetItem(USERS_KEY, JSON.stringify(updated));
    } catch (e) {
      console.error(e);
    }
  },

  // --- BILLS ---
  getBills: async (): Promise<Bill[]> => {
    await delay(400);
    const billsRaw = JSON.parse(localStorage.getItem(BILLS_KEY) || '[]');
    return billsRaw.map(hydrateBill);
  },

  createBill: async (billData: Partial<Bill>, currentUser: User): Promise<Bill> => {
    await delay(400);
    try {
      const billsRaw = JSON.parse(localStorage.getItem(BILLS_KEY) || '[]');
      const bills: Bill[] = billsRaw.map(hydrateBill);
      
      const now = new Date();
      
      // Process images (Mock Upload)
      const processedImages = (billData.imageUrls || []).map(mockUploadImage);
      
      const initialStatus = billData.status || BillStatus.PENDING_PRODUCTION;

      const newBill: Bill = {
        id: crypto.randomUUID(),
        userId: currentUser.id,
        creatorName: currentUser.fullName, // UI helper
        carrierName: billData.carrierName || 'Unknown',
        packageCount: billData.packageCount || 1,
        status: initialStatus,
        note: billData.note || '',
        imageUrls: processedImages,
        deliveryDate: now,
        createdAt: now,
        updatedAt: now,
        logs: [{
          id: crypto.randomUUID(),
          billId: '', // placeholder
          actorId: currentUser.id,
          actorName: currentUser.fullName, // UI helper
          newStatus: initialStatus,
          logNote: `Tạo mới vận đơn (${VI.status[initialStatus]})`,
          createdAt: now
        }]
      };
      if (newBill.logs && newBill.logs[0]) {
          newBill.logs[0].billId = newBill.id;
      }

      bills.unshift(newBill);
      safeSetItem(BILLS_KEY, JSON.stringify(bills));
      return newBill;
    } catch (e: any) {
      throw new Error(e.message || "Không thể lưu vận đơn.");
    }
  },

  updateBillStatus: async (billId: string, newStatus: BillStatus, currentUser: User): Promise<void> => {
    await delay(300);
    try {
      const billsRaw = JSON.parse(localStorage.getItem(BILLS_KEY) || '[]');
      const bills: Bill[] = billsRaw.map(hydrateBill);
      const index = bills.findIndex(b => b.id === billId);
      
      if (index !== -1) {
        const prevStatus = bills[index].status;
        const now = new Date();
        
        bills[index].status = newStatus;
        bills[index].updatedAt = now;
        
        if (!bills[index].logs) bills[index].logs = [];
        
        const newLog: BillLog = {
          id: crypto.randomUUID(),
          billId: billId,
          actorId: currentUser.id,
          actorName: currentUser.fullName, // UI helper
          previousStatus: prevStatus,
          newStatus: newStatus,
          logNote: `${VI.bill.logUpdated} ${VI.status[prevStatus]} ${VI.bill.to} ${VI.status[newStatus]}`,
          createdAt: now
        };
        
        bills[index].logs!.unshift(newLog);

        safeSetItem(BILLS_KEY, JSON.stringify(bills));
      }
    } catch (e) {
      console.error(e);
      throw e;
    }
  },

  addAnnotation: async (billId: string, newImageUrl: string): Promise<void> => {
    await delay(500);
    try {
      const billsRaw = JSON.parse(localStorage.getItem(BILLS_KEY) || '[]');
      const index = billsRaw.findIndex((b: any) => b.id === billId);
      
      if (index !== -1) {
         // Mock upload the annotated image
         const uploadedUrl = mockUploadImage(newImageUrl);

         // Replace or add as second image
         if (billsRaw[index].imageUrls.length > 1) {
           billsRaw[index].imageUrls[1] = uploadedUrl;
         } else {
           billsRaw[index].imageUrls.push(uploadedUrl);
         }
         safeSetItem(BILLS_KEY, JSON.stringify(billsRaw));
      }
    } catch (e: any) {
      throw new Error(e.message || "Không thể lưu ảnh ghi chú.");
    }
  }
};