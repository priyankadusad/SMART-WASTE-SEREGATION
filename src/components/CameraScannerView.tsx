import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Camera,
  CameraOff,
  CheckCircle2,
  HelpCircle,
  ImagePlus,
  Leaf,
  MapPin,
  Mic,
  MicOff,
  PlusCircle,
  Recycle,
  Repeat,
  ScanLine,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AiAssistantResponse, AiScanResponse, WasteItem } from '../types.ts';
import { CATEGORY_META, getBinPinColor } from '../utils/waste.ts';
import { AiSummaryCard } from './AiSummaryCard.tsx';
import { WasteIllustration } from './WasteIllustration.tsx';

interface CameraScannerViewProps {
  allItems: WasteItem[];
  onNavigateMap: () => void;
  onSuggestWithPhoto: (itemName: string, photoDataUrl: string | null) => void;
  onNotify: (message: string, tone?: 'success' | 'warning' | 'info') => void;
}

type ClarificationChoice = 'unconfirmed' | 'clean' | 'soiled';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

const SAMPLE_SCANS = [
  'Banana Peel',
  'Greasy Pizza Box',
  'Plastic Water Bottle',
  'Used AA / AAA Battery',
  'Broken Ceramic Mug',
];

export const CameraScannerView: React.FC<CameraScannerViewProps> = ({
  allItems,
  onNavigateMap,
  onSuggestWithPhoto,
  onNotify,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null);
  const [uploadedFilename, setUploadedFilename] = useState<string>('');
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<AiScanResponse | null>(null);

  // Safety Clarification Check
  const [clarification, setClarification] = useState<ClarificationChoice>('unconfirmed');

  // Manual Correction Control
  const [manualSearch, setManualSearch] = useState('');
  const [selectedManualId, setSelectedManualId] = useState('');

  // Integrated AI Voice Follow-Up
  const [followUpInput, setFollowUpInput] = useState('');
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [followUpReply, setFollowUpReply] = useState<AiAssistantResponse | null>(null);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  // Bind stream cleanly whenever cameraActive renders <video>
  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraActive]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const filteredManualItems = useMemo(() => {
    const q = manualSearch.trim().toLowerCase();
    if (!q) return allItems;
    return allItems.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.alternative_names.some((a) => a.toLowerCase().includes(q))
    );
  }, [allItems, manualSearch]);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Live webcam API is unavailable here. Upload a photo or run a Sample Scan.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCapturedPreview(null);
      setUploadedFilename('');
      setCameraActive(true);
      onNotify('Live camera viewfinder active — aim at an item and press Capture Photo.', 'info');
    } catch {
      setCameraActive(false);
      setCameraError('Camera permission denied or unavailable. Upload from gallery or run a Sample Scan.');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const runScan = async (payload: {
    hint?: string;
    filename?: string;
    image_data?: string;
  }) => {
    setScanning(true);
    setFollowUpReply(null);
    setClarification('unconfirmed');
    try {
      const [res] = await Promise.all([
        fetch('/api/ai-scan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }),
        new Promise((resolve) => setTimeout(resolve, 450)),
      ]);

      if (res.ok) {
        const data: AiScanResponse = await res.json();
        setScanResult(data);
        setSelectedManualId(data.item?.id || '');
        onNotify(
          `Scanner detected "${data.detected_item}" (${data.category})`,
          data.verified && !data.is_uncertain ? 'success' : 'warning'
        );
      } else {
        onNotify('Scan endpoint returned an error. Try a sample scan.', 'warning');
      }
    } catch {
      onNotify('Failed to reach AI scanner endpoint.', 'warning');
    } finally {
      setScanning(false);
    }
  };

  const captureFromLiveCamera = () => {
    const video = videoRef.current;
    if (!video) return;

    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      stopCamera();
      setCapturedPreview(dataUrl);
      setUploadedFilename('live-camera-capture.jpg');
      runScan({ image_data: dataUrl });
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    setUploadedFilename(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCapturedPreview(reader.result);
        runScan({ image_data: reader.result, filename: file.name });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleManualOverride = (itemId: string) => {
    setSelectedManualId(itemId);
    const chosen = allItems.find((i) => i.id === itemId);
    if (chosen) {
      runScan({ hint: chosen.name });
      onNotify(`Manual correction applied: ${chosen.name}`, 'info');
    }
  };

  // Compute dynamic safety clarification outcomes so soiled items are NEVER marked safe to recycle
  const safetyOutcome = useMemo(() => {
    if (!scanResult) {
      return {
        dustbinType: '',
        recyclingLabel: '',
        clarificationNote: '',
      };
    }

    const isHazardousOrBio = ['Hazardous', 'Electronic', 'Medical', 'Sanitary', 'Construction'].includes(
      scanResult.category
    );

    if (clarification === 'soiled') {
      return {
        dustbinType: isHazardousOrBio
          ? scanResult.dustbin_type
          : 'Blue Dry Waste Bin (Contaminated / Food-Stained)',
        recyclingLabel: 'No — Food/oil contamination blocks recycling',
        clarificationNote:
          'Confirmed soiled: do NOT place into clean recycling streams. Dispose in Dry Waste (or Green Wet only for pure unlined food scraps).',
      };
    }

    if (clarification === 'clean') {
      const canRecycleClean =
        !isHazardousOrBio && scanResult.recycling_possibility !== 'No';
      return {
        dustbinType: scanResult.dustbin_type,
        recyclingLabel: canRecycleClean
          ? 'Yes — Safe for clean recycling stream'
          : `${scanResult.recycling_possibility} — Follow stream rules`,
        clarificationNote:
          'Confirmed clean and dry: item qualifies for the campus route shown below.',
      };
    }

    return {
      dustbinType: scanResult.dustbin_type,
      recyclingLabel:
        scanResult.recycling_possibility === 'Conditional'
          ? 'Conditional — Confirm Clean & Dry below'
          : scanResult.recycling_possibility,
      clarificationNote: scanResult.needs_clarification
        ? 'Confirm whether this item is clean or food-stained before placing it in recycling.'
        : '',
    };
  }, [scanResult, clarification]);

  const speakScanResult = () => {
    if (!scanResult) return;
    if (!('speechSynthesis' in window)) {
      onNotify('Text-to-Speech is not supported in this browser.', 'warning');
      return;
    }

    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }

    const spokenSummary = `Detected ${scanResult.detected_item}, category ${scanResult.category}. Recommended bin: ${safetyOutcome.dustbinType}. Recycling status: ${safetyOutcome.recyclingLabel}. ${scanResult.warnings}`;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(spokenSummary);
      utterance.lang = 'en-IN';
      utterance.rate = 1.02;
      utterance.onstart = () => setSpeaking(true);
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utterance);
    } catch {
      setSpeaking(false);
    }
  };

  const askScannerFollowUp = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || !scanResult || followUpLoading) return;

    setFollowUpLoading(true);
    setFollowUpInput('');
    try {
      const res = await fetch('/api/ai-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          context_item: scanResult.detected_item,
        }),
      });
      if (res.ok) {
        const data: AiAssistantResponse = await res.json();
        setFollowUpReply(data);
        if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(data.spoken_reply);
          u.lang = 'en-IN';
          u.onstart = () => setSpeaking(true);
          u.onend = () => setSpeaking(false);
          window.speechSynthesis.speak(u);
        }
      }
    } catch {
      onNotify('Could not get follow-up answer right now.', 'warning');
    } finally {
      setFollowUpLoading(false);
    }
  };

  const toggleFollowUpMic = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechCtor) {
      onNotify('Voice input requires Web Speech API (Chrome/Edge). Type your question instead.', 'warning');
      return;
    }

    try {
      const recognition = new SpeechCtor();
      recognition.lang = 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        const spoken = event.results?.[0]?.[0]?.transcript || '';
        if (spoken.trim()) {
          askScannerFollowUp(spoken.trim());
        }
      };
      recognition.onerror = () => {
        setListening(false);
        onNotify('Voice capture failed. Please type your follow-up question.', 'warning');
      };
      recognition.onend = () => setListening(false);

      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
    }
  };

  const confidenceColor =
    scanResult && scanResult.confidence_score >= 75 ? 'bg-[#39FF88]' : 'bg-amber-400';

  return (
    <div className="space-y-6 view-transition">
      {/* Header Control Bar */}
      <section className="tech-card rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#00D9FF]">
            <ScanLine className="w-4 h-4" aria-hidden="true" />
            Mock AI Vision – Unverified until confirmed
          </div>
          <h1 className="mt-1 text-2xl font-bold text-[#E6EDF3]">
            Live AI Camera &amp; Photo Scanner
          </h1>
          <p className="mt-1 text-sm text-[#9BA7B4]">
            Capture a frame from your webcam, upload from gallery, or test a sample object with safety contamination checks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!cameraActive ? (
            <button
              type="button"
              onClick={startCamera}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#39FF88] text-[#080B10] text-xs font-bold hover:bg-[#6dffaa] transition-colors whitespace-nowrap shrink-0"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
              Open Live Camera
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-500 text-white text-xs font-bold hover:bg-rose-600 transition-colors whitespace-nowrap shrink-0"
            >
              <CameraOff className="w-4 h-4" aria-hidden="true" />
              Stop Camera
            </button>
          )}

          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#00D9FF]/40 bg-[#080B10] text-[#00D9FF] text-xs font-semibold hover:border-[#00D9FF] cursor-pointer transition-colors whitespace-nowrap shrink-0">
            <ImagePlus className="w-4 h-4" aria-hidden="true" />
            Upload from Gallery
            <input
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="sr-only"
            />
          </label>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Viewfinder, Capture Button, Sample Scans & Manual Correction */}
        <section className="lg:col-span-5 tech-card rounded-2xl p-5 space-y-4">
          <div className="relative rounded-2xl overflow-hidden bg-[#080B10] border border-[#00D9FF]/35 aspect-video flex items-center justify-center">
            {cameraActive ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            ) : capturedPreview ? (
              <img
                src={capturedPreview}
                alt="Captured or uploaded waste item for AI scan"
                className="w-full h-full object-cover opacity-90"
              />
            ) : (
              <div className="text-center px-6 space-y-2">
                <ScanLine className="w-10 h-10 text-[#00D9FF] mx-auto" aria-hidden="true" />
                <p className="text-sm font-semibold text-[#E6EDF3]">
                  Futuristic AI Viewfinder Ready
                </p>
                <p className="text-xs text-[#9BA7B4]">
                  {cameraError || 'Open live camera, upload a gallery photo, or tap a Sample Scan below.'}
                </p>
              </div>
            )}

            {/* Neon Corner Brackets */}
            <div className="pointer-events-none absolute inset-4">
              <span className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-[#39FF88] rounded-tl-md" />
              <span className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-[#00D9FF] rounded-tr-md" />
              <span className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-[#00D9FF] rounded-bl-md" />
              <span className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-[#39FF88] rounded-br-md" />
            </div>

            {/* Neon Laser Scanning Line */}
            {(cameraActive || scanning || capturedPreview) && (
              <div
                aria-hidden="true"
                className="scanner-beam pointer-events-none absolute left-4 right-4 h-0.5 bg-gradient-to-r from-[#39FF88] via-[#00D9FF] to-[#39FF88] shadow-[0_0_16px_rgba(0,217,255,0.9)]"
              />
            )}
          </div>

          {cameraActive && (
            <button
              type="button"
              disabled={scanning}
              onClick={captureFromLiveCamera}
              className="w-full py-2.5 rounded-xl bg-[#39FF88] text-[#080B10] text-xs font-bold hover:bg-[#6dffaa] disabled:opacity-50 transition-colors"
            >
              {scanning ? 'Analyzing Captured Frame...' : 'Capture Photo & Run Scan'}
            </button>
          )}

          <div className="space-y-2 pt-1">
            <p className="text-xs font-semibold text-[#9BA7B4]">
              Instant Sample Scans (Demo Mode):
            </p>
            <div className="flex flex-wrap gap-2">
              {SAMPLE_SCANS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  disabled={scanning}
                  onClick={() => {
                    setCapturedPreview(null);
                    setUploadedFilename('');
                    runScan({ hint: sample });
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[#39FF88]/25 bg-[#080B10] text-xs font-medium text-[#E6EDF3] hover:border-[#39FF88] transition-colors"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>

          {uploadedFilename && (
            <p className="text-xs font-mono-tabular text-[#9BA7B4]">
              Source frame: {uploadedFilename}
            </p>
          )}

          {/* Manual Correction Control */}
          <div className="pt-4 border-t border-white/10 space-y-3">
            <p className="text-xs font-semibold text-[#00D9FF]">
              Manual Correction Control (Override AI Guess)
            </p>
            <input
              type="text"
              value={manualSearch}
              onChange={(e) => setManualSearch(e.target.value)}
              placeholder="Filter campus database items..."
              aria-label="Filter campus items for manual correction"
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#080B10] text-xs text-[#E6EDF3] placeholder-[#9BA7B4]/60 focus:outline-none focus:border-[#00D9FF]"
            />
            <select
              value={selectedManualId}
              onChange={(e) => handleManualOverride(e.target.value)}
              aria-label="Select exact waste item manually"
              className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#080B10] text-xs text-[#E6EDF3]"
            >
              <option value="">-- Choose exact item from SQLite ({filteredManualItems.length}) --</option>
              {filteredManualItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.category})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() =>
                onSuggestWithPhoto(
                  scanResult?.detected_item || '',
                  capturedPreview
                )
              }
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-200 text-xs font-bold hover:bg-amber-500/25 transition-colors"
            >
              <PlusCircle className="w-4 h-4" aria-hidden="true" />
              Suggest Item with Photo Attached
            </button>
          </div>
        </section>

        {/* Right Column: Detection Results, Safety Check, Nearest Bin, 5 Smart Recommendations & Voice Follow-Up */}
        <section className="lg:col-span-7 space-y-5">
          {!scanResult ? (
            <div className="tech-card rounded-2xl p-10 text-center space-y-3">
              <Sparkles className="w-8 h-8 text-[#00D9FF] mx-auto" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[#E6EDF3]">Awaiting Visual Scan</h2>
              <p className="text-xs text-[#9BA7B4] max-w-md mx-auto leading-relaxed">
                Open your live camera and click Capture Photo, upload an item from gallery, or try a Sample Scan like{' '}
                <span className="text-[#E6EDF3] font-semibold">Greasy Pizza Box</span> or{' '}
                <span className="text-[#E6EDF3] font-semibold">Banana Peel</span> to inspect confidence scores, safety checks, and 5 smart eco-recommendations.
              </p>
            </div>
          ) : (
            <>
              {/* AI Waste Detection Results Card */}
              <div className="tech-card rounded-2xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                  <span className="text-xs font-mono-tabular font-semibold text-[#00D9FF]">
                    {scanResult.mode}
                  </span>
                  <span className="text-xs font-mono-tabular text-[#E6EDF3]">
                    {scanResult.confidence}
                  </span>
                </div>

                {/* Confidence Score Meter */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#9BA7B4]">AI Vision Confidence Meter</span>
                    <span className="font-mono-tabular font-bold text-[#E6EDF3]">
                      {scanResult.confidence_score}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#080B10] border border-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${confidenceColor}`}
                      style={{ width: `${scanResult.confidence_score}%` }}
                    />
                  </div>
                </div>

                {/* Main Detected Item Header */}
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div className="flex items-start gap-4 min-w-0">
                    <WasteIllustration
                      icon={scanResult.item?.icon || CATEGORY_META[scanResult.category].iconKey}
                      className="w-14 h-14 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className={`font-semibold ${CATEGORY_META[scanResult.category].textClass}`}>
                          {scanResult.category}
                        </span>
                        <span className="text-[#9BA7B4]/40" aria-hidden="true">·</span>
                        {scanResult.verified && !scanResult.is_uncertain ? (
                          <span className="inline-flex items-center gap-1 text-[#39FF88] font-semibold">
                            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            {scanResult.verification_status}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                            {scanResult.verification_status}
                          </span>
                        )}
                      </div>
                      <h2 className="mt-1 text-xl font-bold text-[#E6EDF3]">
                        {scanResult.detected_item}
                      </h2>
                      <p className="mt-1 text-xs font-semibold text-[#00D9FF]">
                        Recommended Bin: {safetyOutcome.dustbinType}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={speakScanResult}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                      speaking
                        ? 'bg-[#00D9FF] text-[#080B10] border-[#00D9FF]'
                        : 'bg-[#080B10] text-[#00D9FF] border-[#00D9FF]/40 hover:border-[#00D9FF]'
                    }`}
                  >
                    {speaking ? (
                      <>
                        <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                        Stop Audio
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Speak Result
                      </>
                    )}
                  </button>
                </div>

                {/* Safety Clarification Check */}
                {(scanResult.needs_clarification || scanResult.recycling_possibility === 'Conditional') && (
                  <div className="rounded-xl border border-amber-400/40 bg-amber-950/30 p-4 space-y-3">
                    <div className="flex items-start gap-2.5">
                      <HelpCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <p className="text-xs font-bold text-amber-200">
                          Safety Clarification Check (Contamination Guard)
                        </p>
                        <p className="mt-0.5 text-xs text-[#E6EDF3]">
                          {scanResult.clarification_question ||
                            'Is this item completely clean and dry, or stained with food/oil?'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setClarification('clean')}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                          clarification === 'clean'
                            ? 'bg-[#39FF88] text-[#080B10] border-[#39FF88]'
                            : 'bg-[#080B10] text-[#E6EDF3] border-white/15 hover:border-[#39FF88]'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Clean &amp; Dry
                      </button>
                      <button
                        type="button"
                        onClick={() => setClarification('soiled')}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                          clarification === 'soiled'
                            ? 'bg-rose-500 text-white border-rose-400'
                            : 'bg-[#080B10] text-[#E6EDF3] border-white/15 hover:border-rose-400'
                        }`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        Stained with Food / Oil
                      </button>
                    </div>

                    {safetyOutcome.clarificationNote && (
                      <p className="text-xs text-amber-100/90 leading-relaxed">
                        {safetyOutcome.clarificationNote}
                      </p>
                    )}
                  </div>
                )}

                {/* 3-Tab AI Summary Card */}
                <AiSummaryCard summary={scanResult.summary_card} />

                {/* Suitable Campus Dustbin Locations (No Live GPS Required) */}
                <div className="rounded-xl border border-[#00D9FF]/25 bg-[#080B10]/85 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-[#00D9FF] shrink-0" aria-hidden="true" />
                      <p className="text-xs font-semibold text-[#E6EDF3]">
                        Suitable Campus Bin Locations ({scanResult.suitable_bins.length})
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onNavigateMap}
                      className="px-3 py-1.5 rounded-lg border border-[#00D9FF]/40 text-xs font-semibold text-[#00D9FF] hover:border-[#00D9FF] whitespace-nowrap shrink-0"
                    >
                      Open Campus Bin Map
                    </button>
                  </div>

                  {scanResult.suitable_bins.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {scanResult.suitable_bins.slice(0, 4).map((bin) => {
                        const pinStyle = getBinPinColor(bin.bin_category);
                        const isVerified =
                          bin.verification_status === 'Verified by Admin' && !bin.is_test_data;
                        return (
                          <div
                            key={bin.id}
                            className="rounded-lg border border-white/10 bg-[#171D26]/70 p-3 space-y-1 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[#E6EDF3] truncate">
                                {bin.location_name}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold shrink-0 ${pinStyle.badgeClass}`}
                              >
                                {bin.bin_category}
                              </span>
                            </div>
                            <p className="text-[#9BA7B4] truncate">
                              {bin.bin_type} · {bin.campus_area}
                            </p>
                            <p className={isVerified ? 'text-[#39FF88]' : 'text-amber-300'}>
                              {bin.verification_status}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-amber-200/90">
                      {scanResult.suitable_bins_message}
                    </p>
                  )}
                </div>
              </div>

              {/* 5 Smart AI Recommendations Grid */}
              <div className="tech-card rounded-2xl p-6 space-y-4">
                <h3 className="text-base font-bold text-[#E6EDF3]">
                  5 Smart AI Recommendations
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                  <div className="rounded-xl border border-white/10 bg-[#080B10]/80 p-4 space-y-1.5">
                    <p className="font-semibold text-[#39FF88] flex items-center gap-1.5">
                      <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
                      1. Can it be reused?
                    </p>
                    <p className="text-[#9BA7B4] leading-relaxed">
                      {scanResult.reuse_suggestions}
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#080B10]/80 p-4 space-y-1.5">
                    <p className="font-semibold text-[#00D9FF] flex items-center gap-1.5">
                      <Recycle className="w-3.5 h-3.5" aria-hidden="true" />
                      2. Can it be recycled?
                    </p>
                    <p className="text-[#E6EDF3] font-medium">{safetyOutcome.recyclingLabel}</p>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#080B10]/80 p-4 space-y-1.5">
                    <p className="font-semibold text-[#39FF88] flex items-center gap-1.5">
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      3. How should it be disposed of?
                    </p>
                    <p className="text-[#9BA7B4] leading-relaxed">
                      {scanResult.instructions}
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#080B10]/80 p-4 space-y-1.5">
                    <p className="font-semibold text-amber-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                      4. What is its environmental impact?
                    </p>
                    <p className="text-[#9BA7B4] leading-relaxed">
                      {scanResult.environmental_impact}
                    </p>
                  </div>

                  <div className="sm:col-span-2 rounded-xl border border-[#39FF88]/25 bg-[#080B10]/80 p-4 space-y-1.5">
                    <p className="font-semibold text-[#39FF88] flex items-center gap-1.5">
                      <Leaf className="w-3.5 h-3.5" aria-hidden="true" />
                      5. Is there a better eco-friendly alternative?
                    </p>
                    <p className="text-[#E6EDF3] leading-relaxed">
                      {scanResult.eco_alternative}
                    </p>
                  </div>
                </div>
              </div>

              {/* Integrated AI Voice Follow-Up Section */}
              <div className="tech-card rounded-2xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#E6EDF3]">
                    <Bot className="w-4 h-4 text-[#00D9FF]" aria-hidden="true" />
                    Integrated AI Voice Follow-Up
                  </div>
                  <span className="text-xs font-mono-tabular text-[#9BA7B4]">
                    Context: {scanResult.detected_item}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {[
                    'Can I recycle this if stained with food?',
                    'Any safety warnings for housekeeping?',
                    'Suggest a reusable eco alternative',
                  ].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      disabled={followUpLoading}
                      onClick={() => askScannerFollowUp(chip)}
                      className="px-3 py-1.5 rounded-lg border border-[#00D9FF]/30 bg-[#080B10] text-[11px] font-medium text-[#00D9FF] hover:border-[#00D9FF] transition-colors"
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    askScannerFollowUp(followUpInput);
                  }}
                  className="flex items-center gap-2.5"
                >
                  <button
                    type="button"
                    onClick={toggleFollowUpMic}
                    aria-label={listening ? 'Stop voice follow-up' : 'Speak follow-up question'}
                    className={`relative p-2.5 rounded-xl border transition-colors shrink-0 ${
                      listening
                        ? 'bg-rose-500 border-rose-400 text-white'
                        : 'bg-[#080B10] border-[#00D9FF]/35 text-[#00D9FF] hover:border-[#00D9FF]'
                    }`}
                  >
                    {listening && (
                      <span
                        className="absolute inset-0 rounded-xl border-2 border-rose-400 radar-pulse-ring pointer-events-none"
                        aria-hidden="true"
                      />
                    )}
                    {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>

                  <input
                    type="text"
                    value={followUpInput}
                    onChange={(e) => setFollowUpInput(e.target.value)}
                    placeholder={`Ask about ${scanResult.detected_item} (e.g., "Can I recycle this if wet?")...`}
                    aria-label="Ask scanner follow-up question"
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#080B10] text-xs text-[#E6EDF3] placeholder-[#9BA7B4]/60 focus:outline-none focus:border-[#00D9FF]"
                  />

                  <button
                    type="submit"
                    disabled={followUpLoading || !followUpInput.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#39FF88] text-[#080B10] text-xs font-bold hover:bg-[#6dffaa] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    Ask
                  </button>
                </form>

                {followUpReply && (
                  <div className="rounded-xl border border-[#39FF88]/25 bg-[#080B10]/90 p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#39FF88]">
                        {followUpReply.verification_status}
                      </span>
                      <span className="font-mono-tabular text-[#00D9FF]">
                        {followUpReply.confidence}
                      </span>
                    </div>
                    <p className="text-sm text-[#E6EDF3] leading-relaxed">
                      {followUpReply.spoken_reply}
                    </p>
                    {followUpReply.step_by_step.length > 0 && (
                      <ol className="list-decimal list-inside space-y-1 text-[#9BA7B4]">
                        {followUpReply.step_by_step.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
};
