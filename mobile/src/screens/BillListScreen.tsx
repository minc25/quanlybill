
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  View, 
  Text, 
  FlatList, 
  Image, 
  TouchableOpacity, 
  ActivityIndicator, 
  RefreshControl,
  Modal,
  Alert,
  TextInput,
  ScrollView
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Search, X, Filter, Calendar, Download } from 'lucide-react-native';
import { Bill, BillStatus, BillResponse } from '../../../types';
import { billsApi, BillFilterParams } from '../services/bills';
import { VI } from '../../../lang/vi';
import { BillStatusUpdater } from '../components/BillStatusUpdater';

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

const getStatusBadgeColor = (status: BillStatus) => {
  switch (status) {
    case 'PENDING_PRODUCTION': return '#F59E0B';
    case 'DELIVERING': return '#2563EB';
    case 'PARTIAL_DELIVERY': return '#EF4444';
    case 'COMPLETED': return '#10B981';
    default: return '#6B7280';
  }
};

const getStatusLabel = (status: BillStatus | 'ALL') => {
  if (status === 'ALL') return 'Tất cả';
  return VI.status[status];
};

const BillCard = ({ item, onPress }: { item: Bill; onPress: () => void }) => {
  return (
    <TouchableOpacity 
      activeOpacity={0.7}
      onPress={onPress}
      className="bg-white rounded-xl mb-4 shadow-sm border border-gray-100 overflow-hidden"
    >
      <View className="h-40 bg-gray-200 relative">
        <Image 
          source={{ uri: item.imageUrls[0] }} 
          className="w-full h-full"
          resizeMode="cover"
        />
        <View className="absolute top-2 right-2 px-2 py-1 rounded-md bg-white/90 shadow-sm">
            <Text style={{ color: getStatusBadgeColor(item.status), fontWeight: 'bold', fontSize: 10 }}>
                {VI.status[item.status]}
            </Text>
        </View>
      </View>

      <View className="p-3">
        <View className="flex-row justify-between items-start mb-1">
          <Text className="text-lg font-bold text-gray-800 flex-1 mr-2" numberOfLines={1}>
            {item.carrierName}
          </Text>
          <View className="bg-gray-100 px-2 py-1 rounded">
            <Text className="text-xs text-gray-600 font-medium">{item.packageCount} kiện</Text>
          </View>
        </View>
        <Text className="text-xs text-gray-400 mb-2">
          {new Date(item.deliveryDate).toLocaleDateString('vi-VN')}
        </Text>
        {item.note && (
          <Text className="text-sm text-gray-500" numberOfLines={2}>Ghi chú: {item.note}</Text>
        )}
      </View>
    </TouchableOpacity>
  );
};

const SkeletonCard = () => (
  <View className="bg-white rounded-xl mb-4 p-4 h-64 border border-gray-100 shadow-sm">
    <View className="w-full h-40 bg-gray-200 rounded-lg mb-3 animate-pulse" />
    <View className="w-2/3 h-4 bg-gray-200 rounded mb-2 animate-pulse" />
    <View className="w-1/3 h-3 bg-gray-200 rounded animate-pulse" />
  </View>
);

