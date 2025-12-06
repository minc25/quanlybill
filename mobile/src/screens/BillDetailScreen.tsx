
import React, { useEffect, useState } from 'react';
import { 
  View, 
  Text, 
  ScrollView, 
  Image, 
  TouchableOpacity, 
  ActivityIndicator, 
  Alert, 
  Modal,
  SafeAreaView
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { Clock, Truck, CheckCircle, AlertTriangle, User, Calendar, Box, X, ChevronLeft } from 'lucide-react-native';
import { Bill, BillLog, BillStatus } from '../../../types';
import { billsApi } from '../services/bills';
import { VI } from '../../../lang/vi';
import { BillStatusUpdater } from '../components/BillStatusUpdater';

// --- SUB-COMPONENT: Status Badge ---
const StatusBadge = ({ status }: { status: BillStatus }) => {
  let color = 'bg-gray-100 text-gray-600';
  let Icon = Clock;
  let label = VI.status[status];

  switch (status) {
    case 'PENDING_PRODUCTION':
      color = 'bg-yellow-100 text-yellow-700';
      Icon = Clock;
      break;
    case 'DELIVERING':
      color = 'bg-blue-100 text-blue-700';
      Icon = Truck;
      break;
    case 'PARTIAL_DELIVERY':
      color = 'bg-red-100 text-red-700';
      Icon = AlertTriangle;
      break;
    case 'COMPLETED':
      color = 'bg-green-100 text-green-700';
      Icon = CheckCircle;
      break;
  }

  // NativeWind không hỗ trợ dynamic class tốt trong runtime, nên dùng style inline cho màu text
  // Tuy nhiên ở đây ta dùng View wrapper để bg color và Text để text color
  const getBgColor = () => {
    switch(status) {
        case 'PENDING_PRODUCTION': return 'bg-yellow-100';
        case 'DELIVERING': return 'bg-blue-100';
        case 'PARTIAL_DELIVERY': return 'bg-red-100';
        case 'COMPLETED': return 'bg-green-100';
        default: return 'bg-gray-100';
    }
  };

  const getTextColor = () => {
    switch(status) {
        case 'PENDING_PRODUCTION': return '#B45309'; // yellow-700
        case 'DELIVERING': return '#1D4ED8'; // blue-700
        case 'PARTIAL_DELIVERY': return '#B91C1C'; // red-700
        case 'COMPLETED': return '#047857'; // green-700
        default: return '#4B5563';
    }
  };

  return (
    <View className={`flex-row items-center px-3 py-1.5 rounded-full self-start ${getBgColor()}`}>
      <Icon size={14} color={getTextColor()} />
      <Text style={{ color: getTextColor(), marginLeft: 6, fontWeight: '600', fontSize: 12 }}>
        {label}
      </Text>
    </View>
  );
};

// --- SUB-COMPONENT: Timeline Item ---
const TimelineItem = ({ log, isLast }: { log: BillLog; isLast: boolean }) => {
  const date = new Date(log.createdAt);
  
  return (
    <View className="flex-row mb-6 relative">
      {/* Vertical Line */}
      {!isLast && (
        <View className="absolute left-[15px] top-6 bottom-[-24px] w-0.5 bg-gray-200 z-0" />
      )}
      
      {/* Dot */}
      <View className="w-8 h-8 rounded-full bg-blue-100 items-center justify-center z-10 mr-4 border border-blue-200">
        <User size={14} color="#2563EB" />
      </View>

      {/* Content */}
      <View className="flex-1 bg-white p-3 rounded-xl border border-gray-100 shadow-sm">
        <View className="flex-row justify-between mb-1">
          <Text className="text-xs text-gray-500 font-medium">
             {date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} - {date.toLocaleDateString('vi-VN')}
          </Text>
        </View>
        
        <Text className="text-gray-800 text-sm mb-1 font-medium">{log.logNote}</Text>
        
        {log.previousStatus && log.newStatus && log.previousStatus !== log.newStatus && (
           <View className="bg-gray-50 p-2 rounded mt-1 border border-gray-100">
              <Text className="text-xs text-gray-500">
                Chuyển đổi: <Text className="font-bold text-gray-700">{VI.status[log.previousStatus]}</Text> ➔ <Text className="font-bold text-blue-600">{VI.status[log.newStatus]}</Text>
              </Text>
           </View>
        )}
      </View>
    </View>
  );
};

// --- MAIN SCREEN ---
export default function BillDetailScreen() {
  const route = useRoute<any>();
  const navigation = useNavigation();
  const { billId } = route.params || {};

  const [bill, setBill] = useState<Bill | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewingImage, setViewingImage] = useState<string | null>(null);

  const fetchDetail = async () => {
    if (!billId) return;
    setLoading(true);
    setError('');
    try {
      const data = await billsApi.fetchBillDetail(billId);
      setBill(data);
    } catch (e) {
      setError('Không thể tải thông tin vận đơn.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetail();
  }, [billId]);

  const handleStatusUpdate = async (newStatus: BillStatus) => {
    if (!bill) return;
    try {
        const token = billsApi.getMockToken();
        const result = await billsApi.updateStatus(bill.id, newStatus, token);
        if (result.success) {
            Alert.alert("Thành công", "Đã cập nhật trạng thái.");
            fetchDetail(); // Reload data to show new log
        }
    } catch (e) {
        Alert.alert("Lỗi", "Cập nhật thất bại.");
    }
  };

  // --- RENDERS ---

  if (loading) {
    return (
      <View className="flex-1 justify-center items-center bg-gray-50">
        <ActivityIndicator size="large" color="#2563EB" />
        <Text className="text-gray-500 mt-2 font-medium">{VI.common.loading}</Text>
      </View>
    );
  }

  if (error || !bill) {
    return (
      <View className="flex-1 justify-center items-center p-6 bg-gray-50">
        <AlertTriangle size={48} color="#EF4444" />
        <Text className="text-gray-800 text-lg font-bold mt-4 mb-2">Đã có lỗi xảy ra</Text>
        <Text className="text-gray-500 text-center mb-6">{error || 'Không tìm thấy vận đơn'}</Text>
        <TouchableOpacity 
          onPress={() => navigation.goBack()}
          className="bg-gray-200 px-6 py-3 rounded-lg"
        >
          <Text className="text-gray-700 font-bold">Quay lại</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-gray-50">
      {/* Header Nav */}
      <View className="flex-row items-center p-4 bg-white border-b border-gray-100">
        <TouchableOpacity onPress={() => navigation.goBack()} className="mr-4">
           <ChevronLeft size={24} color="#374151" />
        </TouchableOpacity>
        <Text className="text-lg font-bold text-gray-800 flex-1 truncate" numberOfLines={1}>
           {bill.carrierName}
        </Text>
      </View>

      <ScrollView className="flex-1 p-4" showsVerticalScrollIndicator={false}>
        
        {/* SECTION 1: INFO CARD */}
        <View className="bg-white rounded-xl p-4 shadow-sm mb-4 border border-gray-100">
          <View className="flex-row justify-between items-start mb-4">
            <View>
              <Text className="text-xs text-gray-500 mb-1">Mã vận đơn</Text>
              <Text className="font-mono text-gray-800 font-bold">#{bill.id.split('-').pop()?.toUpperCase()}</Text>
            </View>
            <StatusBadge status={bill.status} />
          </View>
          
          <View className="h-[1px] bg-gray-100 my-2" />

          <View className="flex-row mt-2">
            <View className="flex-1">
               <View className="flex-row items-center mb-1">
                 <Box size={14} color="#6B7280" />
                 <Text className="text-xs text-gray-500 ml-2">{VI.bill.packageCount}</Text>
               </View>
               <Text className="text-base font-bold text-gray-800">{bill.packageCount}</Text>
            </View>
            <View className="flex-1 border-l border-gray-100 pl-4">
               <View className="flex-row items-center mb-1">
                 <Calendar size={14} color="#6B7280" />
                 <Text className="text-xs text-gray-500 ml-2">{VI.common.date}</Text>
               </View>
               <Text className="text-base font-bold text-gray-800">
                 {new Date(bill.createdAt).toLocaleDateString('vi-VN')}
               </Text>
            </View>
          </View>
        </View>

        {/* SECTION 2: IMAGES */}
        <View className="mb-6">
          <Text className="text-sm font-bold text-gray-700 mb-3 ml-1 uppercase">Hình ảnh chứng từ</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="pl-1">
             {bill.imageUrls.map((url, index) => (
                <TouchableOpacity 
                   key={index} 
                   onPress={() => setViewingImage(url)}
                   className="mr-3 shadow-sm"
                >
                  <Image 
                    source={{ uri: url }} 
                    className="w-32 h-32 rounded-lg bg-gray-200 border border-gray-100" 
                    resizeMode="cover"
                  />
                </TouchableOpacity>
             ))}
          </ScrollView>
        </View>

        {/* SECTION 3: NOTE */}
        {bill.note && (
           <View className="bg-blue-50 p-4 rounded-xl border border-blue-100 mb-6">
              <Text className="text-blue-800 font-bold text-sm mb-1">{VI.bill.note}:</Text>
              <Text className="text-gray-700 italic">"{bill.note}"</Text>
           </View>
        )}

        {/* SECTION 4: ACTIONS */}
        <View className="bg-white p-4 rounded-xl shadow-sm mb-6 border border-gray-100">
            <BillStatusUpdater 
                currentStatus={bill.status} 
                onStatusChange={handleStatusUpdate} 
            />
        </View>

        {/* SECTION 5: TIMELINE */}
        <View className="mb-10">
           <Text className="text-sm font-bold text-gray-700 mb-4 ml-1 uppercase flex-row items-center">
             <Clock size={14} color="#374151" /> {VI.bill.trackingLog}
           </Text>
           
           <View className="pl-2">
             {bill.logs && bill.logs.length > 0 ? (
                bill.logs.map((log, index) => (
                   <TimelineItem 
                      key={log.id} 
                      log={log} 
                      isLast={index === bill.logs!.length - 1} 
                   />
                ))
             ) : (
                <Text className="text-gray-400 italic text-center py-4">{VI.bill.noLogs}</Text>
             )}
           </View>
        </View>

      </ScrollView>

      {/* FULL SCREEN IMAGE MODAL */}
      <Modal visible={!!viewingImage} transparent={true} animationType="fade">
         <View className="flex-1 bg-black/90 justify-center items-center relative">
            <TouchableOpacity 
              onPress={() => setViewingImage(null)}
              className="absolute top-12 right-6 z-50 p-2 bg-gray-800/50 rounded-full"
            >
               <X color="white" size={24} />
            </TouchableOpacity>
            
            {viewingImage && (
              <Image 
                 source={{ uri: viewingImage }} 
                 className="w-full h-full" 
                 resizeMode="contain"
              />
            )}
         </View>
      </Modal>

    </SafeAreaView>
  );
}
