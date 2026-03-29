import React, { useState, useEffect } from 'react';
import { Mic, Upload, Sparkles, Layout, Download, AlertCircle, Info } from 'lucide-react';
import { AppMode, TranscriptionState } from './types';
import { transcribeAudio, blobToBase64 } from './services/geminiService';
import AudioRecorder from './components/AudioRecorder';
import FileUploader from './components/FileUploader';
import TranscriptionResult from './components/TranscriptionResult';

const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>(AppMode.RECORD);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  
  const [transcriptionState, setTranscriptionState] = useState<TranscriptionState>({
    text: '',
    isLoading: false,
    error: null,
    audioUrl: null
  });

  // Handle PWA Install Prompt
  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  useEffect(() => {
      return () => {
          if (transcriptionState.audioUrl) {
              URL.revokeObjectURL(transcriptionState.audioUrl);
          }
      }
  }, [transcriptionState.audioUrl]);

  const handleFileSelect = (file: File) => {
    setSelectedFile(file);
    setRecordedBlob(null);
    setTranscriptionState(prev => ({ ...prev, error: null }));
  };

  const handleRecordingReady = (blob: Blob) => {
    setRecordedBlob(blob);
    setSelectedFile(null);
    setTranscriptionState(prev => ({ ...prev, error: null }));
  };

  const handleTextChange = (newText: string) => {
    setTranscriptionState(prev => ({
      ...prev,
      text: newText
    }));
  };

  const handleProcessAudio = async () => {
    const audioSource = mode === AppMode.UPLOAD ? selectedFile : recordedBlob;

    if (!audioSource || audioSource.size === 0) {
      alert("Please provide a valid audio file or record some audio first.");
      return;
    }

    const audioUrl = URL.createObjectURL(audioSource);

    setTranscriptionState({
      text: '',
      isLoading: true,
      error: null,
      audioUrl: audioUrl
    });

    try {
      const base64 = await blobToBase64(audioSource);
      
      if (!base64 || base64.length < 50) {
        throw new Error("The audio data generated was invalid. Please try recording again.");
      }
      
      let mimeType = audioSource.type;
      
      // Standardize common types that might confuse the proxy
      if ((!mimeType || mimeType === "" || mimeType === "application/octet-stream") && audioSource instanceof File) {
         const ext = audioSource.name.split('.').pop()?.toLowerCase();
         if (ext === 'mp3') mimeType = 'audio/mpeg';
         else if (ext === 'wav') mimeType = 'audio/wav';
         else if (ext === 'm4a') mimeType = 'audio/mp4';
         else if (ext === 'aac') mimeType = 'audio/aac';
         else if (ext === 'ogg') mimeType = 'audio/ogg';
         else if (ext === 'webm') mimeType = 'audio/webm';
         else if (ext === 'amr') mimeType = 'audio/amr';
         else if (ext === 'mp4') mimeType = 'video/mp4';
         else mimeType = 'audio/wav';
      }

      const result = await transcribeAudio(base64, mimeType);
      
      setTranscriptionState(prev => ({
        ...prev,
        isLoading: false,
        text: result
      }));

    } catch (error: any) {
      setTranscriptionState(prev => ({
        ...prev,
        isLoading: false,
        error: error.message || "An unexpected error occurred during transcription."
      }));
    }
  };

  const clearAll = () => {
    setSelectedFile(null);
    setRecordedBlob(null);
    setTranscriptionState({
      text: '',
      isLoading: false,
      error: null,
      audioUrl: null
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <nav className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-2">
              <div className="bg-blue-600 p-2 rounded-lg text-white">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900 leading-tight">Dagem Scribe AI</h1>
                <p className="text-xs text-slate-500 hidden sm:block">Journalist Voice Transcription</p>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              {deferredPrompt && (
                <button 
                  onClick={handleInstallClick}
                  className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 text-blue-600 rounded-full text-sm font-medium hover:bg-blue-100 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Install App
                </button>
              )}
              <div className="text-sm text-slate-500 flex items-center gap-1">
                  <Layout className="w-4 h-4" />
                  <span className="hidden sm:inline">v1.2.4</span>
              </div>
            </div>
          </div>
        </div>
      </nav>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full">
          <div className="lg:col-span-5 flex flex-col gap-6">
            <div className="bg-white p-1 rounded-xl shadow-sm border border-slate-200 flex">
              <button
                onClick={() => setMode(AppMode.RECORD)}
                className={`flex-1 py-3 px-4 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-all ${
                  mode === AppMode.RECORD 
                    ? 'bg-blue-600 text-white shadow-md' 
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Mic className="w-4 h-4" />
                Record Voice
              </button>
              <button
                onClick={() => setMode(AppMode.UPLOAD)}
                className={`flex-1 py-3 px-4 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-all ${
                  mode === AppMode.UPLOAD 
                    ? 'bg-blue-600 text-white shadow-md' 
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Upload className="w-4 h-4" />
                Upload File
              </button>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 flex flex-col gap-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-slate-800">
                  {mode === AppMode.RECORD ? 'Voice Recorder' : 'File Upload'}
                </h2>
                <span className="text-xs font-medium px-2 py-1 bg-green-50 text-green-600 rounded">
                  Amharic Optimized
                </span>
              </div>

              <div className="min-h-[250px] flex items-center justify-center">
                {mode === AppMode.RECORD ? (
                  <AudioRecorder 
                    onAudioReady={handleRecordingReady} 
                    disabled={transcriptionState.isLoading}
                  />
                ) : (
                  <FileUploader 
                    onFileSelect={handleFileSelect} 
                    selectedFile={selectedFile}
                    onClear={() => setSelectedFile(null)}
                  />
                )}
              </div>

              <button
                onClick={handleProcessAudio}
                disabled={(!selectedFile && !recordedBlob) || transcriptionState.isLoading}
                className="w-full py-4 bg-slate-900 text-white rounded-xl font-semibold text-lg shadow-lg hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
              >
                {transcriptionState.isLoading ? (
                    <div className="flex items-center gap-2">
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                        <span>Transcribing...</span>
                    </div>
                ) : (
                    <>
                        <Sparkles className="w-5 h-5 text-yellow-400" />
                        Transcribe Now
                    </>
                )}
              </button>

              <div className="bg-amber-50 p-4 rounded-xl border border-amber-100 flex gap-3 text-sm text-amber-800">
                <Info className="w-5 h-5 flex-shrink-0 text-amber-600" />
                <div>
                  <p className="font-semibold mb-1">Important Note for Large Files</p>
                  <p className="text-xs leading-relaxed opacity-90">
                    While we support up to 25MB, files larger than 15MB may encounter server timeouts. 
                    If you get an error, please split the recording into smaller parts.
                  </p>
                </div>
              </div>
              
              <div className="text-xs text-slate-400 text-center px-4">
                Supported formats: MP3, WAV, M4A, AAC, OGG. <br/>
                Max file size: 25MB (Optimized for &lt;15MB).
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 h-full">
            <TranscriptionResult 
              state={transcriptionState} 
              onClear={clearAll}
              onTextChange={handleTextChange}
            />
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;