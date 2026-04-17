import React, { useRef, useState, useEffect } from 'react';
import { Eraser, Pen, RotateCcw } from 'lucide-react';

interface DrawingBoardProps {
  initialData?: string;
  onChange?: (data: string) => void;
  readOnly?: boolean;
}

export default function DrawingBoard({ initialData, onChange, readOnly = false }: DrawingBoardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [isErasing, setIsErasing] = useState(false);
  const [color, setColor] = useState('#000000');
  const [lineWidth, setLineWidth] = useState(3);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
       // Only fill with white background if not initialized
       if (!initialData) {
         ctx.fillStyle = '#ffffff';
         ctx.fillRect(0, 0, canvas.width, canvas.height);
       } else {
         const img = new Image();
         img.onload = () => {
           ctx.drawImage(img, 0, 0);
         };
         img.src = initialData;
       }
    }
  }, [initialData]);

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    if (readOnly) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || readOnly) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.strokeStyle = isErasing ? '#ffffff' : color;
    ctx.lineWidth = isErasing ? lineWidth * 4 : lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    if (!readOnly && canvasRef.current && onChange) {
      onChange(canvasRef.current.toDataURL());
    }
  };

  const clearBoard = () => {
    if (readOnly) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx && onChange) {
       ctx.fillStyle = '#ffffff';
       ctx.fillRect(0, 0, canvas.width, canvas.height);
       onChange(canvas.toDataURL());
    }
  };

  return (
    <div className="flex flex-col gap-2 w-full h-full p-2" ref={containerRef}>
      {!readOnly && (
        <div className="flex items-center gap-[12px] bg-[#ffffff] py-[10px] flex-wrap border-b border-[#e0e0e0] px-2">
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="w-8 h-8 rounded-md cursor-pointer border border-[#e0e0e0] p-0 bg-[#ffffff]"
            disabled={isErasing}
          />
          <input
             type="range"
             min="1"
             max="20"
             value={lineWidth}
             onChange={(e) => setLineWidth(parseInt(e.target.value))}
             className="w-24 sm:w-32"
          />
          <div className="w-[1px] h-[20px] bg-[#e0e0e0] mx-[4px]" />
          <button
            type="button"
            onClick={() => setIsErasing(false)}
            className={`px-[12px] py-[6px] border border-[#e0e0e0] rounded-[6px] text-[12px] flex items-center gap-[6px] transition-colors cursor-pointer ${!isErasing ? 'bg-[#f3f4f6] text-[#3b82f6] font-bold border-[#3b82f6]' : 'bg-[#ffffff] hover:bg-[#f9fafb] text-[#1f2937]'}`}
            title="Brush Style"
          >
            <Pen size={14} /> Brush 
          </button>
          <button
            type="button"
            onClick={() => setIsErasing(true)}
            className={`px-[12px] py-[6px] border border-[#e0e0e0] rounded-[6px] text-[12px] flex items-center gap-[6px] transition-colors cursor-pointer ${isErasing ? 'bg-[#f3f4f6] text-[#3b82f6] font-bold border-[#3b82f6]' : 'bg-[#ffffff] hover:bg-[#f9fafb] text-[#1f2937]'}`}
            title="Eraser"
          >
            <Eraser size={14} /> Eraser
          </button>
          <div className="flex-1" />
          <button
            type="button"
            onClick={clearBoard}
            className="px-[12px] py-[6px] text-[12px] font-medium transition-colors hover:text-red-600 text-[#6b7280] flex items-center gap-[6px] cursor-pointer"
            title="Clear Board"
          >
            <RotateCcw size={14} />
            <span className="hidden sm:inline">Clear</span>
          </button>
        </div>
      )}
      <div className="flex-1 overflow-auto rounded-none flex justify-center items-center w-full h-full relative cursor-crosshair">
        <canvas
          ref={canvasRef}
          width={800}
          height={600}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseOut={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className={`bg-white max-w-full h-auto object-contain shadow-[0_2px_10px_rgba(0,0,0,0.05)] border border-[#e0e0e0]`}
          style={{ display: 'block' }}
        />
      </div>
    </div>
  );
}
