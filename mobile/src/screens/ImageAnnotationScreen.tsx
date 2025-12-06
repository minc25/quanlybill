
import React, { useState, useRef } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Alert, Image, Dimensions, PanResponder } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import { useRoute, useNavigation } from '@react-navigation/native';
import { Undo, Trash2, Check, X, Palette } from 'lucide-react-native';
import { billsApi } from '../services/bills';

const { width } = Dimensions.get('window');

// Màu sắc hỗ trợ
const COLORS = ['#EF4444', '#3B82F6', '#10B981', '#000000', '#FFFFFF'];

export default function ImageAnnotationScreen() {
  const route = useRoute<any>();
  const navigation = useNavigation();
  const { billId, imageUrl } = route.params || {};

  const viewShotRef = useRef<View>(null);
  const [paths, setPaths] = useState<string[]>([]);
  const [currentPath, setCurrentPath] = useState<string>('');
  const [color, setColor] = useState('#EF4444');
  const [isSaving, setIsSaving] = useState(false);

  // PanResponder để vẽ
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        setCurrentPath(`M${locationX},${locationY}`);
      },
      onPanResponderMove: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        setCurrentPath((prev) => `${prev} L${locationX},${locationY}`);
      },
      onPanResponderRelease: () => {
        if (currentPath) {
          setPaths((prev) => [...prev, currentPath]); // Lưu path hiện tại với màu hiện tại? 
          // Cải tiến: Cần lưu object { d: path, stroke: color } để hỗ trợ đa màu
          // Ở đây demo 1 màu trước hoặc sửa logic path state
        }
        setCurrentPath('');
      },
    })
  ).current;

  // Xử lý vẽ đa màu (State structure change)
  const [strokes, setStrokes] = useState<{ d: string; color: string }[]>([]);
  
  const panResponderMultiColor = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        setCurrentPath(`M${locationX},${locationY}`);
      },
      onPanResponderMove: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        setCurrentPath((prev) => `${prev} L${locationX},${locationY}`);
      },
      onPanResponderRelease: () => {
        setStrokes((prev) => [...prev, { d: currentPath, color: color }]);
        setCurrentPath('');
      },
    })
  ).current;

  const handleUndo = () => {
    setStrokes((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    Alert.alert("Xác nhận", "Xóa toàn bộ nét vẽ?", [
      { text: "Hủy", style: "cancel" },
      { text: "Xóa", style: "destructive", onPress: () => setStrokes([]) }
    ]);
  };

  const handleSave = async () => {
    if (strokes.length === 0) {
      Alert.alert("Chưa có ghi chú", "Bạn chưa vẽ gì cả.");
      return;
    }

    setIsSaving(true);
    try {
      // 1. Capture View thành Base64
      const uri = await captureRef(viewShotRef, {
        format: 'jpg',
        quality: 0.7,
        result: 'base64'
      });
      const base64Img = `data:image/jpeg;base64,${uri}`;

      // 2. Upload & Call API
      const token = billsApi.getMockToken();
      const result = await billsApi.annotate(billId, base64Img, token);

      if (result.success) {
        Alert.alert("Thành công", "Đã lưu ảnh ghi chú!", [
          { text: "OK", onPress: () => navigation.goBack() }
        ]);
      } else {
        Alert.alert("Lỗi", result.message || "Không thể lưu.");
      }
    } catch (e) {
      console.error(e);
      Alert.alert("Lỗi", "Có lỗi xảy ra khi xử lý ảnh.");
    } finally {
      setIsSaving(false);
    }
  };

  if (!imageUrl) {
    return (
      <View className="flex-1 justify-center items-center bg-black">
         <Text className="text-white">Không tìm thấy ảnh</Text>
         <TouchableOpacity onPress={() => navigation.goBack()} className="mt-4 bg-white px-4 py-2 rounded">
           <Text>Quay lại</Text>
         </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-black">
      {/* Header Toolbar */}
      <View className="flex-row justify-between items-center px-4 py-2 bg-gray-900 border-b border-gray-800">
        <TouchableOpacity onPress={() => navigation.goBack()} className="p-2">
          <X color="white" size={24} />
        </TouchableOpacity>
        
        <Text className="text-white font-bold">Vẽ Ghi Chú</Text>
        
        <TouchableOpacity 
          onPress={handleSave} 
          disabled={isSaving}
          className={`flex-row items-center px-3 py-1.5 rounded-lg ${isSaving ? 'bg-gray-600' : 'bg-blue-600'}`}
        >
          {isSaving ? <ActivityIndicator color="white" size="small" /> : <Check color="white" size={18} />}
          <Text className="text-white font-bold ml-1">{isSaving ? '...' : 'Lưu'}</Text>
        </TouchableOpacity>
      </View>

      {/* Main Canvas Area */}
      <View className="flex-1 justify-center items-center overflow-hidden bg-gray-800">
        <View 
          ref={viewShotRef} 
          className="relative bg-black"
          collapsable={false} // Quan trọng cho captureRef trên Android
        >
          {/* Background Image */}
          <Image 
            source={{ uri: imageUrl }} 
            style={{ width: width, height: width * 1.33 }} // Aspect ratio 3:4 default
            resizeMode="contain"
          />

          {/* SVG Overlay */}
          <View 
            className="absolute inset-0"
            {...panResponderMultiColor.panHandlers}
          >
            <Svg height="100%" width="100%">
              {/* Các nét đã vẽ */}
              {strokes.map((stroke, index) => (
                <Path
                  key={index}
                  d={stroke.d}
                  stroke={stroke.color}
                  strokeWidth={4}
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}
              {/* Nét đang vẽ */}
              {currentPath ? (
                <Path
                  d={currentPath}
                  stroke={color}
                  strokeWidth={4}
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : null}
            </Svg>
          </View>
        </View>
      </View>

      {/* Bottom Toolbar */}
      <View className="bg-gray-900 px-4 py-6">
        
        {/* Color Picker */}
        <View className="flex-row justify-center mb-6 space-x-4">
          {COLORS.map((c) => (
            <TouchableOpacity
              key={c}
              onPress={() => setColor(c)}
              className={`w-8 h-8 rounded-full border-2 ${color === c ? 'border-white scale-110' : 'border-transparent'}`}
              style={{ backgroundColor: c }}
            />
          ))}
        </View>

        {/* Action Buttons */}
        <View className="flex-row justify-between px-8">
           <TouchableOpacity onPress={handleUndo} className="items-center">
             <Undo color="white" size={24} />
             <Text className="text-gray-400 text-xs mt-1">Hoàn tác</Text>
           </TouchableOpacity>

           <TouchableOpacity onPress={handleClear} className="items-center">
             <Trash2 color="#EF4444" size={24} />
             <Text className="text-red-400 text-xs mt-1">Xóa hết</Text>
           </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}
