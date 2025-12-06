import React, { useRef, useEffect, useState } from 'react';
import { VI } from '../lang/vi';

interface AnnotationCanvasProps {
  imageUrl: string;
  onSave: (dataUrl: string) => void;
  onCancel: () => void;
}

export const AnnotationCanvas: React.FC<AnnotationCanvasProps> = ({ imageUrl, onSave, onCancel }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [ctx, setCtx] = useState<CanvasRenderingContext2D | null>(null);
  const [imageLoaded, setImageLoaded] = useState(false);

  // Load image onto canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const context = canvas.getContext('2d');
    if (!context) return;
    setCtx(context);

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = imageUrl;
    img.onload = () => {
      // Calculate aspect ratio to fit within a reasonable workspace
      const maxWidth = 800;
      const scale = Math.min(1, maxWidth / img.width);
      
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      
      context.drawImage(img, 0, 0, canvas.width, canvas.height);
      setImageLoaded(true);
      
      // Setup drawing style
      context.lineWidth = 4;
      context.lineCap = 'round';
      context.strokeStyle = '#EF4444'; // Red color
    };
  }, [imageUrl]);

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!ctx) return;
    setIsDrawing(true);
    const { x, y } = getCoordinates(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !ctx) return;
    const { x, y } = getCoordinates(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!ctx) return;
    ctx.closePath();
    setIsDrawing(false);
  };

  const getCoordinates = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    
    const rect = canvas.getBoundingClientRect();
    let clientX, clientY;

    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = (e as React.MouseEvent).clientX;
      clientY = (e as React.MouseEvent).clientY;
    }

    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    };
  };

  const handleSave = () => {
    if (canvasRef.current) {
      const dataUrl = canvasRef.current.toDataURL('image/png');
      onSave(dataUrl);
    }
  };

  return (
    <div className="flex flex-col items-center bg-gray-900 p-4 rounded-lg overflow-hidden h-full">
      <div className="flex justify-between w-full mb-2 text-white">
        <h3 className="font-bold text-lg">{VI.bill.annotateTool}</h3>
        <div className="space-x-2">
           <button onClick={onCancel} className="px-3 py-1 bg-gray-600 rounded hover:bg-gray-500 text-sm">{VI.common.cancel}</button>
           <button onClick={handleSave} className="px-3 py-1 bg-blue-600 rounded hover:bg-blue-500 text-sm font-bold">{VI.common.save}</button>
        </div>
      </div>
      
      {!imageLoaded && <div className="text-white animate-pulse">{VI.common.loading}</div>}
      
      <div className="relative border-2 border-dashed border-gray-600 rounded overflow-hidden touch-none">
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className="bg-white max-w-full max-h-[70vh] cursor-crosshair"
        />
      </div>
      <p className="text-gray-400 text-xs mt-2 text-center w-full">
        * Vẽ trực tiếp lên ảnh để ghi chú (Màu đỏ)
      </p>
    </div>
  );
};
