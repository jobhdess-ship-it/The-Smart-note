import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'motion/react';
import { Note, Folder, NoteElement, Stroke } from '../types';
import { X, MousePointer2, Pen, Type, Image as ImageIcon, Trash2, RotateCcw, GripHorizontal, Eraser, StickyNote, ArrowUpToLine, ArrowDownToLine, Download } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import * as htmlToImage from 'html-to-image';

interface NoteEditorProps {
  initialNote: Note;
  folders: Folder[];
  onSave: (note: Note) => void;
  onCancel: () => void;
}

const resizeImage = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 1200;
        const MAX_HEIGHT = 1200;
        let width = img.width;
        let height = img.height;
        if (width > height && width > MAX_WIDTH) { height *= MAX_WIDTH / width; width = MAX_WIDTH; } 
        else if (height > MAX_HEIGHT) { width *= MAX_HEIGHT / height; height = MAX_HEIGHT; }
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = reject;
      if (e.target?.result) img.src = e.target.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

export default function NoteEditor({ initialNote, folders, onSave, onCancel }: NoteEditorProps) {
  const [note, setNote] = useState<Note>(initialNote);
  const [tagsInput, setTagsInput] = useState(initialNote.tags.join(', '));
  
  // Canvas State
  const [mode, setMode] = useState<'select' | 'draw' | 'erase'>('select');
  const [elements, setElements] = useState<NoteElement[]>(initialNote.elements || []);
  const [strokes, setStrokes] = useState<Stroke[]>(initialNote.strokes || []);
  const [editingElementId, setEditingElementId] = useState<string | null>(null);
  
  // Drawing State
  const [currentStroke, setCurrentStroke] = useState<Stroke | null>(null);
  const [drawingColor, setDrawingColor] = useState('#3b82f6');
  const [lineWidth, setLineWidth] = useState(4);
  const canvasBoardRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Initialize legacy notes into composite
  useEffect(() => {
    if (initialNote.type !== 'composite' && initialNote.content) {
      if (initialNote.type === 'text') {
        setElements([{ id: crypto.randomUUID(), type: 'text', x: 200, y: 200, content: initialNote.content }]);
      } else if (initialNote.type === 'image' || initialNote.type === 'drawing') {
        const img = new Image();
        img.onload = () => {
          setElements([{ id: crypto.randomUUID(), type: 'image', x: 200, y: 200, width: img.width > 600 ? 600 : img.width, content: initialNote.content }]);
        };
        img.src = initialNote.content;
      }
      setNote(n => ({ ...n, type: 'composite', content: '' }));
    }
  }, []);

  const handleSave = () => {
    onSave({
      ...note,
      type: 'composite',
      tags: tagsInput.split(',').map((t) => t.trim()).filter((t) => t.length > 0),
      elements,
      strokes,
      updatedAt: Date.now(),
    });
  };

  const addTextElement = () => {
    setElements([...elements, {
      id: crypto.randomUUID(),
      type: 'text',
      x: 200 + Math.random() * 50,
      y: 200 + Math.random() * 50,
      z: elements.length + 1,
      content: ''
    }]);
    setMode('select');
  };

  const addStickyNote = () => {
    setElements([...elements, {
      id: crypto.randomUUID(),
      type: 'sticky',
      x: 250 + Math.random() * 50,
      y: 250 + Math.random() * 50,
      z: elements.length + 1,
      color: '#fef3c7',
      content: 'New Sticky Note...'
    }]);
    setMode('select');
  };

  const bringForward = (id: string) => {
    setElements(els => els.map(el => el.id === id ? { ...el, z: (el.z || 1) + 1 } : el));
  };

  const sendBackward = (id: string) => {
    setElements(els => els.map(el => el.id === id ? { ...el, z: Math.max(0, (el.z || 1) - 1) } : el));
  };

  const exportCanvas = async () => {
    if (!canvasBoardRef.current) return;
    try {
      const dataUrl = await htmlToImage.toPng(canvasBoardRef.current, { backgroundColor: '#f8f9fa' });
      const link = document.createElement('a');
      link.download = `${note.title || 'Canvas_Export'}.png`;
      link.href = dataUrl;
      link.click();
    } catch (e) {
      console.error("Export failed", e);
      alert("Failed to export image.");
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const resizedDataUrl = await resizeImage(file);
      setElements([...elements, {
        id: crypto.randomUUID(),
        type: 'image',
        x: 200 + Math.random() * 100,
        y: 200 + Math.random() * 100,
        content: resizedDataUrl
      }]);
      setMode('select');
    } catch (err) {
      console.error(err);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const updateElementContent = (id: string, newContent: string) => {
    setElements(els => els.map(el => el.id === id ? { ...el, content: newContent } : el));
  };
  
  const removeElement = (id: string) => {
    setElements(els => els.filter(el => el.id !== id));
  };

  // Drawing & Erasing Handlers
  const getCanvasPoint = (e: React.PointerEvent) => {
    if (!canvasBoardRef.current) return { x: 0, y: 0 };
    const rect = canvasBoardRef.current.getBoundingClientRect();
    return {
      x: e.clientX - rect.left + canvasBoardRef.current.scrollLeft,
      y: e.clientY - rect.top + canvasBoardRef.current.scrollTop
    };
  };

  const eraseStrokesAt = (pt: {x: number, y: number}) => {
    const ERASER_RADIUS_SQ = 20 * 20;
    setStrokes(prev => prev.filter(stroke => {
      for (let i = 0; i < stroke.points.length; i++) {
        const dx = stroke.points[i].x - pt.x;
        const dy = stroke.points[i].y - pt.y;
        if (dx * dx + dy * dy < ERASER_RADIUS_SQ) {
          return false; // Remove stroke
        }
      }
      return true; // Keep stroke
    }));
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (mode === 'select') return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLButtonElement) return;
    
    e.preventDefault();
    const pt = getCanvasPoint(e);
    
    if (mode === 'draw') {
      setCurrentStroke({ id: crypto.randomUUID(), color: drawingColor, width: lineWidth, points: [pt] });
    } else if (mode === 'erase') {
      eraseStrokesAt(pt);
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (mode === 'select') return;
    e.preventDefault();
    const pt = getCanvasPoint(e);
    
    if (mode === 'draw' && currentStroke) {
      setCurrentStroke({ ...currentStroke, points: [...currentStroke.points, pt] });
    } else if (mode === 'erase' && e.buttons === 1) { // 1 means primary button is pressed
      eraseStrokesAt(pt);
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (mode === 'draw' && currentStroke) {
      setStrokes([...strokes, currentStroke]);
      setCurrentStroke(null);
    }
  };

  const generatePathData = (points: {x:number, y:number}[]) => {
    if (points.length === 0) return '';
    return `M ${points[0].x} ${points[0].y} ` + points.map(p => `L ${p.x} ${p.y}`).join(' ');
  };

  return (
    <div className="fixed inset-0 bg-[#f8f9fa] z-50 flex flex-col font-sans animate-in fade-in zoom-in-[0.98] duration-200">
      
      {/* Top Header / Menubar */}
      <header className="h-auto md:h-[70px] bg-[#ffffff] border-b border-[#e0e0e0] flex items-center px-[16px] md:px-[24px] py-[12px] md:py-0 justify-between shrink-0 shadow-sm z-30">
        
        <div className="flex flex-col flex-1 items-start w-full md:max-w-sm shrink-0">
          <div className="flex justify-between w-full items-center">
            <input
              type="text"
              placeholder="Note Title"
              value={note.title}
              onChange={(e) => setNote({ ...note, title: e.target.value })}
              className="text-[18px] md:text-[20px] font-[700] text-[#1f2937] bg-transparent border-none outline-none placeholder-[#d1d5db] w-full px-2"
            />
            {/* Mobile Actions Right */}
            <div className="flex md:hidden items-center gap-[8px] pl-2 shrink-0">
              <button onClick={exportCanvas} className="p-[6px] text-[#6b7280] hover:bg-[#f3f4f6] rounded-[6px] transition-colors" title="Export">
                <Download size={16} />
              </button>
              <button onClick={handleSave} className="px-[12px] py-[6px] bg-[#3b82f6] text-white rounded-[6px] text-[13px] font-medium transition-colors">
                Save
              </button>
              <button onClick={onCancel} className="p-[6px] text-[#6b7280] hover:bg-[#f3f4f6] rounded-[6px] transition-colors" title="Close">
                <X size={18} />
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2 md:gap-4 px-2 w-full mt-2 md:mt-0">
            <input
              type="text"
              placeholder="Tags (csv)..."
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              className="w-1/2 text-[12px] bg-transparent outline-none placeholder-[#9ca3af] border-b border-transparent focus:border-[#e0e0e0]"
            />
            <select
              value={note.folderId || ''}
              onChange={(e) => setNote({ ...note, folderId: e.target.value || null })}
              className="w-1/2 text-[12px] bg-transparent outline-none text-[#6b7280]"
            >
              <option value="">No Folder</option>
              {folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </div>
        </div>

        {/* Toolbar Center (Mobile Fixed Bottom, Desktop Static Center) */}
        <div className="fixed bottom-[16px] left-[16px] right-[16px] md:static md:flex-1 flex overflow-x-auto justify-start md:justify-center items-center gap-[6px] z-40 bg-[#ffffff] md:bg-transparent shadow-lg md:shadow-none p-[8px] md:p-0 rounded-[12px] md:rounded-none border border-[#e0e0e0] md:border-none scrollbar-hide">
          <div className="flex bg-[#f3f4f6] p-[4px] rounded-[8px] gap-[2px] shrink-0">
            <button 
              onClick={() => setMode('select')} 
              title="Select & Move Objects"
              className={`p-[8px] rounded-[6px] flex items-center gap-2 text-[13px] font-medium transition-colors cursor-pointer ${mode === 'select' ? 'bg-[#ffffff] shadow-sm text-[#3b82f6]' : 'text-[#6b7280] hover:bg-[#e5e7eb]'}`}
            >
              <MousePointer2 size={16} /> <span className="hidden md:inline">Select</span>
            </button>
            <button 
              onClick={() => setMode('draw')} 
              title="Draw Strokes"
              className={`p-[8px] rounded-[6px] flex items-center gap-2 text-[13px] font-medium transition-colors cursor-pointer ${mode === 'draw' ? 'bg-[#ffffff] shadow-sm text-[#3b82f6]' : 'text-[#6b7280] hover:bg-[#e5e7eb]'}`}
            >
              <Pen size={16} /> <span className="hidden md:inline">Draw</span>
            </button>
            <button 
              onClick={() => setMode('erase')} 
              title="Eraser (Remove Strokes)"
              className={`p-[8px] rounded-[6px] flex items-center gap-2 text-[13px] font-medium transition-colors cursor-pointer ${mode === 'erase' ? 'bg-[#ffffff] shadow-sm text-[#3b82f6]' : 'text-[#6b7280] hover:bg-[#e5e7eb]'}`}
            >
              <Eraser size={16} /> <span className="hidden md:inline">Erase</span>
            </button>
            
            {(mode === 'draw' || mode === 'erase') && (
              <div className="flex items-center gap-[6px] ml-2 pl-[6px] border-l border-[#d1d5db]">
                 <input 
                   type="color" 
                   value={drawingColor} 
                   onChange={e => setDrawingColor(e.target.value)} 
                   disabled={mode === 'erase'}
                   className={`w-[24px] h-[24px] border-none p-0 bg-transparent rounded-full shrink-0 ${mode === 'erase' ? 'opacity-50' : 'cursor-pointer'}`} 
                  />
                 <input 
                   type="range" 
                   min="2" max="20" 
                   value={lineWidth} 
                   onChange={e => setLineWidth(parseInt(e.target.value))} 
                   disabled={mode === 'erase'}
                   className={`w-[60px] hidden sm:block ${mode === 'erase' ? 'opacity-50' : ''}`} 
                 />
              </div>
            )}
          </div>

          <div className="h-[24px] w-[1px] bg-[#e0e0e0] mx-[4px] md:mx-[8px] shrink-0" />

          <button onClick={addTextElement} className="p-[8px] border border-[#e0e0e0] rounded-[6px] bg-[#ffffff] hover:bg-[#f9fafb] text-[#6b7280] transition-colors cursor-pointer shrink-0" title="Add Text">
             <Type size={18} />
          </button>

          <button onClick={addStickyNote} className="p-[8px] border border-[#e0e0e0] rounded-[6px] bg-[#ffffff] hover:bg-[#f9fafb] text-[#6b7280] transition-colors cursor-pointer shrink-0" title="Add Sticky Note">
             <StickyNote size={18} />
          </button>
          
          <button onClick={() => fileInputRef.current?.click()} className="p-[8px] border border-[#e0e0e0] rounded-[6px] bg-[#ffffff] hover:bg-[#f9fafb] text-[#6b7280] transition-colors cursor-pointer shrink-0" title="Add Image">
             <ImageIcon size={18} />
          </button>
          <input type="file" accept="image/*" onChange={handleImageUpload} ref={fileInputRef} className="hidden" />

          <button onClick={() => setStrokes([])} className="p-[8px] border border-[#e0e0e0] rounded-[6px] bg-[#ffffff] hover:bg-red-50 text-red-500 transition-colors ml-[4px] cursor-pointer shrink-0" title="Clear All Drawings">
             <RotateCcw size={18} />
          </button>
        </div>

        {/* Desktop Actions Right */}
        <div className="hidden md:flex flex-1 justify-end items-center gap-[12px] shrink-0">
          <button onClick={exportCanvas} className="p-[8px] text-[#6b7280] hover:text-[#1f2937] hover:bg-[#f3f4f6] rounded-[6px] cursor-pointer transition-colors" title="Export as PNG Image">
            <Download size={18} />
          </button>
          <button onClick={onCancel} className="p-[8px] text-[#6b7280] hover:text-[#1f2937] hover:bg-[#f3f4f6] rounded-[6px] cursor-pointer transition-colors">
            Cancel
          </button>
          <button onClick={handleSave} className="px-[16px] py-[8px] bg-[#3b82f6] text-white rounded-[6px] text-[14px] font-medium hover:bg-blue-600 transition-colors cursor-pointer">
            Save Note
          </button>
        </div>
      </header>

      {/* Infinite Canvas Area */}
      <div 
        ref={canvasBoardRef}
        className="flex-1 overflow-auto bg-[#e5e7eb] relative select-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
        style={{ touchAction: (mode === 'draw' || mode === 'erase') ? 'none' : 'auto' }}
      >
        {/* We use a large predefined square instead of pure infinite for simplicity */}
        <div className="w-[4000px] h-[4000px] bg-white relative shadow-sm border border-[#d1d5db] m-[20px] rounded-[12px] overflow-hidden bg-[radial-gradient(#e0e0e0_1px,transparent_1px)] [background-size:20px_20px]">
          
          {/* Drawing Layer (SVG) */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none z-10">
            {strokes.map(s => (
               <path key={s.id} d={generatePathData(s.points)} stroke={s.color} strokeWidth={s.width} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            ))}
            {currentStroke && (
               <path d={generatePathData(currentStroke.points)} stroke={currentStroke.color} strokeWidth={currentStroke.width} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            )}
          </svg>

          {/* Interactive Elements Layer */}
          <div className={`absolute inset-0 w-full h-full ${mode === 'select' ? 'pointer-events-auto' : 'pointer-events-none'} z-20`}>
            {elements.map(el => (
              <motion.div
                key={el.id}
                drag={mode === 'select'}
                dragMomentum={false}
                initial={{ x: el.x, y: el.y }}
                onDragEnd={(_, info) => {
                   const nx = el.x + info.offset.x;
                   const ny = el.y + info.offset.y;
                   setElements(els => els.map(e => e.id === el.id ? { ...e, x: nx, y: ny } : e));
                }}
                className={`absolute group bg-white/80 backdrop-blur-sm rounded-[8px] min-w-[200px] p-[8px] ${mode === 'select' ? 'hover:shadow-md border border-transparent hover:border-[#3b82f6]' : ''} ${el.type === 'sticky' ? 'bg-[#fef3c7]/90 backdrop-blur-none border-none' : ''}`}
                style={{ touchAction: mode === 'select' ? 'none' : 'auto', zIndex: el.z || 1 }}
              >
                {/* Drag Handle & Layer Overlay - only visible in 'select' mode */}
                <div 
                  className={`absolute -top-[36px] left-0 bg-[#ffffff] shadow-sm border border-[#e0e0e0] rounded-[6px] p-[4px] items-center gap-[2px] md:gap-[4px] transition-opacity duration-200 z-50 flex ${mode === 'select' ? 'opacity-100 md:opacity-0 group-hover:opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
                  onPointerDown={e => e.stopPropagation()} // allows interaction with the controls without dragging
                >
                  <div className="cursor-grab text-[#9ca3af] hover:text-[#1f2937] p-[4px] active:cursor-grabbing" title="Drag to move" style={{ touchAction: 'none' }}>
                     <GripHorizontal size={18} />
                  </div>
                  <div className="h-[14px] w-[1px] bg-[#e0e0e0] mx-[2px]" />
                  <button 
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); bringForward(el.id); }} 
                    className="text-[#9ca3af] hover:text-[#3b82f6] p-[4px] rounded-[4px] cursor-pointer transition-colors"
                    title="Bring Forward"
                  >
                    <ArrowUpToLine size={16} />
                  </button>
                  <button 
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); sendBackward(el.id); }} 
                    className="text-[#9ca3af] hover:text-[#3b82f6] p-[4px] rounded-[4px] cursor-pointer transition-colors"
                    title="Send Backward"
                  >
                    <ArrowDownToLine size={16} />
                  </button>
                  <div className="h-[14px] w-[1px] bg-[#e0e0e0] mx-[2px]" />
                  <button 
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); removeElement(el.id); }} 
                    className="bg-red-50 text-red-500 hover:bg-red-500 hover:text-white p-[4px] rounded-[4px] cursor-pointer transition-colors ml-1"
                    title="Delete Element"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
                
                {(el.type === 'text' || el.type === 'sticky') && (
                  <div 
                    className={`w-full min-w-[150px] md:min-w-[200px] min-h-[80px] md:min-h-[100px] rounded-[6px] transition-all cursor-text
                      ${el.type === 'sticky' ? 'p-[12px] md:p-[16px] text-[#92400e]' : 'bg-[#f8f9fa] border border-dashed border-[#d1d5db] p-[12px] text-[#1f2937]'}`}
                    onClick={(e) => {
                      if (mode === 'select') {
                        e.stopPropagation();
                        setEditingElementId(el.id);
                      }
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      setEditingElementId(el.id);
                      setMode('select');
                    }}
                  >
                    {editingElementId === el.id ? (
                      <textarea
                        value={el.content}
                        autoFocus
                        onChange={(e) => updateElementContent(el.id, e.target.value)}
                        onBlur={() => setEditingElementId(null)}
                        onPointerDown={e => e.stopPropagation()} 
                        placeholder="Type Markdown or text..."
                        className="w-full h-full min-h-[80px] md:min-h-[100px] bg-transparent outline-none text-[14px] md:text-[16px] leading-[1.5] resize-y font-mono"
                      />
                    ) : (
                      <div className="cursor-pointer prose prose-sm max-w-none break-words" onPointerDown={e => e.stopPropagation()}>
                         <ReactMarkdown>{el.content === '' ? '*Tap to edit*' : el.content}</ReactMarkdown>
                      </div>
                    )}
                  </div>
                )}

                {el.type === 'image' && (
                  <img 
                    src={el.content} 
                    alt="Canvas Element" 
                    draggable={false}
                    className="max-w-[800px] max-h-[800px] rounded-[6px] pointer-events-none border border-[#e0e0e0] shadow-sm" 
                    style={{ width: el.width || 'auto' }}
                  />
                )}
              </motion.div>
            ))}
          </div>

        </div>
      </div>
    </div>
  );
}