export default function BillListScreen() {
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  const [searchText, setSearchText] = useState('');
  const debouncedSearch = useDebounce(searchText, 500);
  const [selectedStatus, setSelectedStatus] = useState<BillStatus | 'ALL'>('ALL');
  const [startDate, setStartDate] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);

  const statuses: (BillStatus | 'ALL')[] = ['ALL', 'PENDING_PRODUCTION', 'DELIVERING', 'PARTIAL_DELIVERY', 'COMPLETED'];

  const fetchBills = async (reset = false) => {
    if (loading) return;
    
    const currentPage = reset ? 1 : page;
    if (!reset && !hasMore) return;

    setLoading(true);

    try {
      const params: BillFilterParams = {
        page: currentPage,
        limit: 10,
        search: debouncedSearch || undefined,
        status: selectedStatus === 'ALL' ? undefined : selectedStatus,
        startDate: startDate || undefined,
      };

      const response: BillResponse = await billsApi.fetchBills(params);

      if (reset) {
        setBills(response.data);
      } else {
        setBills(prev => [...prev, ...response.data]);
      }

      setHasMore(!!response.nextCursor);
      setPage(currentPage + 1);
    } catch (error) {
      console.error(error);
      Alert.alert('Lỗi', 'Không thể tải dữ liệu');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchBills(true);
  }, [debouncedSearch, selectedStatus, startDate]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchBills(true);
  };

  const onEndReached = () => {
    if (!loading && hasMore) {
      fetchBills(false);
    }
  };

  const handleStatusUpdate = async (newStatus: BillStatus) => {
    if (!selectedBill) return;
    try {
        const token = billsApi.getMockToken();
        const result = await billsApi.updateStatus(selectedBill.id, newStatus, token);
        if (result.success) {
            Alert.alert("Thành công", "Đã cập nhật trạng thái vận đơn.");
            setSelectedBill(null);
            onRefresh(); 
        } else {
            Alert.alert("Lỗi", result.message || "Có lỗi xảy ra");
        }
    } catch (e) {
        Alert.alert("Lỗi hệ thống", "Không thể kết nối.");
    }
  };

  // --- LOGIC EXPORT EXCEL ---
  const handleExportExcel = async () => {
    setIsExporting(true);
    try {
      const token = billsApi.getMockToken();
      // Filter params tương tự như đang view
      const params: BillFilterParams = {
        search: debouncedSearch || undefined,
        status: selectedStatus === 'ALL' ? undefined : selectedStatus,
        startDate: startDate || undefined,
      };

      const res = await billsApi.exportBills(token, params);
      
      if (res.success) {
        // Success dialog handled by expo-sharing automatically on success flow
        // But we can add a confirmation here if needed, or rely on the sharing popup
      } else {
        Alert.alert("Lỗi Xuất File", res.message || "Không thể tải báo cáo.");
      }
    } catch (e) {
      Alert.alert("Lỗi", "Có lỗi xảy ra khi xuất file.");
    } finally {
      setIsExporting(false);
    }
  };
  // --------------------------

  return (
    <SafeAreaView className="flex-1 bg-gray-50" edges={['top']}>
      <View className="bg-white border-b border-gray-100 px-4 pt-2 pb-3">
        {/* Header Row */}
        <View className="flex-row justify-between items-center mb-3">
          <Text className="text-xl font-bold text-gray-800">Tìm kiếm & Lọc</Text>
          
          {/* Export Button */}
          <TouchableOpacity 
            onPress={handleExportExcel}
            disabled={isExporting}
            className={`flex-row items-center px-3 py-1.5 rounded-lg border ${isExporting ? 'bg-gray-100 border-gray-200' : 'bg-green-50 border-green-200'}`}
          >
            {isExporting ? <ActivityIndicator size="small" color="#10B981" /> : <Download size={16} color="#10B981" />}
            <Text className={`ml-2 text-xs font-bold ${isExporting ? 'text-gray-400' : 'text-green-700'}`}>
              Xuất Excel
            </Text>
          </TouchableOpacity>
        </View>
        
        <View className="flex-row space-x-2">
          <View className="flex-1 flex-row items-center bg-gray-100 rounded-lg px-3 h-10 border border-gray-200">
            <Search size={18} color="#9CA3AF" />
            <TextInput
              className="flex-1 ml-2 text-base text-gray-800 h-full"
              placeholder="Tên nhà xe, ghi chú..."
              placeholderTextColor="#9CA3AF"
              value={searchText}
              onChangeText={setSearchText}
              returnKeyType="search"
            />
            {searchText.length > 0 && (
              <TouchableOpacity onPress={() => setSearchText('')}>
                <X size={16} color="#6B7280" />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity 
            onPress={() => setShowFilters(!showFilters)}
            className={`w-10 h-10 items-center justify-center rounded-lg border ${showFilters ? 'bg-blue-50 border-blue-200' : 'bg-white border-gray-200'}`}
          >
            <Filter size={18} color={showFilters ? '#2563EB' : '#4B5563'} />
          </TouchableOpacity>
        </View>

        {showFilters && (
          <View className="mt-3 pt-3 border-t border-gray-100">
             <View className="flex-row items-center space-x-2 mb-2">
                <Calendar size={16} color="#6B7280" />
                <Text className="text-sm font-medium text-gray-600">Ngày vận chuyển (Từ ngày):</Text>
             </View>
             <View className="flex-row items-center bg-gray-50 border border-gray-200 rounded-lg h-10 px-3">
                <TextInput 
                   placeholder="YYYY-MM-DD"
                   value={startDate}
                   onChangeText={setStartDate}
                   className="flex-1 text-sm text-gray-800"
                   maxLength={10}
                />
                {startDate.length > 0 && (
                   <TouchableOpacity onPress={() => setStartDate('')}>
                     <X size={14} color="#9CA3AF" />
                   </TouchableOpacity>
                )}
             </View>
          </View>
        )}
      </View>

      <View className="bg-white pb-2">
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false} 
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8 }}
        >
          {statuses.map(status => {
            const isActive = selectedStatus === status;
            return (
              <TouchableOpacity
                key={status}
                onPress={() => setSelectedStatus(status)}
                className={`mr-2 px-4 py-1.5 rounded-full border ${
                  isActive 
                    ? 'bg-blue-600 border-blue-600' 
                    : 'bg-white border-gray-200'
                }`}
              >
                <Text className={`text-xs font-bold ${isActive ? 'text-white' : 'text-gray-600'}`}>
                  {getStatusLabel(status)}
                </Text>
              </TouchableOpacity>
            )
          })}
        </ScrollView>
      </View>

      <FlatList
        data={bills}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <BillCard item={item} onPress={() => setSelectedBill(item)} />
        )}
        contentContainerStyle={{ padding: 16, paddingBottom: 80 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#2563EB']} />
        }
        onEndReached={onEndReached}
        onEndReachedThreshold={0.5}
        ListFooterComponent={
          loading && !refreshing ? (
            <View className="py-4">
              <ActivityIndicator size="small" color="#2563EB" />
            </View>
          ) : null
        }
        ListEmptyComponent={
          !loading ? (
            <View className="items-center justify-center py-20 opacity-50">
              <Filter size={48} color="#D1D5DB" />
              <Text className="text-gray-500 font-medium mt-4">Không tìm thấy vận đơn nào.</Text>
            </View>
          ) : (
            <View>
              <SkeletonCard />
              <SkeletonCard />
            </View>
          )
        }
      />

      {selectedBill && (
          <Modal
            animationType="slide"
            transparent={true}
            visible={!!selectedBill}
            onRequestClose={() => setSelectedBill(null)}
          >
            <View className="flex-1 bg-black/50 justify-end">
                <View className="bg-white rounded-t-3xl p-6 h-[85%]">
                    <View className="w-12 h-1 bg-gray-300 rounded-full mx-auto mb-4" />
                    
                    <View className="flex-row justify-between items-center mb-4">
                        <Text className="text-xl font-bold text-gray-800 flex-1">{selectedBill.carrierName}</Text>
                        <TouchableOpacity onPress={() => setSelectedBill(null)} className="p-2 bg-gray-100 rounded-full">
                            <Text className="font-bold text-gray-500">✕</Text>
                        </TouchableOpacity>
                    </View>

                    <ScrollView showsVerticalScrollIndicator={false}>
                        <View className="pb-10">
                            <View className="h-56 bg-gray-100 rounded-xl mb-4 overflow-hidden border border-gray-200">
                                <Image 
                                    source={{ uri: selectedBill.imageUrls[0] }} 
                                    className="w-full h-full" 
                                    resizeMode="contain" 
                                />
                            </View>

                            <View className="flex-row mb-4">
                                <View className="flex-1 bg-gray-50 p-3 rounded-lg mr-2">
                                    <Text className="text-gray-500 text-xs uppercase font-bold">Số kiện</Text>
                                    <Text className="text-gray-800 font-bold text-lg">{selectedBill.packageCount}</Text>
                                </View>
                                <View className="flex-1 bg-gray-50 p-3 rounded-lg ml-2">
                                    <Text className="text-gray-500 text-xs uppercase font-bold">Ngày vận chuyển</Text>
                                    <Text className="text-gray-800 font-bold text-lg">
                                        {new Date(selectedBill.deliveryDate).toLocaleDateString('vi-VN')}
                                    </Text>
                                </View>
                            </View>

                            {selectedBill.note && (
                                <View className="bg-blue-50 p-4 rounded-xl mb-4 border border-blue-100">
                                    <Text className="text-blue-700 font-bold mb-1">Ghi chú:</Text>
                                    <Text className="text-gray-700">{selectedBill.note}</Text>
                                </View>
                            )}

                            <View className="border-t border-gray-100 pt-4 mt-2">
                                <BillStatusUpdater 
                                    currentStatus={selectedBill.status} 
                                    onStatusChange={handleStatusUpdate} 
                                />
                            </View>
                        </View>
                    </ScrollView>
                </View>
            </View>
          </Modal>
      )}
    </SafeAreaView>
  );
}
