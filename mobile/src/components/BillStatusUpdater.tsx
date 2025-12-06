
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { BillStatus } from '../../../types';
import { VI } from '../../../lang/vi';

interface BillStatusUpdaterProps {
  currentStatus: BillStatus;
  onStatusChange: (newStatus: BillStatus) => Promise<void>;
}

const STATUS_LIST: BillStatus[] = [
  'PENDING_PRODUCTION',
  'DELIVERING',
  'PARTIAL_DELIVERY',
  'COMPLETED'
];

// Helper để lấy tên tiếng Việt (Nếu VI.status có thể truy cập được từ context này)
const getStatusLabel = (status: BillStatus) => {
  switch (status) {
    case 'PENDING_PRODUCTION': return 'Chờ SX';
    case 'DELIVERING': return 'Đang giao';
    case 'PARTIAL_DELIVERY': return 'Giao thiếu';
    case 'COMPLETED': return 'Hoàn tất';
    default: return status;
  }
};

const getStatusColor = (status: BillStatus, isSelected: boolean) => {
  if (!isSelected) return 'bg-gray-100 border-gray-200 text-gray-500';
  switch (status) {
    case 'PENDING_PRODUCTION': return 'bg-yellow-100 border-yellow-300 text-yellow-700';
    case 'DELIVERING': return 'bg-blue-100 border-blue-300 text-blue-700';
    case 'PARTIAL_DELIVERY': return 'bg-red-100 border-red-300 text-red-700';
    case 'COMPLETED': return 'bg-emerald-100 border-emerald-300 text-emerald-700';
    default: return 'bg-gray-100';
  }
};

export const BillStatusUpdater: React.FC<BillStatusUpdaterProps> = ({ currentStatus, onStatusChange }) => {
  const [isLoading, setIsLoading] = useState(false);

  const handlePress = (status: BillStatus) => {
    if (status === currentStatus) return;

    Alert.alert(
      "Xác nhận thay đổi",
      `Bạn có chắc chắn muốn chuyển trạng thái sang "${getStatusLabel(status)}"?`,
      [
        { text: "Hủy", style: "cancel" },
        {
          text: "Đồng ý",
          onPress: async () => {
            setIsLoading(true);
            try {
              await onStatusChange(status);
            } catch (error) {
              Alert.alert("Lỗi", "Không thể cập nhật trạng thái");
            } finally {
              setIsLoading(false);
            }
          }
        }
      ]
    );
  };

  return (
    <View className="mt-4">
      <Text className="text-gray-700 font-bold mb-2">Cập nhật trạng thái:</Text>
      
      {isLoading ? (
        <View className="py-4 items-center">
            <ActivityIndicator size="small" color="#2563EB" />
            <Text className="text-xs text-gray-400 mt-2">Đang xử lý...</Text>
        </View>
      ) : (
        <View className="flex-row flex-wrap justify-between gap-2">
          {STATUS_LIST.map((status) => {
            const isSelected = currentStatus === status;
            const styleClass = getStatusColor(status, isSelected);

            return (
              <TouchableOpacity
                key={status}
                onPress={() => handlePress(status)}
                disabled={isSelected || isLoading}
                className={`flex-1 min-w-[45%] py-3 px-2 rounded-lg border items-center justify-center mb-2 ${styleClass} ${isSelected ? 'shadow-sm' : ''}`}
              >
                <Text className={`text-xs font-bold text-center ${isSelected ? '' : 'text-gray-500'}`}>
                  {getStatusLabel(status)}
                </Text>
                {isSelected && (
                  <View className="absolute top-1 right-1 w-2 h-2 rounded-full bg-current opacity-50" />
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
};
