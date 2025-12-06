
export type UserRole = 'ADMIN' | 'USER';

export const BillStatus = {
  PENDING_PRODUCTION: 'PENDING_PRODUCTION',
  DELIVERING: 'DELIVERING',
  PARTIAL_DELIVERY: 'PARTIAL_DELIVERY',
  COMPLETED: 'COMPLETED',
} as const;

export type BillStatus = typeof BillStatus[keyof typeof BillStatus];

export interface User {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
  role: UserRole;
  isApproved: boolean;
  createdAt: Date;
}

export interface BillLog {
  id: string;
  billId: string;
  actorId: string;
  previousStatus?: BillStatus;
  newStatus: BillStatus;
  logNote?: string;
  createdAt: Date;
  // Optional extended fields for UI convenience (not in DB schema but useful for frontend)
  actorName?: string; 
}

export interface Bill {
  id: string;
  userId: string;
  carrierName: string;
  packageCount: number;
  status: BillStatus;
  note?: string;
  imageUrls: string[];
  deliveryDate: Date;
  createdAt: Date;
  updatedAt: Date;
  logs?: BillLog[];
  creator?: User;
  // Optional extended fields for UI convenience
  creatorName?: string; 
}

export interface DashboardStats {
  pendingProduction: number;
  delivering: number;
  partialDelivery: number;
  completed: number;
  total: number;
}

export interface BillResponse {
  data: Bill[];
  nextCursor?: string;
}
