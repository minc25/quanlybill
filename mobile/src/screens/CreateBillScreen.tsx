
import React, { useState } from 'react';
import { 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  ScrollView, 
  Image, 
  Alert, 
  ActivityIndicator 
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Camera } from 'lucide-react-native'; // Icon Camera
import { billsApi } from '../services/bills';
import { VI } from '../../../lang/vi';

export default function CreateBillScreen({ navigation }: any) {
  const [carrierName, setCarrierName] = useState('');
  const [packageCount, setPackageCount] = useState('');
  const [note, setNote] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [isScanning, setIsScanning] = useState(false);

  // --- LOGIC SCAN OCR ---
  const handleScanOCR = async () => {
    // 1. Mở Camera chụp ảnh scan
    const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
    if (!permissionResult.granted) {
      Alert.alert("Cần quyền Camera", "Vui lòng cấp quyền để scan hóa đơn.");
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true, // Cho phép crop để focus vào text
      quality: 0.8,
      base64: true,
    });

    if (!result.canceled && result.assets && result.assets[0].base64) {
      const base64Img = `data:image/jpeg;base64,${result.assets[0].base64}`;
      setIsScanning(true);

      try {
        const token = billsApi.getMockToken();
        const res = await billsApi.scanBill(base64Img, token);

        if (res.success) {
          // AUTO-FILL DATA
          setCarrierName(res.data.carrierName || '');
          setPackageCount(res.data.packageCount?.toString() || '1');
          
          Alert.alert("Scan Thành Công", "Đã tự động điền thông tin từ hóa đơn!");
        } else {
          Alert.alert("Scan Thất Bại", "Không đọc được dữ liệu, vui lòng nhập tay.");
        }
      } catch (e) {
        Alert.alert("Lỗi", "OCR Service không phản hồi.");
      } finally {
        setIsScanning(false);
      }
    }
  };
  // -----------------------

  const pickImage = async () => {
    const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
    
    if (permissionResult.granted === false) {
      Alert.alert("Cần quyền truy cập", "Bạn cần cấp quyền Camera để chụp ảnh vận đơn.");
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      const base64Img = `data:image/jpeg;base64,${result.assets[0].base64}`;
      setImage(base64Img);
    }
  };

  const pickFromLibrary = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets) {
      const base64Img = `data:image/jpeg;base64,${result.assets[0].base64}`;
      setImage(base64Img);
    }
  };

  const handleSubmit = async () => {
    if (!carrierName.trim()) {
      Alert.alert("Thiếu thông tin", "Vui lòng nhập tên nhà vận chuyển.");
      return;
    }
    if (!packageCount || isNaN(Number(packageCount))) {
      Alert.alert("Thiếu thông tin", "Số kiện phải là một con số hợp lệ.");
      return;
    }
    if (!image) {
      Alert.alert("Thiếu ảnh", "Vui lòng chụp ảnh vận đơn.");
      return;
    }

    setLoading(true);

    try {
      const token = billsApi.getMockToken(); 
      if (!token) {
        Alert.alert("Lỗi", "Bạn chưa đăng nhập.");
        return;
      }

      const payload = {
        carrierName,
        packageCount: Number(packageCount),
        note,
        imageUrls: [image],
      };

      const result = await billsApi.create(payload, token);

      if (result.success) {
        Alert.alert("Thành công", "Đã tạo vận đơn mới!", [
          { 
            text: "OK", 
            onPress: () => {
              setCarrierName('');
              setPackageCount('');
              setNote('');
              setImage(null);
              navigation.goBack();
            } 
          }
        ]);
      } else {
        Alert.alert("Thất bại", result.message || "Có lỗi xảy ra.");
      }
    } catch (e) {
      Alert.alert("Lỗi", "Không thể kết nối đến máy chủ.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50">
      <ScrollView className="p-4">
        <View className="mb-6 flex-row justify-between items-center">
          <View>
            <Text className="text-2xl font-bold text-gray-800">{VI.bill.createTitle}</Text>
            <Text className="text-gray-500 text-sm">Nhập thông tin chi tiết lô hàng</Text>
          </View>
        </View>

        {/* Image Preview Area */}
        <View className="mb-6 items-center">
          {image ? (
            <View className="relative w-full h-64 rounded-xl overflow-hidden shadow-sm border border-gray-200 bg-white">
              <Image source={{ uri: image }} className="w-full h-full" resizeMode="cover" />
              <TouchableOpacity 
                onPress={() => setImage(null)}
                className="absolute top-2 right-2 bg-red-500 rounded-full p-2 shadow"
              >
                <Text className="text-white font-bold text-xs">Xóa</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View className="flex-row justify-between w-full space-x-4">
              <TouchableOpacity 
                onPress={pickImage}
                className="flex-1 h-40 bg-blue-50 border-2 border-dashed border-blue-300 rounded-xl items-center justify-center"
              >
                <Text className="text-blue-600 font-bold text-lg">📷 Chụp ảnh</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                onPress={pickFromLibrary}
                className="flex-1 h-40 bg-gray-100 border-2 border-dashed border-gray-300 rounded-xl items-center justify-center"
              >
                <Text className="text-gray-600 font-bold text-lg">🖼️ Thư viện</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Form Fields */}
        <View className="space-y-4 bg-white p-4 rounded-xl shadow-sm border border-gray-100">
          
          {/* Scan Button Overlay for Quick Fill */}
          <View className="flex-row justify-end">
            <TouchableOpacity 
              onPress={handleScanOCR}
              disabled={isScanning}
              className="flex-row items-center bg-indigo-100 px-3 py-1.5 rounded-lg border border-indigo-200"
            >
              {isScanning ? (
                <ActivityIndicator size="small" color="#4F46E5" />
              ) : (
                <Camera size={16} color="#4F46E5" />
              )}
              <Text className="text-indigo-700 font-bold text-xs ml-2">Scan Auto-Fill</Text>
            </TouchableOpacity>
          </View>

          <View>
            <Text className="text-gray-700 font-medium mb-1">{VI.bill.carrierName} <Text className="text-red-500">*</Text></Text>
            <TextInput
              className="border border-gray-300 rounded-lg p-3 text-gray-800 bg-gray-50"
              placeholder="Ví dụ: Giao Hàng Tiết Kiệm..."
              value={carrierName}
              onChangeText={setCarrierName}
            />
          </View>

          <View>
            <Text className="text-gray-700 font-medium mb-1">{VI.bill.packageCount} <Text className="text-red-500">*</Text></Text>
            <TextInput
              className="border border-gray-300 rounded-lg p-3 text-gray-800 bg-gray-50"
              placeholder="Nhập số lượng kiện hàng"
              keyboardType="numeric"
              value={packageCount}
              onChangeText={setPackageCount}
            />
          </View>

          <View>
            <Text className="text-gray-700 font-medium mb-1">{VI.bill.note}</Text>
            <TextInput
              className="border border-gray-300 rounded-lg p-3 text-gray-800 bg-gray-50 h-24"
              placeholder="Ghi chú thêm về đơn hàng..."
              multiline
              textAlignVertical="top"
              value={note}
              onChangeText={setNote}
            />
          </View>
        </View>

        {/* Submit Button */}
        <View className="mt-8 mb-12">
          <TouchableOpacity
            onPress={handleSubmit}
            disabled={loading}
            className={`py-4 rounded-xl shadow-md flex-row justify-center items-center ${
              loading ? 'bg-gray-400' : 'bg-blue-600'
            }`}
          >
            {loading && <ActivityIndicator color="white" className="mr-2" />}
            <Text className="text-white font-bold text-lg">
              {loading ? VI.common.loading : VI.common.save}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
