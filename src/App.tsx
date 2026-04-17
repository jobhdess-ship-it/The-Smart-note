import React, { useState, useMemo } from 'react';
import { Search, Plus, Folder as FolderIcon, Hash, Edit3, Image as ImageIcon, Type, Trash2, Menu, X, AlignLeft, Download, Upload as UploadIcon, Moon, Sun, Pin, PinOff } from 'lucide-react';
import { useLocalStorage } from './hooks/useLocalStorage';
import { Note, Folder, NoteType } from './types';
import NoteEditor from './components/NoteEditor';
import DrawingBoard from './components/DrawingBoard';

export default function App() {
  const [notes, setNotes] = useLocalStorage<Note[]>('notes', []);
  const [folders, setFolders] = useLocalStorage<Folder[]>('folders', []);
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useLocalStorage('darkMode', false);

  // Derived state
  const tags = Array.from(new Set(notes.flatMap(n => n.tags))).sort();

  const filteredNotes = useMemo(() => {
    return notes
      .filter(n => (selectedFolder ? n.folderId === selectedFolder : true))
      .filter(n => (selectedTag ? n.tags.includes(selectedTag) : true))
      .filter(n => 
        searchQuery 
        ? n.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
          (n.type === 'text' && n.content.toLowerCase().includes(searchQuery.toLowerCase()))
        : true
      )
      .sort((a, b) => {
        if (a.isPinned && !b.isPinned) return -1;
        if (!a.isPinned && b.isPinned) return 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [notes, selectedFolder, selectedTag, searchQuery]);

  // Actions
  const createFolder = () => {
    const name = window.prompt("New folder name:");
    if (name && name.trim()) {
      const newFolder: Folder = { id: crypto.randomUUID(), name: name.trim() };
      setFolders([...folders, newFolder]);
    }
  };

  const deleteFolder = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm("Are you sure you want to delete this folder? Notes inside will become unorganized.")) {
      setFolders(folders.filter(f => f.id !== id));
      setNotes(notes.map(n => n.folderId === id ? { ...n, folderId: null } : n));
      if (selectedFolder === id) setSelectedFolder(null);
    }
  };

  const createNote = () => {
    const newNote: Note = {
      id: crypto.randomUUID(),
      title: '',
      type: 'composite',
      content: '',
      folderId: selectedFolder,
      tags: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
      elements: [],
      strokes: []
    };
    setEditingNote(newNote);
  };

  const saveNote = (note: Note) => {
    const isNew = !notes.some(n => n.id === note.id);
    if (isNew) {
      setNotes([note, ...notes]);
    } else {
      setNotes(notes.map(n => n.id === note.id ? note : n));
    }
    setEditingNote(null);
  };

  const deleteNote = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm("Delete this note permanently?")) {
      setNotes(notes.filter(n => n.id !== id));
    }
  };

  const togglePin = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setNotes(notes.map(n => n.id === id ? { ...n, isPinned: !n.isPinned } : n));
  };

  const exportData = () => {
    const data = { notes, folders };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexus_notes_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string);
        if (data.notes && data.folders) {
          setNotes(data.notes);
          setFolders(data.folders);
        }
      } catch (err) {
        alert("Invalid backup file format.");
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const formatDate = (ms: number) => {
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(ms));
  };

  const NavItem = ({ active, onClick, icon, label, children }: any) => (
    <button
      onClick={onClick}
      className={`w-full flex items-center justify-between px-6 py-[10px] text-[14px] font-medium transition-colors ${
        active 
          ? 'bg-[#eff6ff] text-[#3b82f6] border-r-[3px] border-[#3b82f6]' 
          : 'text-[#1f2937] hover:bg-[#f9fafb] border-r-[3px] border-transparent'
      }`}
    >
      <div className="flex items-center gap-[12px]">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      {children}
    </button>
  );

  return (
    <div className="h-screen w-full bg-[#f8f9fa] text-[#1f2937] md:grid md:grid-cols-[260px_1fr] md:grid-rows-[60px_1fr] flex flex-col overflow-hidden font-sans">
      
      {/* Mobile Sidebar Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/50 z-20 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Header/Search Area */}
      <header className="md:col-span-2 md:row-start-1 h-[60px] bg-[#ffffff] border-b border-[#e0e0e0] flex items-center px-[24px] justify-between z-10 shrink-0">
        <div className="flex items-center gap-4">
          <button className="md:hidden text-[#6b7280] hover:text-[#1f2937]" onClick={() => setIsSidebarOpen(true)}>
            <Menu size={24} />
          </button>
          <div className="font-[800] text-[1.25rem] tracking-[-0.5px] text-[#3b82f6] flex items-center gap-[8px] uppercase">
            <span className="hidden sm:inline">NEXUS NOTES</span>
            <span className="sm:hidden">NEXUS</span>
          </div>
        </div>

        <div className="flex-[0_1_500px] relative hidden sm:block mx-4">
          <input
            type="text"
            placeholder="Search your notes, drawings, or tags..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full px-[16px] py-[10px] rounded-[8px] border border-[#e0e0e0] bg-[#f8f9fa] text-[14px] text-[#1f2937] outline-none focus:border-[#3b82f6] transition-colors"
          />
        </div>

        <div className="flex items-center gap-[12px] shrink-0">
          <button onClick={() => createNote()} className="px-[20px] py-[10px] border-none text-[14px] bg-[#3b82f6] text-white flex items-center gap-[6px] hover:bg-blue-600 cursor-pointer rounded-[6px] transition-colors" title="New Note">
            <span className="hidden sm:inline">+ New Note Builder</span>
            <Plus size={16} className="sm:hidden" />
          </button>
        </div>
      </header>

      {/* Sidebar */}
      <aside className={`
        fixed md:static inset-y-0 left-0 w-[260px] bg-[#ffffff] border-r border-[#e0e0e0] py-[24px] flex flex-col z-30 transition-transform duration-300
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
        md:row-start-2 md:col-start-1
      `}>
        <div className="flex-1 overflow-y-auto w-full">
          
          <nav className="mb-[32px]">
            <div className="px-[24px] text-[11px] uppercase tracking-[1.5px] text-[#6b7280] mb-[12px] font-[700] flex justify-between items-center">
              Folders
              <button onClick={createFolder} className="hover:text-[#3b82f6] transition-colors cursor-pointer" title="New Folder">
                <Plus size={14} />
              </button>
            </div>
            <NavItem
              active={selectedFolder === null && selectedTag === null}
              onClick={() => { setSelectedFolder(null); setSelectedTag(null); setIsSidebarOpen(false); }}
              icon={<FolderIcon size={16} className={selectedFolder === null && selectedTag === null ? "text-[#3b82f6]" : "text-[#6b7280]"} />}
              label="All Notes"
            />
            {folders.map(f => (
              <NavItem
                key={f.id}
                active={selectedFolder === f.id}
                onClick={() => { setSelectedFolder(f.id); setSelectedTag(null); setIsSidebarOpen(false); }}
                icon={<FolderIcon size={16} className={selectedFolder === f.id ? "text-[#3b82f6]" : "text-[#6b7280]"} />}
                label={f.name}
              >
                 <button 
                   onClick={(e) => deleteFolder(f.id, e)} 
                   className="text-[#e0e0e0] hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity p-1 cursor-pointer"
                 >
                   <Trash2 size={14} />
                 </button>
              </NavItem>
            ))}
          </nav>

          <nav className="mb-[32px]">
            <div className="px-[24px] text-[11px] uppercase tracking-[1.5px] text-[#6b7280] mb-[12px] font-[700]">
              Tags
            </div>
            <div className="px-[24px] flex flex-wrap gap-[8px]">
              {tags.map(tag => (
                <button
                  key={tag}
                  onClick={() => { setSelectedTag(tag === selectedTag ? null : tag); setIsSidebarOpen(false); }}
                  className={`px-[10px] py-[4px] rounded-[4px] text-[12px] cursor-pointer transition-colors ${
                    tag === selectedTag 
                      ? 'bg-[#3b82f6] text-white' 
                      : 'bg-[#f3f4f6] text-[#6b7280] hover:bg-[#e5e7eb]'
                  }`}
                >
                  #{tag}
                </button>
              ))}
              {tags.length === 0 && (
                <div className="text-[12px] text-[#6b7280] italic w-full">No tags yet.</div>
              )}
            </div>
          </nav>

          <nav className="mb-[32px]">
            <div className="px-[24px] text-[11px] uppercase tracking-[1.5px] text-[#6b7280] mb-[12px] font-[700]">
              Settings & Data
            </div>
            <div className="px-[24px] flex flex-col gap-[8px]">
              <button 
                onClick={exportData} 
                className="px-[12px] py-[8px] bg-[#f3f4f6] hover:bg-[#e5e7eb] text-[#1f2937] text-[13px] font-medium rounded-[6px] w-full text-left flex items-center gap-[8px] transition-colors cursor-pointer"
              >
                <Download size={14} className="text-[#6b7280]" /> Backup Data
              </button>
              <label 
                className="px-[12px] py-[8px] bg-[#f3f4f6] hover:bg-[#e5e7eb] text-[#1f2937] text-[13px] font-medium rounded-[6px] w-full text-left flex items-center gap-[8px] transition-colors cursor-pointer"
              >
                <UploadIcon size={14} className="text-[#6b7280]" /> Restore Backup
                <input type="file" accept=".json" onChange={importData} className="hidden" />
              </label>
              <button 
                onClick={() => setDarkMode(!darkMode)} 
                className="px-[12px] py-[8px] bg-[#f3f4f6] hover:bg-[#e5e7eb] text-[#1f2937] text-[13px] font-medium rounded-[6px] w-full text-left flex items-center gap-[8px] transition-colors cursor-pointer mt-[8px]"
              >
                {darkMode ? <Sun size={14} className="text-[#6b7280]" /> : <Moon size={14} className="text-[#6b7280]" />}
                {darkMode ? "Light Mode" : "Dark Mode"}
              </button>
            </div>
          </nav>

        </div>
      </aside>

      {/* Main Content Areas */}
      <main className="md:row-start-2 md:col-start-2 bg-[#ffffff] flex flex-col min-w-0 overflow-y-auto relative h-full w-full">
        
        <div className="sm:hidden p-[20px] bg-[#ffffff] border-b border-[#e0e0e0]">
           <input
              type="text"
              placeholder="Search notes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-[16px] py-[10px] rounded-[8px] border border-[#e0e0e0] bg-[#f8f9fa] text-[14px] text-[#1f2937] outline-none focus:border-[#3b82f6] transition-colors"
            />
        </div>

        <div className="w-full h-full flex flex-col lg:flex-row">
           <div className="flex-1 p-[20px] lg:p-[40px] overflow-y-auto bg-[#f8f9fa] border-r border-[#e0e0e0]">
              
              <div className="mb-6 flex items-center justify-between">
                <h1 className="text-[24px] font-bold text-[#1f2937] capitalize">
                  {searchQuery ? "Search Results" : selectedFolder ? folders.find(f => f.id === selectedFolder)?.name : selectedTag ? `#${selectedTag}` : "All Notes"}
                </h1>
                <span className="text-[#6b7280] text-[13px] font-medium">{filteredNotes.length} notes</span>
              </div>

              {filteredNotes.length === 0 ? (
                <div className="text-center py-20 bg-[#ffffff] border border-[#e0e0e0] rounded-lg">
                  <p className="text-[#6b7280] max-w-sm mx-auto">
                    {searchQuery ? "Try searching with different keywords." : "No notes found in this view."}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-0 border-t border-l border-[#e0e0e0]">
                  {filteredNotes.map(note => (
                    <div 
                      key={note.id} 
                      onClick={() => setEditingNote(note)}
                      className="group flex flex-col bg-[#ffffff] border-b border-r border-[#e0e0e0] hover:shadow-[inset_4px_0_0_#3b82f6] transition-all cursor-pointer h-[220px] overflow-hidden"
                    >
                      <div className="p-[20px] pb-[10px] flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0 flex items-center gap-[8px]">
                          {note.isPinned && <Pin size={14} className="text-[#3b82f6] shrink-0" fill="#3b82f6" />}
                          <h3 className="font-semibold text-[15px] text-[#1f2937] mb-0 truncate">
                            {note.title || "Untitled Note"}
                          </h3>
                        </div>
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button 
                            onClick={(e) => togglePin(note.id, e)}
                            className={`p-1 cursor-pointer transition-colors ${note.isPinned ? 'text-[#3b82f6] hover:text-blue-600' : 'text-[#9ca3af] hover:text-[#1f2937]'}`}
                            title={note.isPinned ? "Unpin Note" : "Pin Note"}
                          >
                            {note.isPinned ? <PinOff size={16} /> : <Pin size={16} />}
                          </button>
                          <button 
                            onClick={(e) => deleteNote(note.id, e)}
                            className="text-[#9ca3af] hover:text-red-500 transition-colors p-1 cursor-pointer"
                            title="Delete Note"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>

                      <div className="flex-1 px-[20px] overflow-hidden relative pb-[8px]">
                        {note.type === 'composite' ? (
                          <div className="w-full h-full relative overflow-hidden text-[#6b7280] text-[13px] leading-[1.4]">
                            {note.elements && note.elements.length > 0 ? (
                               <p className="line-clamp-4 whitespace-pre-wrap">
                                 {note.elements.find(el => el.type === 'text')?.content || 'Contains Visual Content'}
                               </p>
                             ) : note.strokes && note.strokes.length > 0 ? (
                               <p className="italic text-[#9ca3af]">Hand-drawn sketch</p>
                             ) : (
                               <p className="italic text-[#9ca3af]">Empty note</p>
                             )
                            }
                          </div>
                        ) : note.type === 'text' ? (
                          <p className="text-[#6b7280] text-[13px] whitespace-pre-wrap leading-[1.4] line-clamp-4">
                            {note.content || <span className="italic text-[#9ca3af]">Empty note</span>}
                          </p>
                        ) : note.type === 'image' ? (
                          <div className="absolute inset-0 w-full h-full px-[20px]">
                             <div className="w-full h-full bg-[#e5e7eb] rounded-[8px] flex items-center justify-center overflow-hidden">
                               {note.content ? (
                                 <img src={note.content} alt={note.title} className="w-full h-full object-cover" />
                               ) : (
                                 <ImageIcon className="text-[#9ca3af]" size={24} />
                               )}
                             </div>
                          </div>
                        ) : (
                          <div className="absolute inset-0 w-full h-full px-[20px]">
                             <div className="w-full h-full bg-[#e5e7eb] rounded-[8px] flex items-center justify-center text-[#9ca3af]">
                                Legacy Drawing
                             </div>
                          </div>
                        )}
                        
                        {/* Gradient overlay for fade out effect */}
                        <div className="absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-t from-[#ffffff] to-transparent pointer-events-none" />
                      </div>
                      
                      <div className="px-[20px] py-[15px] text-[11px] text-[#6b7280] flex items-center gap-[6px]">
                         <span className="h-[8px] w-[8px] bg-[#10b981] rounded-full"></span>
                         <span>{formatDate(note.updatedAt)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
           </div>
        </div>

        {/* Mobile floating action buttons */}
        <div className="fixed bottom-6 right-6 md:hidden flex flex-col gap-3">
          <button 
            onClick={() => createNote()} 
            className="w-14 h-14 bg-[#3b82f6] text-white rounded-full shadow-xl flex items-center justify-center hover:bg-blue-600 transition-colors"
          >
            <Plus size={24} />
          </button>
        </div>
      </main>

      {/* Editor Modal */}
      {editingNote && (
        <NoteEditor
          initialNote={editingNote}
          folders={folders}
          onSave={saveNote}
          onCancel={() => setEditingNote(null)}
        />
      )}

      {/* Dynamic Dark Mode Theme injection */}
      {darkMode && (
        <style>{`
          .bg-\\[\\#ffffff\\] { background-color: #1f2937 !important; }
          .bg-\\[\\#f8f9fa\\] { background-color: #111827 !important; }
          .bg-\\[\\#f3f4f6\\] { background-color: #374151 !important; }
          .bg-\\[\\#e5e7eb\\] { background-color: #4b5563 !important; }
          
          .text-\\[\\#1f2937\\] { color: #f9fafb !important; }
          .text-\\[\\#6b7280\\] { color: #9ca3af !important; }
          .text-\\[\\#9ca3af\\] { color: #6b7280 !important; }
          
          .border-\\[\\#e0e0e0\\] { border-color: #374151 !important; }
          .border-\\[\\#d1d5db\\] { border-color: #4b5563 !important; }
          
          .from-\\[\\#ffffff\\] { --tw-gradient-from: #1f2937 !important; }
          
          /* Specialized inputs */
          input::placeholder, textarea::placeholder { color: #6b7280 !important; }
        `}</style>
      )}
      
    </div>
  );
}
