export enum AppMode {
  UPLOAD = 'UPLOAD',
  RECORD = 'RECORD'
}

export interface TranscriptionState {
  text: string;
  isLoading: boolean;
  error: string | null;
  audioUrl: string | null;
}

export interface AudioMetadata {
  name: string;
  size: number;
  type: string;
  duration?: number;
}