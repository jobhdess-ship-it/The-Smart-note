export type NoteType = 'composite' | 'text' | 'image' | 'drawing';

export interface Stroke {
  id: string;
  color: string;
  width: number;
  points: { x: number; y: number }[];
}

export interface NoteElement {
  id: string;
  type: 'text' | 'image' | 'sticky';
  x: number;
  y: number;
  z?: number;
  color?: string;
  width?: number;
  height?: number;
  content: string;
}

export interface Note {
  id: string;
  title: string;
  type: NoteType;
  content: string; // legacy text/image content
  folderId: string | null;
  tags: string[];
  createdAt: number;
  updatedAt: number;
  
  // New canvas data
  elements?: NoteElement[];
  strokes?: Stroke[];
  
  // App states
  isPinned?: boolean;
}

export interface Folder {
  id: string;
  name: string;
}
