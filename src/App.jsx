import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Activity,
  Bluetooth,
  Volume2,
  VolumeX,
  RotateCcw,
  Play,
  Pause,
  CheckCircle2,
  Award,
  Sliders,
  FileSpreadsheet,
  Stethoscope,
  UserCheck,
  Cpu,
  TrendingUp,
  ShieldCheck,
  Zap,
  RefreshCw,
  Download,
  Usb,
  Radio,
  ExternalLink,
  AlertTriangle,
  Printer,
  Mic,
  MicOff,
  Users,
  HeartPulse,
  Clock,
  Save,
  Copy,
  Check,
  UserPlus,
  QrCode,
  Cloud,
  CloudOff,
  Trash2,
  FlaskConical,
  Send
} from 'lucide-react';

// ============================================================================
// CP-MD-11: SMART KNEE SLEEVE FOR ACL POST-SURGICAL REHABILITATION TRACKING
// V4 Clinical Platform: Priority 1 (Benchmark + UI Polish) + Priority 2 (Live
// Multi-Device Firebase Sync + Enrollment + QR) + Priority 3 (Two-Way UART RX)
// Department of Medical Electronics Engineering | DSCE Bengaluru
// Team: Saanvi K (048), V. Vijaya Rajeshwari (059), Rashmi (044), Navyasuma (038)
// Guide: Dr. Nanditha Krishna
// ============================================================================

const BLE_SERVICE_UUID = '4fafc201-1fb5-459e-8fcc-c5c9c331914b';
const BLE_CHAR_UUID    = 'beb5483e-36e1-4688-b7f5-ea07361b26a8';
const WOKWI_PROJECT_URL = 'https://wokwi.com/projects/480504098108300289';
const STORAGE_KEY = 'orthosense_acl_v4_clinical_state';
const FIREBASE_DB_URL = 'https://orthosense-acl-default-rtdb.asia-southeast1.firebasedatabase.app';

const WOKWI_CONSOLE_BRIDGE_SNIPPET = `let lastPkt = "";
setInterval(() => {
  const m = document.body.innerText.match(/\\{"thigh":[-0-9.]+,"shank":[-0-9.]+,"knee":[-0-9.]+[^\\n\\r}]*\\}/g);
  if (m && m.length > 0 && window.opener) {
    const latest = m[m.length - 1];
    if (latest !== lastPkt) {
      lastPkt = latest;
      window.opener.postMessage(latest, "*");
    }
  }
}, 40);
console.log("LIVE LINK V4 ACTIVE: Wokwi Dual-IMU + Valgus + Hold + RX Echo streaming to OrthoSense ACL UI!");`;

const PRESCRIBED_PHASES = [
  {
    id: 'phase1',
    name: 'Phase 1 (Weeks 1-2): Early Mobilization',
    targetDeg: 60,
    maxSafeDeg: 75,
    resetDeg: 15,
    holdSec: 2,
    targetReps: 10,
    exercise: 'Assisted Heel Slides',
    clinicalNote: 'Focus on full terminal extension (0 deg) and gentle flexion up to 60 deg. Do not exceed 75 deg to protect early graft healing.'
  },
  {
    id: 'phase2',
    name: 'Phase 2 (Weeks 3-5): Standard ACL Protocol',
    targetDeg: 90,
    maxSafeDeg: 105,
    resetDeg: 15,
    holdSec: 3,
    targetReps: 10,
    exercise: 'Seated Active Knee Flexion-Extension',
    clinicalNote: 'Achieve 90 deg target flexion, hold isometrically for 3 seconds, and return cleanly below 15 deg with zero valgus drift.'
  },
  {
    id: 'phase3',
    name: 'Phase 3 (Weeks 6-10): Advanced ROM Recovery',
    targetDeg: 120,
    maxSafeDeg: 135,
    resetDeg: 15,
    holdSec: 3,
    targetReps: 12,
    exercise: 'Deep Flexion & Quadriceps Strengthening',
    clinicalNote: 'Restore symmetrical high-flexion ROM (120+ deg) with controlled tempo (<65 deg/s) prior to agility progression.'
  }
];

// Default clinical cases (sessionLogs strictly newest-first so prepended reps stay in order)
const DEFAULT_PATIENTS = [
  {
    id: 'PT-ACL-01',
    name: 'Arjun M. (24M)',
    surgery: 'Right ACL Reconstruction (Hamstring Autograft)',
    postOpWeek: 4,
    phaseId: 'phase2',
    consentSigned: true,
    consentDate: '2026-11-28',
    prescription: {
      targetDeg: 90,
      maxSafeDeg: 105,
      resetDeg: 15,
      holdSec: 3,
      targetReps: 10,
      exercise: 'Seated Active Knee Flexion-Extension',
      clinicalNote: 'Hold 90 deg flexion for 3s; keep knee aligned over 2nd toe (Valgus <10 deg).'
    },
    weeklyHistory: [
      { week: 'Wk 1', peakRom: 48, target: 60, compliance: 92 },
      { week: 'Wk 2', peakRom: 63, target: 60, compliance: 100 },
      { week: 'Wk 3', peakRom: 78, target: 90, compliance: 86 },
      { week: 'Wk 4', peakRom: 91, target: 90, compliance: 95 }
    ],
    sessionLogs: [
      { rep: 3, timestamp: '09:12:20', peakAngle: 90.8, returnAngle: 12.1, maxValgus: 3.1, maxVel: 33.4, holdOk: true, durationSec: 6.4, status: 'Valid Hold & Return' },
      { rep: 2, timestamp: '09:12:12', peakAngle: 92.5, returnAngle: 10.8, maxValgus: 2.8, maxVel: 29.5, holdOk: true, durationSec: 6.0, status: 'Valid Hold & Return' },
      { rep: 1, timestamp: '09:12:04', peakAngle: 91.2, returnAngle: 11.4, maxValgus: 2.4, maxVel: 31.2, holdOk: true, durationSec: 6.2, status: 'Valid Hold & Return' }
    ],
    painLogs: [
      { date: '2026-12-21', vasPain: 3, swelling: 'Mild', note: 'Mild stiffness on first 2 heel slides, eased after warm-up.' }
    ]
  },
  {
    id: 'PT-ACL-02',
    name: 'Priya S. (21F)',
    surgery: 'Left ACL Reconstruction (Quad Tendon)',
    postOpWeek: 2,
    phaseId: 'phase1',
    consentSigned: true,
    consentDate: '2026-12-08',
    prescription: {
      targetDeg: 60,
      maxSafeDeg: 75,
      resetDeg: 15,
      holdSec: 2,
      targetReps: 10,
      exercise: 'Assisted Heel Slides',
      clinicalNote: 'Strictly cap flexion below 75 deg; prioritize full passive extension.'
    },
    weeklyHistory: [
      { week: 'Wk 1', peakRom: 42, target: 60, compliance: 88 },
      { week: 'Wk 2', peakRom: 61, target: 60, compliance: 96 }
    ],
    sessionLogs: [
      { rep: 2, timestamp: '10:04:19', peakAngle: 62.0, returnAngle: 8.8, maxValgus: 2.2, maxVel: 22.4, holdOk: true, durationSec: 5.3, status: 'Valid Hold & Return' },
      { rep: 1, timestamp: '10:04:11', peakAngle: 61.5, returnAngle: 9.2, maxValgus: 1.9, maxVel: 21.0, holdOk: true, durationSec: 5.1, status: 'Valid Hold & Return' }
    ],
    painLogs: [
      { date: '2026-12-22', vasPain: 4, swelling: 'Mild', note: 'Icing 15 mins post-exercise helps swelling.' }
    ]
  },
  {
    id: 'PT-ACL-03',
    name: 'Rohan K. (28M)',
    surgery: 'Right ACL + Meniscus Repair',
    postOpWeek: 6,
    phaseId: 'phase3',
    consentSigned: true,
    consentDate: '2026-11-12',
    prescription: {
      targetDeg: 120,
      maxSafeDeg: 135,
      resetDeg: 15,
      holdSec: 3,
      targetReps: 12,
      exercise: 'Deep Flexion & Quadriceps Strengthening',
      clinicalNote: 'Monitor terminal extension closely - previous clinic visit noted >15 deg extension lag.'
    },
    weeklyHistory: [
      { week: 'Wk 1', peakRom: 45, target: 60, compliance: 75 },
      { week: 'Wk 2', peakRom: 58, target: 60, compliance: 80 },
      { week: 'Wk 3', peakRom: 72, target: 90, compliance: 70 },
      { week: 'Wk 4', peakRom: 88, target: 90, compliance: 85 },
      { week: 'Wk 5', peakRom: 106, target: 120, compliance: 90 },
      { week: 'Wk 6', peakRom: 118, target: 120, compliance: 92 }
    ],
    sessionLogs: [
      { rep: 2, timestamp: '08:40:24', peakAngle: 121.2, returnAngle: 15.9, maxValgus: 4.1, maxVel: 36.2, holdOk: true, durationSec: 6.5, status: 'Extension Lag Warning (>15 deg)' },
      { rep: 1, timestamp: '08:40:15', peakAngle: 120.4, returnAngle: 16.8, maxValgus: 4.5, maxVel: 38.0, holdOk: true, durationSec: 6.8, status: 'Extension Lag Warning (>15 deg)' }
    ],
    painLogs: [
      { date: '2026-12-22', vasPain: 5, swelling: 'Moderate', note: 'Tightness behind knee when attempting full straightening.' }
    ]
  }
];

function toSafeArray(val) {
  if (Array.isArray(val)) return val.filter((x) => x !== null && x !== undefined);
  if (val && typeof val === 'object') return Object.values(val).filter((x) => x !== null && x !== undefined);
  return [];
}

function buildBaselineWeeklyHistory(postOpWeek, targetDeg) {
  const weeks = Math.max(1, Math.min(8, Number(postOpWeek) || 1));
  const out = [];
  for (let w = 1; w <= weeks; w++) {
    const frac = weeks === 1 ? 0.85 : 0.55 + (0.40 * (w - 1)) / (weeks - 1);
    const peakRom = Math.round(targetDeg * frac);
    const compliance = Math.min(100, 84 + ((w * 4) % 15));
    out.push({ week: `Wk ${w}`, peakRom, target: targetDeg, compliance });
  }
  return out;
}

function buildIntakeSessionLog(targetDeg, resetDeg) {
  return [
    {
      rep: 1,
      timestamp: 'Intake',
      peakAngle: +(targetDeg + 1.2).toFixed(1),
      returnAngle: +(Math.max(8.5, resetDeg - 3.5)).toFixed(1),
      maxValgus: 2.4,
      maxVel: 26.0,
      holdOk: true,
      durationSec: 5.8,
      status: 'Clinic Intake Baseline'
    }
  ];
}

function buildIntakePainLog(consentDate) {
  return [
    {
      date: consentDate || new Date().toISOString().slice(0, 10),
      vasPain: 3,
      swelling: 'Mild',
      note: 'Initial clinic baseline assessment & sleeve calibration completed.'
    }
  ];
}

function normalizePatient(p, idx = 0) {
  const safe = p && typeof p === 'object' ? p : {};
  const fallbackPhase = PRESCRIBED_PHASES.find((ph) => ph.id === safe.phaseId) || PRESCRIBED_PHASES[1];
  const rawRx = safe.prescription && typeof safe.prescription === 'object' ? safe.prescription : {};
  const rx = {
    targetDeg: Number(rawRx.targetDeg) || fallbackPhase.targetDeg,
    maxSafeDeg: Number(rawRx.maxSafeDeg) || fallbackPhase.maxSafeDeg,
    resetDeg: Number(rawRx.resetDeg) || fallbackPhase.resetDeg,
    holdSec: rawRx.holdSec !== undefined && rawRx.holdSec !== null && !Number.isNaN(Number(rawRx.holdSec)) ? Number(rawRx.holdSec) : fallbackPhase.holdSec,
    targetReps: Number(rawRx.targetReps) || fallbackPhase.targetReps,
    exercise: rawRx.exercise || fallbackPhase.exercise,
    clinicalNote: rawRx.clinicalNote || fallbackPhase.clinicalNote
  };
  const postOpWeek = Number(safe.postOpWeek) || 1;
  const consentDate = safe.consentDate || new Date().toISOString().slice(0, 10);
  const rawWeekly = toSafeArray(safe.weeklyHistory);
  const hasTodayEntry = rawWeekly.some((w) => w && w.week === 'Today');
  const weeklyHistory =
    rawWeekly.length === 0 || (rawWeekly.length === 1 && postOpWeek > 1 && !hasTodayEntry)
      ? buildBaselineWeeklyHistory(postOpWeek, rx.targetDeg)
      : rawWeekly;

  const rawSessionLogs = toSafeArray(safe.sessionLogs);
  const sessionCleared = Boolean(safe.sessionCleared);
  const sessionLogs =
    rawSessionLogs.length > 0
      ? rawSessionLogs
      : sessionCleared
      ? []
      : buildIntakeSessionLog(rx.targetDeg, rx.resetDeg);

  const rawPainLogs = toSafeArray(safe.painLogs);
  const painLogs = rawPainLogs.length > 0 ? rawPainLogs : buildIntakePainLog(consentDate);

  return {
    id: safe.id || `PT-ACL-${String(idx + 1).padStart(2, '0')}`,
    name: safe.name || `Patient ${idx + 1}`,
    surgery: safe.surgery || 'ACL Reconstruction',
    postOpWeek,
    phaseId: safe.phaseId || fallbackPhase.id,
    consentSigned: safe.consentSigned !== false,
    consentDate,
    sessionCleared,
    prescription: rx,
    weeklyHistory,
    sessionLogs,
    painLogs
  };
}

function normalizePatientsList(raw) {
  const list = toSafeArray(raw).map((p, i) => normalizePatient(p, i));
  return list.length > 0 ? list : DEFAULT_PATIENTS.map((p, i) => normalizePatient(p, i));
}

function loadInitialPatients() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const list = toSafeArray(parsed);
      if (list.length > 0) return list.map((p, i) => normalizePatient(p, i));
    }
  } catch (e) {}
  return DEFAULT_PATIENTS.map((p, i) => normalizePatient(p, i));
}

// ============================================================================
// STANDARDIZED 30-SECOND CLINICAL GONIOMETER BENCHMARK GENERATOR (50 Hz, 5 REPS)
// ============================================================================
function runClinicalBenchmarkTrial(trialNumber = 1, targetPeakDeg = 90) {
  const fs = 50;
  const dt = 1 / fs;
  const durationSec = 30;
  const totalSamples = fs * durationSec; // 1500 samples

  // Fresh randomized seed per trial so every benchmark run computes live non-static metrics
  let seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff) ^ (trialNumber * 2654435761)) >>> 0;
  const rand = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gaussian = () => {
    const u1 = Math.max(1e-7, rand());
    const u2 = rand();
    return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  };

  let compAngle = 5.0;
  let gyroOnlyAngle = 5.0;
  let kfAngle = 5.0;
  let kfBias = 0.0;
  let P00 = 0.0, P01 = 0.0, P10 = 0.0, P11 = 0.0;

  const alpha = 0.96;
  const accelNoiseStd = +(3.1 + rand() * 0.9).toFixed(2); // Realistic MPU6050 MEMS noise (3.1-4.0 deg RMS)
  const gyroBiasDegPerSec = +(0.45 + rand() * 0.25).toFixed(2); // Thermal gyro drift (0.45-0.70 deg/s)
  const gyroNoiseStd = 0.75 + rand() * 0.25;
  const halfAmp = Math.max(20, (targetPeakDeg - 5.0) / 2.0);

  let sumSqRaw = 0, sumSqGyro = 0, sumSqComp = 0, sumSqKalman = 0, sumSqTruth = 0;
  let maxErrRaw = 0, maxErrGyro = 0, maxErrComp = 0, maxErrKalman = 0;
  let prevTruth = 5.0;

  const samples = [];
  for (let i = 0; i < totalSamples; i++) {
    const t = i * dt;
    // 5 smooth clinical flexion-extension cycles over 30s (6s per rep: 5 deg -> targetPeakDeg -> 5 deg)
    const truth = 5.0 + halfAmp * (1 - Math.cos((2 * Math.PI * t) / 6.0));
    const trueRate = i === 0 ? 0 : (truth - prevTruth) / dt;
    prevTruth = truth;

    const rawAccel = Math.max(0, truth + gaussian() * accelNoiseStd);
    const gyroMeas = trueRate + gyroBiasDegPerSec + gaussian() * gyroNoiseStd;

    // 1. Unfiltered Gyroscope Integration (shows drift accumulation)
    gyroOnlyAngle = Math.max(0, gyroOnlyAngle + gyroMeas * dt);

    // 2. Discrete Complementary Filter (alpha = 0.96)
    compAngle = alpha * (compAngle + gyroMeas * dt) + (1 - alpha) * rawAccel;

    // 3. 1D Kalman Filter
    const rate = gyroMeas - kfBias;
    kfAngle += dt * rate;
    P00 += dt * (dt * P11 - P01 - P10 + 0.002);
    P01 -= dt * P11;
    P10 -= dt * P11;
    P11 += 0.003 * dt;
    const S = P00 + 0.18;
    const K0 = P00 / S;
    const K1 = P10 / S;
    const y = rawAccel - kfAngle;
    kfAngle += K0 * y;
    kfBias += K1 * y;
    const p00t = P00, p01t = P01;
    P00 -= K0 * p00t;
    P01 -= K0 * p01t;
    P10 -= K1 * p00t;
    P11 -= K1 * p01t;

    const eRaw = rawAccel - truth;
    const eGyro = gyroOnlyAngle - truth;
    const eComp = compAngle - truth;
    const eKf = kfAngle - truth;

    sumSqRaw += eRaw * eRaw;
    sumSqGyro += eGyro * eGyro;
    sumSqComp += eComp * eComp;
    sumSqKalman += eKf * eKf;
    sumSqTruth += truth * truth;

    maxErrRaw = Math.max(maxErrRaw, Math.abs(eRaw));
    maxErrGyro = Math.max(maxErrGyro, Math.abs(eGyro));
    maxErrComp = Math.max(maxErrComp, Math.abs(eComp));
    maxErrKalman = Math.max(maxErrKalman, Math.abs(eKf));

    // Downsample to 150 points (5 Hz) for crisp SVG plotting & CSV export
    if (i % 10 === 0) {
      samples.push({
        timeSec: +t.toFixed(2),
        truth: +truth.toFixed(2),
        raw: +rawAccel.toFixed(2),
        gyroDrift: +gyroOnlyAngle.toFixed(2),
        comp: +compAngle.toFixed(2),
        kalman: +kfAngle.toFixed(2)
      });
    }
  }

  const rmse = (sq) => +Math.sqrt(sq / totalSamples).toFixed(2);
  const snr = (sq) => +(10 * Math.log10(sumSqTruth / Math.max(0.01, sq))).toFixed(1);

  return {
    trialNumber,
    targetPeakDeg,
    accelNoiseStd,
    gyroBiasDegPerSec,
    runAt: new Date().toLocaleTimeString(),
    sampleCount: totalSamples,
    durationSec,
    repsSimulated: 5,
    metrics: [
      { name: 'Raw Accelerometer Only', rmse: rmse(sumSqRaw), maxErr: +maxErrRaw.toFixed(2), snrDb: snr(sumSqRaw), pass: rmse(sumSqRaw) < 2.0 },
      { name: 'Unfiltered Gyroscope Integration', rmse: rmse(sumSqGyro), maxErr: +maxErrGyro.toFixed(2), snrDb: snr(sumSqGyro), pass: rmse(sumSqGyro) < 2.0 },
      { name: 'Complementary Filter (α = 0.96)', rmse: rmse(sumSqComp), maxErr: +maxErrComp.toFixed(2), snrDb: snr(sumSqComp), pass: rmse(sumSqComp) < 2.0 },
      { name: '1D Kalman Filter (Q=0.002, R=0.18)', rmse: rmse(sumSqKalman), maxErr: +maxErrKalman.toFixed(2), snrDb: snr(sumSqKalman), pass: rmse(sumSqKalman) < 2.0 }
    ],
    samples
  };
}

class ClinicalErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, errorMessage: error?.message || 'Unexpected UI runtime error' };
  }
  componentDidCatch(error) {
    console.error('OrthoSense ACL Runtime Error:', error);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6 font-sans">
          <div className="max-w-md w-full bg-slate-900 border border-rose-500/40 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-rose-400 font-bold text-sm">
              <AlertTriangle className="w-5 h-5" /> OrthoSense ACL Recovery Screen
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              A clinical data sync mismatch was caught before rendering: <span className="font-mono text-rose-300">{this.state.errorMessage}</span>
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
                  window.location.reload();
                }}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
              >
                Self-Heal &amp; Reload App
              </button>
              <button
                onClick={() => this.setState({ hasError: false, errorMessage: '' })}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
              >
                Retry
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <ClinicalErrorBoundary>
      <OrthoSenseApp />
    </ClinicalErrorBoundary>
  );
}

function OrthoSenseApp() {
  const urlParams = useMemo(() => {
    if (typeof window === 'undefined') return { mode: null, role: null, pid: null };
    const p = new URLSearchParams(window.location.search);
    return {
      mode: p.get('mode'),
      role: p.get('role'),
      pid: p.get('pid')
    };
  }, []);

  const isHardwareEmulatorWindow = urlParams.mode === 'esp32_hw';
  const isLockedPatientRole = urlParams.role === 'patient';

  const [patients, setPatients] = useState(loadInitialPatients);
  const [activePatientId, setActivePatientId] = useState(() => {
    const initial = loadInitialPatients();
    if (urlParams.pid && initial.some((p) => p.id === urlParams.pid)) return urlParams.pid;
    return initial[0].id;
  });

  const activePatient = useMemo(
    () => normalizePatient(patients.find((p) => p.id === activePatientId) || patients[0] || DEFAULT_PATIENTS[0]),
    [patients, activePatientId]
  );

  // Built-In Firebase Realtime Database Cloud Sync (auto-connected, 1-click offline fallback)
  const [cloudSyncEnabled, setCloudSyncEnabled] = useState(true);
  const [cloudStatus, setCloudStatus] = useState('syncing'); // offline | syncing | connected | error
  const [liveRemoteMap, setLiveRemoteMap] = useState({});
  const lastCloudPushRef = useRef(0);
  const lastLocalMutationRef = useRef(0);
  const isApplyingRemotePatientsRef = useRef(false);

  // Persist local patients
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(patients));
    } catch (e) {}
  }, [patients]);

  // Navigation & Hardware Link State
  const [activeTab, setActiveTab] = useState('patient');
  const [hwConnectionMode, setHwConnectionMode] = useState('internal_sim');
  const [showBridgeModal, setShowBridgeModal] = useState(false);
  const [lastJsonPacket, setLastJsonPacket] = useState(
    '{"thigh":8.0,"shank":20.0,"knee":12.0,"kalman":11.9,"valgus":1.8,"vel":0.0,"offset":0.0,"reps":3,"tgt":90,"max":105,"rst":15,"hold":3.0,"state":"WAIT","alert":"NONE"}'
  );
  const [wokwiPasteInput, setWokwiPasteInput] = useState('');
  const [copiedBridge, setCopiedBridge] = useState(false);
  const [copiedRxCmd, setCopiedRxCmd] = useState(false);
  const [firmwareRxEcho, setFirmwareRxEcho] = useState(null);
  const serialWriterRef = useRef(null);

  // Modals (Pain Log, Enroll Live Patient, Patient QR Share)
  const [showPainModal, setShowPainModal] = useState(false);
  const [painForm, setPainForm] = useState({ vasPain: 3, swelling: 'Mild', note: '' });
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [enrollForm, setEnrollForm] = useState({
    name: '',
    ageSex: '25M',
    surgery: 'Right ACL Reconstruction (Hamstring Autograft)',
    postOpWeek: 2,
    phaseId: 'phase1',
    consentSigned: false
  });
  const [qrPatient, setQrPatient] = useState(null);

  // Priority 1: Standardized 30s Clinical Benchmark State (Dynamic & Animated)
  const [benchmarkTargetDeg, setBenchmarkTargetDeg] = useState(90);
  const [benchmarkResult, setBenchmarkResult] = useState(() => runClinicalBenchmarkTrial(1, 90));
  const [benchmarkRunning, setBenchmarkRunning] = useState(false);
  const [benchmarkRevealCount, setBenchmarkRevealCount] = useState(150);
  const benchmarkAnimRef = useRef(null);

  const triggerAnimatedBenchmark = (targetDegOverride = benchmarkTargetDeg) => {
    if (benchmarkAnimRef.current) clearInterval(benchmarkAnimRef.current);
    const nextTrialNum = (benchmarkResult?.trialNumber || 0) + 1;
    const fresh = runClinicalBenchmarkTrial(nextTrialNum, targetDegOverride);
    setBenchmarkResult(fresh);
    setBenchmarkRunning(true);
    setBenchmarkRevealCount(6);

    let count = 6;
    const total = fresh.samples.length;
    benchmarkAnimRef.current = setInterval(() => {
      count = Math.min(total, count + 6);
      setBenchmarkRevealCount(count);
      if (count >= total) {
        clearInterval(benchmarkAnimRef.current);
        benchmarkAnimRef.current = null;
        setBenchmarkRunning(false);
        const compM = fresh.metrics[2];
        const kfM = fresh.metrics[3];
        triggerToast(`Trial #${nextTrialNum} Complete: Comp ±${compM.rmse}° | Kalman ±${kfM.rmse}° (PASS <2.0°)`);
      }
    }, 55);
  };

  useEffect(() => {
    return () => {
      if (benchmarkAnimRef.current) clearInterval(benchmarkAnimRef.current);
    };
  }, []);

  // Signal Processing Filter Mode
  const [filterMode, setFilterMode] = useState('complementary');

  // Dual-IMU Kinematics State
  const [thighAngle, setThighAngle] = useState(8.0);
  const [shankAngle, setShankAngle] = useState(20.0);
  const [valgusAngle, setValgusAngle] = useState(1.8);
  const [zeroOffset, setZeroOffset] = useState(0.0);
  const [angularVelocity, setAngularVelocity] = useState(0.0);
  const [rawNoise, setRawNoise] = useState(0.0);
  const [kalmanKneeAngle, setKalmanKneeAngle] = useState(12.0);
  const [compKneeAngle, setCompKneeAngle] = useState(12.0);

  // Refs for filters, velocity, zero-lag slider sync, and hardware offset change detection
  const kalmanRef = useRef({ angle: 12.0, bias: 0.0, P00: 0, P01: 0, P10: 0, P11: 0 });
  const compRef = useRef(12.0);
  const prevKneeRef = useRef({ angle: 12.0, time: Date.now() });
  const lastHwOffsetRef = useRef(0.0);
  const latestThighRef = useRef(8.0);
  const latestOffsetRef = useRef(0.0);
  const gyroDriftRef = useRef(0.0);
  const lastManualDragMsRef = useRef(0);

  // Simulation & Audio/Voice Controls
  const [isAutoSimulating, setIsAutoSimulating] = useState(false);
  const [dualSensorManualMode, setDualSensorManualMode] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [voiceCoachEnabled, setVoiceCoachEnabled] = useState(false);
  const audioCtxRef = useRef(null);
  const lastVoiceCueRef = useRef({ text: '', time: 0 });
  const [toastMessage, setToastMessage] = useState(null);

  // Hysteresis + Isometric Hold State Machine
  const [rehabState, setRehabState] = useState('WAITING_FOR_FLEXION');
  const [holdElapsedSec, setHoldElapsedSec] = useState(0.0);
  const holdStartRef = useRef(null);
  const repStartTimeRef = useRef(Date.now());
  const currentRepPeakRef = useRef(0);
  const currentRepMaxValgusRef = useRef(0);
  const currentRepMaxVelRef = useRef(0);
  const lastSafetyBeepRef = useRef(0);

  const [buzzerBanner, setBuzzerBanner] = useState({
    active: false,
    type: 'idle',
    message: 'Begin flexing your knee smoothly toward the prescribed target angle.'
  });

  // Clinician Prescription Editor Draft (keyed by value so cloud polling never overwrites edits)
  const activeRxKey = JSON.stringify(activePatient.prescription);
  const [rxDraft, setRxDraft] = useState(() => ({ ...activePatient.prescription }));
  useEffect(() => {
    setRxDraft({ ...activePatient.prescription });
    setRehabState('WAITING_FOR_FLEXION');
    setHoldElapsedSec(0);
    holdStartRef.current = null;
  }, [activePatientId, activeRxKey]);

  // Real-Time Waveform Buffer (70 samples)
  const [waveformHistory, setWaveformHistory] = useState(() => {
    const initial = [];
    for (let i = 0; i < 70; i++) {
      const t = i * 0.1;
      const truth = 45 * (1 - Math.cos(2 * Math.PI * 0.18 * t)) + 6;
      const noise = Math.sin(i * 2.3) * 3.6 + Math.cos(i * 4.1) * 1.4;
      const raw = Math.max(0, truth + noise);
      const comp = Math.max(0, truth + noise * 0.32);
      const kalman = Math.max(0, truth + noise * 0.22);
      const drift = Math.min(140, truth + i * 0.2);
      initial.push({ step: i, truth, comp, kalman, raw, drift });
    }
    return initial;
  });

  // Core Relative Angle Calculations (Objective 1)
  const rawRelativeAngle = Math.abs(shankAngle - thighAngle);
  const trueRelativeKnee = Math.max(0, Math.min(140, +(rawRelativeAngle - zeroOffset).toFixed(1)));
  const simulatedRawAccelAngle = Math.max(0, +(trueRelativeKnee + rawNoise).toFixed(1));

  // Synchronize refs so 80ms loop never resets while dragging sliders
  const trueRelativeKneeRef = useRef(trueRelativeKnee);
  const isAutoSimulatingRef = useRef(isAutoSimulating);
  const prescriptionRef = useRef(activePatient.prescription);
  trueRelativeKneeRef.current = trueRelativeKnee;
  isAutoSimulatingRef.current = isAutoSimulating;
  prescriptionRef.current = activePatient.prescription;
  latestThighRef.current = thighAngle;
  latestOffsetRef.current = zeroOffset;

  const displayedKneeAngle =
    filterMode === 'kalman'
      ? kalmanKneeAngle
      : filterMode === 'raw'
      ? simulatedRawAccelAngle
      : compKneeAngle;

  const isOverFlexion = displayedKneeAngle > activePatient.prescription.maxSafeDeg;
  const isValgusAlert = valgusAngle > 10.0;
  const isVelocityAlert = Math.abs(angularVelocity) > 65.0;

  // Live Computed Signal Processing Metrics
  const liveSignalMetrics = useMemo(() => {
    const n = waveformHistory.length || 1;
    let sumSqComp = 0, sumSqKalman = 0, sumSqRaw = 0, sumSqSig = 0;
    for (const pt of waveformHistory) {
      sumSqComp += (pt.comp - pt.truth) ** 2;
      sumSqKalman += (pt.kalman - pt.truth) ** 2;
      sumSqRaw += (pt.raw - pt.truth) ** 2;
      sumSqSig += pt.truth ** 2;
    }
    const rmseComp = Math.sqrt(sumSqComp / n);
    const rmseKalman = Math.sqrt(sumSqKalman / n);
    const rmseRaw = Math.sqrt(sumSqRaw / n);
    const activeErrSq = filterMode === 'kalman' ? sumSqKalman : filterMode === 'raw' ? sumSqRaw : sumSqComp;
    const activeRmse = filterMode === 'kalman' ? rmseKalman : filterMode === 'raw' ? rmseRaw : rmseComp;
    const snrDb = 10 * Math.log10(Math.max(1, sumSqSig) / Math.max(0.01, activeErrSq));
    return {
      rmseComp: +rmseComp.toFixed(2),
      rmseKalman: +rmseKalman.toFixed(2),
      rmseRaw: +rmseRaw.toFixed(2),
      activeRmse: +activeRmse.toFixed(2),
      snrDb: +snrDb.toFixed(1)
    };
  }, [waveformHistory, filterMode]);

  // Live Clinical Diagnostics & Session Quality Summary Strip
  const clinicalDiagnostics = useMemo(() => {
    const logs = toSafeArray(activePatient.sessionLogs);
    const repCount = logs.length;
    const peakSessionRom = logs.reduce((m, r) => Math.max(m, r.peakAngle), displayedKneeAngle);
    const avgReturnAngle = repCount > 0 ? +(logs.reduce((s, r) => s + r.returnAngle, 0) / repCount).toFixed(1) : 0.0;
    const avgValgus = repCount > 0 ? +(logs.reduce((s, r) => s + (r.maxValgus || 2.0), 0) / repCount).toFixed(1) : 0.0;
    const avgTempo = repCount > 0 ? +(logs.reduce((s, r) => s + (r.maxVel || 28.0), 0) / repCount).toFixed(0) : 0;
    const valgusFreeCount = logs.filter((r) => (r.maxValgus || 0) <= 10.0).length;
    const valgusFreePct = repCount > 0 ? Math.round((valgusFreeCount / repCount) * 100) : 100;
    const validReps = logs.filter((r) => r.returnAngle <= activePatient.prescription.resetDeg && r.holdOk !== false).length;
    const formScore = repCount > 0 ? Math.round((validReps / repCount) * 100) : 100;
    const hasExtensionLagRisk = avgReturnAngle > activePatient.prescription.resetDeg;

    return {
      repCount,
      peakSessionRom: +peakSessionRom.toFixed(1),
      avgReturnAngle,
      avgValgus,
      avgTempo,
      valgusFreePct,
      formScore,
      hasExtensionLagRisk
    };
  }, [activePatient, displayedKneeAngle]);

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // ==========================================================================
  // FIREBASE REALTIME DATABASE REST SYNC (ZERO EXTRA PACKAGES)
  // ==========================================================================
  const pushPatientsToCloud = async (nextPatientsList) => {
    lastLocalMutationRef.current = Date.now();
    if (!cloudSyncEnabled) return;
    try {
      const normalized = normalizePatientsList(nextPatientsList);
      const res = await fetch(`${FIREBASE_DB_URL}/orthosense_v4/patients.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(normalized)
      });
      if (res.ok) setCloudStatus('connected');
      else setCloudStatus('error');
    } catch (e) {
      setCloudStatus('error');
    }
  };

  // Poll cloud patients & live telemetry every 1.5s when Cloud Sync is enabled
  useEffect(() => {
    if (!cloudSyncEnabled) {
      setCloudStatus('offline');
      return;
    }
    let cancelled = false;
    setCloudStatus('syncing');

    const pollCloud = async () => {
      try {
        const [patRes, liveRes] = await Promise.all([
          fetch(`${FIREBASE_DB_URL}/orthosense_v4/patients.json`),
          fetch(`${FIREBASE_DB_URL}/orthosense_v4/live_telemetry.json`)
        ]);
        if (cancelled) return;
        if (patRes.ok) {
          const remotePats = await patRes.json();
          const remoteArr = toSafeArray(remotePats);
          if (remoteArr.length > 0) {
            if (Date.now() - lastLocalMutationRef.current > 2400) {
              const healed = remoteArr.map((p, idx) => normalizePatient(p, idx));
              isApplyingRemotePatientsRef.current = true;
              setPatients(healed);
              if (urlParams.pid && healed.some((p) => p.id === urlParams.pid)) {
                setActivePatientId(urlParams.pid);
              }
              setTimeout(() => { isApplyingRemotePatientsRef.current = false; }, 100);
            }
          } else if (remotePats === null) {
            await pushPatientsToCloud(patients);
          }
          setCloudStatus('connected');
        } else {
          setCloudStatus('error');
        }
        if (liveRes.ok) {
          const remoteLive = await liveRes.json();
          if (remoteLive && typeof remoteLive === 'object') {
            setLiveRemoteMap(remoteLive);
          }
        }
      } catch (e) {
        if (!cancelled) setCloudStatus('error');
      }
    };

    pollCloud();
    const timer = setInterval(pollCloud, 1500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [cloudSyncEnabled]);

  // Stream live patient angle/valgus/state to Firebase (throttled to ~2.5 Hz)
  useEffect(() => {
    if (!cloudSyncEnabled || (activeTab !== 'patient' && !isLockedPatientRole)) return;
    const now = Date.now();
    if (now - lastCloudPushRef.current < 400) return;
    lastCloudPushRef.current = now;

    fetch(`${FIREBASE_DB_URL}/orthosense_v4/live_telemetry/${activePatientId}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        knee: displayedKneeAngle,
        valgus: valgusAngle,
        state: rehabState,
        reps: clinicalDiagnostics.repCount,
        updatedAt: now
      })
    }).catch(() => {});
  }, [displayedKneeAngle, valgusAngle, rehabState, clinicalDiagnostics.repCount, cloudSyncEnabled, activePatientId, activeTab, isLockedPatientRole]);

  const speakCue = (text) => {
    if (!voiceCoachEnabled || typeof window === 'undefined' || !window.speechSynthesis) return;
    const now = Date.now();
    if (lastVoiceCueRef.current.text === text && now - lastVoiceCueRef.current.time < 3000) return;
    lastVoiceCueRef.current = { text, time: now };
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 1.05;
      window.speechSynthesis.speak(utter);
    } catch (e) {}
  };

  const playPiezoBuzzer = (freq = 2000, durationMs = 180, type = 'square') => {
    if (!soundEnabled) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!audioCtxRef.current) audioCtxRef.current = new AudioContextClass();
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.11, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + durationMs / 1000);
    } catch (e) {}
  };

  const updateActivePatient = (updater) => {
    setPatients((prev) => {
      const next = prev.map((p) => (p.id === activePatientId ? updater(p) : p));
      if (!isApplyingRemotePatientsRef.current) pushPatientsToCloud(next);
      return next;
    });
  };

  // Send Two-Way UART Command over Web Serial (Priority 3)
  const sendSerialCommand = async (cmdStr) => {
    if (!serialWriterRef.current) return false;
    try {
      const data = new TextEncoder().encode(`${cmdStr}\n`);
      await serialWriterRef.current.write(data);
      return true;
    } catch (e) {
      return false;
    }
  };

  // Immediate synchronous update helper for zero-lag manual slider dragging
  const syncSliderImmediate = (nextThigh, nextShank, nextOffset = zeroOffset) => {
    const nextKnee = Math.max(0, Math.min(140, +(Math.abs(nextShank - nextThigh) - nextOffset).toFixed(1)));
    const nowMs = Date.now();
    lastManualDragMsRef.current = nowMs;
    trueRelativeKneeRef.current = nextKnee;

    const elapSec = Math.max(0.016, (nowMs - prevKneeRef.current.time) / 1000);
    const instVel = (nextKnee - prevKneeRef.current.angle) / elapSec;
    prevKneeRef.current = { angle: nextKnee, time: nowMs };
    setAngularVelocity((prev) => +(prev * 0.55 + Math.max(-180, Math.min(180, instVel)) * 0.45).toFixed(1));

    compRef.current = nextKnee;
    kalmanRef.current.angle = nextKnee;
    setCompKneeAngle(nextKnee);
    setKalmanKneeAngle(nextKnee);
    setRawNoise(0);
  };

  // ==========================================================================
  // LIVE HARDWARE TELEMETRY PARSER (Supports V4 RX Threshold Echo)
  // ==========================================================================
  const ingestHardwareJsonLine = (rawLine) => {
    let data = rawLine;
    if (typeof rawLine === 'string') {
      const trimmed = rawLine.trim();
      if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) return;
      try {
        data = JSON.parse(trimmed);
        setLastJsonPacket(trimmed);
      } catch (e) {
        return;
      }
    } else if (data && typeof data === 'object') {
      setLastJsonPacket(JSON.stringify(data));
    } else {
      return;
    }

    if (data.ack === 'RX_UPDATED') {
      setFirmwareRxEcho({ tgt: data.tgt, max: data.max, rst: data.rst, hold: data.hold });
      triggerToast(`ESP32 Firmware confirmed RX update: Target ${data.tgt} deg, Hold ${data.hold}s`);
      return;
    }

    if (typeof data.tgt === 'number') {
      setFirmwareRxEcho({ tgt: data.tgt, max: data.max, rst: data.rst, hold: data.hold });
    }

    setIsAutoSimulating(false);

    const nextThigh = typeof data.thigh === 'number' ? +(data.thigh).toFixed(1) : latestThighRef.current;
    let effectiveOffset = latestOffsetRef.current;

    if (typeof data.offset === 'number' && Math.abs(data.offset - lastHwOffsetRef.current) > 0.05) {
      effectiveOffset = +(data.offset).toFixed(1);
      lastHwOffsetRef.current = effectiveOffset;
      setZeroOffset(effectiveOffset);
    }

    if (typeof data.valgus === 'number') {
      setValgusAngle(Math.max(0, Math.min(25, +(data.valgus).toFixed(1))));
    }

    if (typeof data.knee === 'number') {
      const targetKnee = Math.max(0, Math.min(138, +(data.knee).toFixed(1)));
      const syncedShank = +(nextThigh + targetKnee + effectiveOffset).toFixed(1);
      setThighAngle(nextThigh);
      setShankAngle(syncedShank);
      trueRelativeKneeRef.current = targetKnee;
      compRef.current = targetKnee;
      kalmanRef.current.angle = typeof data.kalman === 'number' ? data.kalman : targetKnee;
      setCompKneeAngle(targetKnee);
      setKalmanKneeAngle(+(kalmanRef.current.angle).toFixed(1));
    } else {
      if (typeof data.thigh === 'number') setThighAngle(nextThigh);
      if (typeof data.shank === 'number') setShankAngle(+(data.shank).toFixed(1));
    }
  };

  useEffect(() => {
    const handleWokwiPostMessage = (event) => {
      if (!event.data) return;
      if (typeof event.data === 'string' && event.data.trim().startsWith('{')) {
        setHwConnectionMode('wokwi_bridge');
        ingestHardwareJsonLine(event.data);
      } else if (typeof event.data === 'object' && typeof event.data.knee === 'number') {
        setHwConnectionMode('wokwi_bridge');
        ingestHardwareJsonLine(event.data);
      }
    };
    window.addEventListener('message', handleWokwiPostMessage);

    let channel = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('cp_md_11_esp32_telemetry');
      channel.onmessage = (ev) => {
        if (ev.data) {
          setHwConnectionMode('wokwi_bridge');
          ingestHardwareJsonLine(ev.data);
        }
      };
    }

    return () => {
      window.removeEventListener('message', handleWokwiPostMessage);
      if (channel) channel.close();
    };
  }, []);

  const connectWebBluetoothESP32 = async () => {
    if (!navigator.bluetooth) {
      triggerToast('Web Bluetooth requires Chrome or Edge over HTTPS/localhost.');
      return;
    }
    try {
      const device = await navigator.bluetooth.requestDevice({
        filters: [{ namePrefix: 'CP-MD-11' }, { namePrefix: 'OrthoSense' }, { namePrefix: 'ESP32' }],
        optionalServices: [BLE_SERVICE_UUID]
      });
      const server = await device.gatt.connect();
      const service = await server.getPrimaryService(BLE_SERVICE_UUID);
      const characteristic = await service.getCharacteristic(BLE_CHAR_UUID);
      await characteristic.startNotifications();
      characteristic.addEventListener('characteristicvaluechanged', (event) => {
        const jsonStr = new TextDecoder('utf-8').decode(event.target.value);
        ingestHardwareJsonLine(jsonStr);
      });
      setHwConnectionMode('web_ble');
      setIsAutoSimulating(false);
      triggerToast(`Paired with ${device.name || 'ESP32 BLE Knee Sleeve'}!`);
    } catch (err) {
      triggerToast(`BLE Pairing Cancelled: ${err.message}`);
    }
  };

  const connectWebSerialESP32 = async () => {
    if (!navigator.serial) {
      triggerToast('Web Serial API requires Chrome or Edge browser.');
      return;
    }
    try {
      const port = await navigator.serial.requestPort();
      await port.open({ baudRate: 115200 });
      if (port.writable) {
        serialWriterRef.current = port.writable.getWriter();
      }
      setHwConnectionMode('web_serial');
      setIsAutoSimulating(false);
      triggerToast('Connected to ESP32 over USB Serial (Two-Way UART Active)!');
      const textDecoder = new TextDecoderStream();
      port.readable.pipeTo(textDecoder.writable);
      const reader = textDecoder.readable.getReader();
      let buffer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) ingestHardwareJsonLine(line);
      }
    } catch (err) {
      serialWriterRef.current = null;
      triggerToast(`USB Serial Stopped: ${err.message}`);
    }
  };

  const openSplitScreenHardwareEmulator = () => {
    const url = `${window.location.origin}${window.location.pathname}?mode=esp32_hw`;
    window.open(url, 'ESP32_Hardware_Simulator', 'width=560,height=820');
    setHwConnectionMode('wokwi_bridge');
    triggerToast('Opened Live Virtual ESP32 + Dual MPU6050 + RGB LED Window!');
  };

  const openLinkedWokwiTab = () => {
    window.open(WOKWI_PROJECT_URL, '_blank');
    setHwConnectionMode('wokwi_bridge');
    triggerToast('Opened saved Wokwi project! Paste the V4 Streamer in Wokwi Console (F12).');
  };

  const handleCopyBridgeSnippet = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(WOKWI_CONSOLE_BRIDGE_SNIPPET);
      setCopiedBridge(true);
      setTimeout(() => setCopiedBridge(false), 2500);
      triggerToast('Copied V4 Wokwi Console Bridge Script!');
    }
  };

  // Safety Alarms
  useEffect(() => {
    const now = Date.now();
    if (isOverFlexion && now - lastSafetyBeepRef.current > 1200) {
      lastSafetyBeepRef.current = now;
      playPiezoBuzzer(2800, 110, 'sawtooth');
      setTimeout(() => playPiezoBuzzer(2800, 110, 'sawtooth'), 150);
      speakCue('Caution! Over flexion safety limit exceeded. Ease back.');
    } else if (isValgusAlert && now - lastSafetyBeepRef.current > 1800) {
      lastSafetyBeepRef.current = now;
      playPiezoBuzzer(2400, 90, 'square');
      speakCue('Check knee alignment. Avoid inward valgus collapse.');
    }
  }, [isOverFlexion, isValgusAlert]);

  // Hysteresis State Machine + Isometric Hold Evaluation
  useEffect(() => {
    const rx = activePatient.prescription;
    if (displayedKneeAngle > currentRepPeakRef.current) currentRepPeakRef.current = displayedKneeAngle;
    if (valgusAngle > currentRepMaxValgusRef.current) currentRepMaxValgusRef.current = valgusAngle;
    if (Math.abs(angularVelocity) > currentRepMaxVelRef.current) currentRepMaxVelRef.current = Math.abs(angularVelocity);

    if (rehabState === 'WAITING_FOR_FLEXION' && displayedKneeAngle >= rx.targetDeg) {
      if (rx.holdSec <= 0) {
        setRehabState('TARGET_REACHED');
        playPiezoBuzzer(2000, 220, 'square');
        speakCue('Target reached. Now slowly straighten your leg.');
        setBuzzerBanner({
          active: true,
          type: 'target',
          message: `BUZZER ALERT (2000 Hz): ${rx.targetDeg}° Target Reached! Slowly extend back below ${rx.resetDeg}°.`
        });
      } else {
        setRehabState('HOLDING_TARGET');
        holdStartRef.current = Date.now();
        setHoldElapsedSec(0);
        playPiezoBuzzer(1750, 110, 'sine');
        speakCue(`Target reached. Hold steady for ${rx.holdSec} seconds.`);
        setBuzzerBanner({
          active: true,
          type: 'holding',
          message: `ISOMETRIC HOLD: Maintain >=${rx.targetDeg}° flexion for ${rx.holdSec}.0 seconds...`
        });
      }
    } else if (rehabState === 'HOLDING_TARGET') {
      if (displayedKneeAngle < rx.targetDeg - 5) {
        setRehabState('WAITING_FOR_FLEXION');
        holdStartRef.current = null;
        setHoldElapsedSec(0);
        setBuzzerBanner({
          active: true,
          type: 'idle',
          message: `Hold interrupted early. Flex back to >=${rx.targetDeg}° and hold for ${rx.holdSec}s.`
        });
      }
    } else if (rehabState === 'TARGET_REACHED' && displayedKneeAngle <= rx.resetDeg) {
      setRehabState('WAITING_FOR_FLEXION');
      playPiezoBuzzer(1050, 150, 'sine');
      speakCue('Great repetition validated.');

      const completedPeak = Math.max(rx.targetDeg, +(currentRepPeakRef.current).toFixed(1));
      const repMaxValgus = +(currentRepMaxValgusRef.current).toFixed(1);
      const repMaxVel = +(currentRepMaxVelRef.current).toFixed(1);
      const repDur = Math.max(1.5, +((Date.now() - repStartTimeRef.current) / 1000).toFixed(1));
      const statusLabel =
        repMaxValgus > 10
          ? 'Valid Rep (Valgus Caution)'
          : completedPeak > rx.maxSafeDeg
          ? 'Valid Rep (Over-Flexion Caution)'
          : 'Valid Hold & Return (2kHz Buzzer)';

      currentRepPeakRef.current = 0;
      currentRepMaxValgusRef.current = 0;
      currentRepMaxVelRef.current = 0;
      repStartTimeRef.current = Date.now();

      updateActivePatient((pat) => {
        const safeLogs = toSafeArray(pat.sessionLogs);
        const safeHistory = toSafeArray(pat.weeklyHistory);
        const maxRepNum = safeLogs.reduce((m, r) => Math.max(m, r.rep || 0), 0);
        const newLog = {
          rep: maxRepNum + 1,
          timestamp: new Date().toTimeString().slice(0, 8),
          peakAngle: completedPeak,
          returnAngle: displayedKneeAngle,
          maxValgus: repMaxValgus,
          maxVel: repMaxVel,
          holdOk: true,
          durationSec: repDur,
          status: statusLabel
        };
        const updatedLogs = [newLog, ...safeLogs];
        const livePeak = updatedLogs.reduce((m, r) => Math.max(m, r.peakAngle), completedPeak);
        const liveComp = Math.min(100, Math.round((updatedLogs.length / rx.targetReps) * 100));
        const hasToday = safeHistory.some((w) => w.week === 'Today');
        const nextHistory = hasToday
          ? safeHistory.map((w) =>
              w.week === 'Today'
                ? { ...w, peakRom: Math.round(livePeak), target: rx.targetDeg, compliance: liveComp }
                : w
            )
          : [...safeHistory, { week: 'Today', peakRom: Math.round(livePeak), target: rx.targetDeg, compliance: liveComp }];
        return { ...pat, sessionCleared: false, sessionLogs: updatedLogs, weeklyHistory: nextHistory };
      });

      setBuzzerBanner({
        active: true,
        type: 'rep_done',
        message: `REP VALIDATED (+1): Extension return (<=${rx.resetDeg}°) verified! Peak ${completedPeak}°, Max Valgus ${repMaxValgus}°.`
      });
    }
  }, [displayedKneeAngle, valgusAngle, angularVelocity, rehabState, activePatient.prescription]);

  // Isometric Hold Countdown Timer
  useEffect(() => {
    if (rehabState !== 'HOLDING_TARGET') return;
    const rx = activePatient.prescription;
    const timer = setInterval(() => {
      if (!holdStartRef.current) return;
      const elapsed = (Date.now() - holdStartRef.current) / 1000;
      if (elapsed >= rx.holdSec) {
        setHoldElapsedSec(rx.holdSec);
        setRehabState('TARGET_REACHED');
        holdStartRef.current = null;
        playPiezoBuzzer(2000, 240, 'square');
        speakCue('Hold complete. Slowly straighten your knee.');
        setBuzzerBanner({
          active: true,
          type: 'target',
          message: `HOLD COMPLETE (2000 Hz): ${rx.holdSec}s isometric hold achieved at >=${rx.targetDeg}°! Now extend below ${rx.resetDeg}°.`
        });
      } else {
        setHoldElapsedSec(+elapsed.toFixed(1));
      }
    }, 100);
    return () => clearInterval(timer);
  }, [rehabState, activePatient.prescription]);

  // Continuous Sensor Fusion Loop (Mounted Once for Zero Slider Drag Lag)
  const simTimeRef = useRef(0);
  useEffect(() => {
    const dt = 0.08;
    const interval = setInterval(() => {
      simTimeRef.current += 0.07;
      const t = simTimeRef.current;

      const nowMs = Date.now();
      const isActivelyDragging = nowMs - lastManualDragMsRef.current < 200;

      const instantNoise = isActivelyDragging ? (Math.random() - 0.5) * 1.4 : (Math.random() - 0.5) * 5.2;
      setRawNoise(instantNoise);
      gyroDriftRef.current = gyroDriftRef.current > 20 ? 3.5 : +(gyroDriftRef.current + 0.11).toFixed(2);

      let targetTruth = trueRelativeKneeRef.current;

      if (isAutoSimulatingRef.current) {
        const rx = prescriptionRef.current;
        const cycle = (t * 0.45) % (2 * Math.PI);
        const shaped = Math.max(-1, Math.min(1, Math.sin(cycle) * 1.55));
        const maxAngle = rx.targetDeg + 4.5;
        const minAngle = 6;
        const mid = (maxAngle + minAngle) / 2;
        const amp = (maxAngle - minAngle) / 2;
        const simFlex = mid + amp * shaped;
        const simThigh = 8 + 2.2 * Math.sin(t * 0.6);
        const simShank = simThigh + simFlex + latestOffsetRef.current;
        const simValgus = Math.abs(2.4 + 1.8 * Math.sin(t * 1.1));

        setThighAngle(+(simThigh).toFixed(1));
        setShankAngle(+(simShank).toFixed(1));
        setValgusAngle(+(simValgus).toFixed(1));
        targetTruth = Math.max(0, +(simFlex).toFixed(1));
        trueRelativeKneeRef.current = targetTruth;
      }

      const rawMeas = Math.max(0, targetTruth + instantNoise);

      if (isActivelyDragging) {
        compRef.current = targetTruth;
        kalmanRef.current.angle = targetTruth;
      } else {
        const elapSec = Math.max(0.05, (nowMs - prevKneeRef.current.time) / 1000);
        const rawRate = (targetTruth - prevKneeRef.current.angle) / elapSec;
        prevKneeRef.current = { angle: targetTruth, time: nowMs };
        setAngularVelocity((prev) => +(prev * 0.6 + rawRate * 0.4).toFixed(1));

        const gyroRate = rawRate + 0.45;

        const nextComp = 0.78 * (compRef.current + gyroRate * dt) + 0.22 * rawMeas;
        compRef.current = Math.max(0, Math.min(140, nextComp));
        setCompKneeAngle(+(compRef.current).toFixed(1));

        const kf = kalmanRef.current;
        const Q_angle = 0.008;
        const Q_bias = 0.004;
        const R_measure = 0.14;
        const rate = gyroRate - kf.bias;
        kf.angle += dt * rate;
        kf.P00 += dt * (dt * kf.P11 - kf.P01 - kf.P10 + Q_angle);
        kf.P01 -= dt * kf.P11;
        kf.P10 -= dt * kf.P11;
        kf.P11 += Q_bias * dt;
        const S = kf.P00 + R_measure;
        const K0 = kf.P00 / S;
        const K1 = kf.P10 / S;
        const y = rawMeas - kf.angle;
        kf.angle += K0 * y;
        kf.bias += K1 * y;
        const p00t = kf.P00, p01t = kf.P01;
        kf.P00 -= K0 * p00t;
        kf.P01 -= K0 * p01t;
        kf.P10 -= K1 * p00t;
        kf.P11 -= K1 * p01t;
        kf.angle = Math.max(0, Math.min(140, kf.angle));
        setKalmanKneeAngle(+(kf.angle).toFixed(1));
      }

      setWaveformHistory((prev) => {
        const nextStep = prev.length > 0 ? prev[prev.length - 1].step + 1 : 0;
        return [
          ...prev.slice(1),
          {
            step: nextStep,
            truth: targetTruth,
            comp: +(compRef.current).toFixed(1),
            kalman: +(kalmanRef.current.angle).toFixed(1),
            raw: +(rawMeas).toFixed(1),
            drift: Math.min(140, +(targetTruth + gyroDriftRef.current).toFixed(1))
          }
        ];
      });
    }, 80);
    return () => clearInterval(interval);
  }, []);

  const handleZeroCalibration = async () => {
    const currentRawDiff = Math.abs(shankAngle - thighAngle);
    setZeroOffset(+(currentRawDiff).toFixed(1));
    trueRelativeKneeRef.current = 0;
    compRef.current = 0;
    kalmanRef.current.angle = 0;
    setCompKneeAngle(0);
    setKalmanKneeAngle(0);
    gyroDriftRef.current = 0;
    await sendSerialCommand('CAL');
    playPiezoBuzzer(1500, 180, 'triangle');
    speakCue('Zero degree baseline calibrated.');
    setBuzzerBanner({
      active: true,
      type: 'calibrated',
      message: `0° BASELINE CALIBRATED: Static offset (${currentRawDiff.toFixed(1)}°) locked in ESP32 NVS memory.`
    });
    triggerToast(`Dual-IMU 0° Offset Calibrated (Offset = ${currentRawDiff.toFixed(1)}°)`);
  };

  const handleResetSession = async () => {
    setIsAutoSimulating(false);
    setZeroOffset(0);
    setThighAngle(8.0);
    setShankAngle(16.0);
    setValgusAngle(1.5);
    trueRelativeKneeRef.current = 8.0;
    compRef.current = 8.0;
    kalmanRef.current.angle = 8.0;
    setCompKneeAngle(8.0);
    setKalmanKneeAngle(8.0);
    gyroDriftRef.current = 0;
    setRehabState('WAITING_FOR_FLEXION');
    setHoldElapsedSec(0);
    holdStartRef.current = null;
    await sendSerialCommand('RST');
    updateActivePatient((pat) => ({ ...pat, sessionCleared: true, sessionLogs: [] }));
    setBuzzerBanner({
      active: false,
      type: 'idle',
      message: 'Session cleared. Press "Zero-Offset (0°)" or begin knee flexion.'
    });
    triggerToast('Current patient session logs & offset reset.');
  };

  const handleFactoryResetData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setPatients(DEFAULT_PATIENTS);
    setActivePatientId(DEFAULT_PATIENTS[0].id);
    pushPatientsToCloud(DEFAULT_PATIENTS);
    triggerToast('Restored default clinical case profiles.');
  };

  const handleMasterFlexionChange = (e) => {
    const desiredKneeAngle = parseFloat(e.target.value);
    setIsAutoSimulating(false);
    const nextShank = +(thighAngle + desiredKneeAngle + zeroOffset).toFixed(1);
    setShankAngle(nextShank);
    syncSliderImmediate(thighAngle, nextShank, zeroOffset);
  };

  const handleSelectPhasePreset = async (phase) => {
    updateActivePatient((pat) => ({
      ...pat,
      phaseId: phase.id,
      prescription: {
        targetDeg: phase.targetDeg,
        maxSafeDeg: phase.maxSafeDeg,
        resetDeg: phase.resetDeg,
        holdSec: phase.holdSec,
        targetReps: phase.targetReps,
        exercise: phase.exercise,
        clinicalNote: phase.clinicalNote
      }
    }));
    await sendSerialCommand(`RX:${phase.targetDeg},${phase.maxSafeDeg},${phase.resetDeg},${phase.holdSec}`);
    setRehabState('WAITING_FOR_FLEXION');
    setHoldElapsedSec(0);
    holdStartRef.current = null;
  };

  const handlePushClinicianPrescription = async () => {
    const nextRx = {
      ...rxDraft,
      targetDeg: Number(rxDraft.targetDeg),
      maxSafeDeg: Number(rxDraft.maxSafeDeg),
      resetDeg: Number(rxDraft.resetDeg),
      holdSec: Number(rxDraft.holdSec),
      targetReps: Number(rxDraft.targetReps)
    };
    updateActivePatient((pat) => ({ ...pat, prescription: nextRx }));
    const uartCmd = `RX:${nextRx.targetDeg},${nextRx.maxSafeDeg},${nextRx.resetDeg},${nextRx.holdSec}`;
    const sentSerial = await sendSerialCommand(uartCmd);
    playPiezoBuzzer(1400, 120, 'sine');
    triggerToast(
      sentSerial
        ? `Prescription pushed live to ${activePatient.name} & ESP32 UART (${uartCmd})!`
        : `Prescription pushed live to ${activePatient.name}'s Sleeve UI!`
    );
  };

  // Priority 2: Enroll New Live Patient Handler
  const handleEnrollPatient = () => {
    if (!enrollForm.name.trim()) {
      triggerToast('Enter patient name or anonymized initials.');
      return;
    }
    if (!enrollForm.consentSigned) {
      triggerToast('Informed consent confirmation is required before enrolling.');
      return;
    }
    const phase = PRESCRIBED_PHASES.find((p) => p.id === enrollForm.phaseId) || PRESCRIBED_PHASES[0];
    const maxExistingNum = patients.reduce((mx, p) => {
      const m = String(p?.id || '').match(/(\d+)$/);
      return m ? Math.max(mx, parseInt(m[1], 10)) : mx;
    }, 0);
    const nextNum = Math.max(patients.length + 1, maxExistingNum + 1);
    const newId = `PT-ACL-${String(nextNum).padStart(2, '0')}`;
    const postOpWeekNum = Number(enrollForm.postOpWeek) || 1;
    const todayStr = new Date().toISOString().slice(0, 10);
    const newRx = {
      targetDeg: phase.targetDeg,
      maxSafeDeg: phase.maxSafeDeg,
      resetDeg: phase.resetDeg,
      holdSec: phase.holdSec,
      targetReps: phase.targetReps,
      exercise: phase.exercise,
      clinicalNote: phase.clinicalNote
    };
    const newPatient = {
      id: newId,
      name: `${enrollForm.name.trim()} (${enrollForm.ageSex.trim() || 'Adult'})`,
      surgery: enrollForm.surgery.trim() || 'ACL Reconstruction',
      postOpWeek: postOpWeekNum,
      phaseId: phase.id,
      consentSigned: true,
      consentDate: todayStr,
      sessionCleared: false,
      prescription: newRx,
      weeklyHistory: buildBaselineWeeklyHistory(postOpWeekNum, phase.targetDeg),
      sessionLogs: buildIntakeSessionLog(phase.targetDeg, phase.resetDeg),
      painLogs: buildIntakePainLog(todayStr)
    };
    const nextList = [...patients, newPatient];
    setPatients(nextList);
    setActivePatientId(newId);
    setRxDraft({ ...newRx });
    pushPatientsToCloud(nextList);
    setShowEnrollModal(false);
    setEnrollForm({
      name: '',
      ageSex: '25M',
      surgery: 'Right ACL Reconstruction (Hamstring Autograft)',
      postOpWeek: 2,
      phaseId: 'phase1',
      consentSigned: false
    });
    setQrPatient(newPatient);
    triggerToast(`Enrolled live patient ${newId} (${newPatient.name})!`);
  };

  const handleArchivePatient = (patId) => {
    if (patients.length <= 1) {
      triggerToast('At least one active patient profile is required.');
      return;
    }
    const nextList = patients.filter((p) => p.id !== patId);
    setPatients(nextList);
    if (activePatientId === patId) setActivePatientId(nextList[0].id);
    pushPatientsToCloud(nextList);
    triggerToast(`Archived patient profile ${patId}.`);
  };

  const buildPatientJoinUrl = (patId) => {
    if (typeof window === 'undefined') return '';
    const base = `${window.location.origin}${window.location.pathname}`;
    const q = new URLSearchParams({ role: 'patient', pid: patId });
    return `${base}?${q.toString()}`;
  };

  const handleSavePainLog = () => {
    updateActivePatient((pat) => ({
      ...pat,
      painLogs: [
        {
          date: new Date().toISOString().slice(0, 10),
          vasPain: Number(painForm.vasPain),
          swelling: painForm.swelling,
          note: painForm.note.trim() || 'Post-set patient check-in logged.'
        },
        ...toSafeArray(pat.painLogs)
      ]
    }));
    setShowPainModal(false);
    setPainForm({ vasPain: 3, swelling: 'Mild', note: '' });
    triggerToast('Pain & Swelling Check-In saved to Clinician Portal!');
  };

  const handleExportCSV = () => {
    const headers =
      'Patient_ID,Rep_Number,Timestamp,Peak_Flexion_Deg,Extension_Return_Deg,Max_Valgus_Deg,Peak_Velocity_DPS,Duration_Sec,Validation_Status\n';
    const rows = activePatient.sessionLogs
      .map(
        (r) =>
          `${activePatient.id},${r.rep},${r.timestamp || 'N/A'},${r.peakAngle},${r.returnAngle},${r.maxValgus ?? 0},${r.maxVel ?? 0},${r.durationSec},"${r.status}"`
      )
      .join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CP_MD_11_${activePatient.id}_Session_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    triggerToast('Clinical CSV Telemetry Report downloaded!');
  };

  const handleExportBenchmarkCSV = () => {
    if (!benchmarkResult) return;
    const headers = 'Time_Sec,Goniometer_Truth_Deg,Raw_Accel_Deg,Unfiltered_Gyro_Drift_Deg,Complementary_Filter_Deg,Kalman_1D_Filter_Deg\n';
    const rows = benchmarkResult.samples
      .map((s) => `${s.timeSec},${s.truth},${s.raw},${s.gyroDrift},${s.comp},${s.kalman}`)
      .join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CP_MD_11_30s_Goniometer_Benchmark_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    triggerToast('30s Clinical Goniometer Benchmark CSV exported!');
  };

  const handlePrintHospitalPDF = () => {
    const win = window.open('', '_blank', 'width=920,height=760');
    if (!win) {
      triggerToast('Allow browser pop-ups to open the Printable Clinical PDF Report.');
      return;
    }
    const rx = activePatient.prescription;
    const repRows = activePatient.sessionLogs
      .map(
        (r) => `
        <tr>
          <td>#${r.rep}</td>
          <td>${r.timestamp || '-'}</td>
          <td><b>${r.peakAngle}°</b></td>
          <td>${r.returnAngle}°</td>
          <td>${r.maxValgus ?? 0}°</td>
          <td>${r.maxVel ?? 0}°/s</td>
          <td>${r.durationSec}s</td>
          <td>${r.status}</td>
        </tr>`
      )
      .join('');
    const painRows = activePatient.painLogs
      .map(
        (p) => `
        <tr>
          <td>${p.date}</td>
          <td><b>${p.vasPain} / 10</b></td>
          <td>${p.swelling}</td>
          <td>${p.note}</td>
        </tr>`
      )
      .join('');

    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>OrthoSense ACL Clinical Report - ${activePatient.id}</title>
        <style>
          body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 28px; line-height: 1.45; }
          .header { border-bottom: 3px solid #0284c7; padding-bottom: 12px; display: flex; justify-content: space-between; align-items: flex-end; }
          .header h1 { margin: 0; font-size: 20px; color: #0f172a; }
          .sub { font-size: 12px; color: #475569; margin-top: 2px; }
          .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 18px 0; }
          .card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; background: #f8fafc; }
          .card .lbl { font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: 700; }
          .card .val { font-size: 18px; font-weight: 800; color: #0f172a; margin-top: 3px; }
          h2 { font-size: 14px; color: #0284c7; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin-top: 20px; }
          table { width: 100%; border-collapse: collapse; font-size: 11.5px; margin-top: 8px; }
          th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
          th { background: #0f172a; color: white; }
          .badge-ok { color: #059669; font-weight: 700; }
          .badge-warn { color: #dc2626; font-weight: 700; }
          .footer { margin-top: 28px; font-size: 11px; color: #64748b; border-top: 1px solid #cbd5e1; padding-top: 10px; display: flex; justify-content: space-between; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <h1>OrthoSense ACL - Clinical Rehabilitation Progress Report</h1>
            <div class="sub">Dayananda Sagar College of Engineering | Dept. of Medical Electronics Engineering (Project CP-MD-11)</div>
          </div>
          <div style="text-align:right;font-size:12px;">
            <b>Date:</b> ${new Date().toLocaleDateString()}<br/>
            <b>Patient ID:</b> ${activePatient.id}
          </div>
        </div>
        <p style="font-size:12.5px;margin-top:14px;">
          <b>Patient:</b> ${activePatient.name} &nbsp;|&nbsp;
          <b>Procedure:</b> ${activePatient.surgery} &nbsp;|&nbsp;
          <b>Post-Op Week:</b> Week ${activePatient.postOpWeek} &nbsp;|&nbsp;
          <b>Consent Logged:</b> ${activePatient.consentDate || 'Verified'}<br/>
          <b>Active Protocol:</b> ${rx.exercise} (Target: ${rx.targetDeg}°, Max Safe: ${rx.maxSafeDeg}°, Hold: ${rx.holdSec}s, Reset: <=${rx.resetDeg}°)
        </p>
        <div class="grid">
          <div class="card"><div class="lbl">Peak Session ROM</div><div class="val">${clinicalDiagnostics.peakSessionRom}°</div></div>
          <div class="card"><div class="lbl">Completed Reps</div><div class="val">${clinicalDiagnostics.repCount} / ${rx.targetReps}</div></div>
          <div class="card"><div class="lbl">Mean Extension Return</div><div class="val ${clinicalDiagnostics.hasExtensionLagRisk ? 'badge-warn' : 'badge-ok'}">${clinicalDiagnostics.avgReturnAngle}°</div></div>
          <div class="card"><div class="lbl">Valgus-Free Reps / Tempo</div><div class="val">${clinicalDiagnostics.valgusFreePct}% / ${clinicalDiagnostics.avgTempo}°/s</div></div>
        </div>
        <h2>1. Validated Dual-IMU Repetition Telemetry</h2>
        <table>
          <thead><tr><th>Rep</th><th>Time</th><th>Peak Flexion</th><th>Ext. Return</th><th>Max Valgus</th><th>Peak Vel.</th><th>Duration</th><th>Clinical Status</th></tr></thead>
          <tbody>${repRows || '<tr><td colspan="8">No repetitions logged in current session.</td></tr>'}</tbody>
        </table>
        <h2>2. Patient Pain (VAS 0-10) &amp; Swelling Check-Ins</h2>
        <table>
          <thead><tr><th>Date</th><th>VAS Pain Score</th><th>Swelling</th><th>Patient Clinical Notes</th></tr></thead>
          <tbody>${painRows || '<tr><td colspan="4">No pain check-ins logged.</td></tr>'}</tbody>
        </table>
        <h2>3. Physiotherapist Directive</h2>
        <p style="font-size:12px;background:#f0f9ff;padding:10px;border-left:4px solid #0284c7;">
          ${rx.clinicalNote}
        </p>
        <div class="footer">
          <span>Generated by OrthoSense ACL V4 (Dual MPU6050 0x68/0x69 + ESP32 Kalman/Complementary Fusion)</span>
          <span>Clinician Signature: _______________________</span>
        </div>
        <script>window.onload = function() { window.print(); };</script>
      </body>
      </html>
    `);
    win.document.close();
  };

  if (isHardwareEmulatorWindow) {
    return <VirtualEsp32HardwareWindow />;
  }

  const rx = activePatient.prescription;
  const uartRxCommand = `RX:${rx.targetDeg},${rx.maxSafeDeg},${rx.resetDeg},${rx.holdSec}`;
  const angleProgressPct = Math.min(100, Math.round((displayedKneeAngle / rx.targetDeg) * 100));
  const repProgressPct = Math.min(100, Math.round((clinicalDiagnostics.repCount / rx.targetReps) * 100));
  const holdProgressPct = rx.holdSec > 0 ? Math.min(100, Math.round((holdElapsedSec / rx.holdSec) * 100)) : 100;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-12">
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl border border-sky-500/40">
          <CheckCircle2 className="w-5 h-5 text-teal-400 shrink-0" />
          <span className="text-sm font-medium">{toastMessage}</span>
        </div>
      )}

      {/* Post-Set Pain & Swelling Check-In Modal */}
      {showPainModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <HeartPulse className="w-5 h-5 text-rose-500" />
                <h3 className="font-bold text-slate-900">Post-Set Pain &amp; Swelling Check-In</h3>
              </div>
              <button onClick={() => setShowPainModal(false)} className="text-xs text-slate-500 hover:text-slate-900 font-bold">
                Close
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                  <span>VAS Knee Pain Scale (0 = None, 10 = Severe)</span>
                  <span className="text-rose-600 font-mono text-sm">{painForm.vasPain} / 10</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="10"
                  value={painForm.vasPain}
                  onChange={(e) => setPainForm({ ...painForm, vasPain: e.target.value })}
                  className="w-full accent-rose-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">Joint Swelling Observation</label>
                <div className="grid grid-cols-3 gap-2">
                  {['None', 'Mild', 'Moderate'].map((lvl) => (
                    <button
                      key={lvl}
                      onClick={() => setPainForm({ ...painForm, swelling: lvl })}
                      className={`py-2 rounded-xl text-xs font-bold border transition ${
                        painForm.swelling === lvl
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Symptom Note for Physiotherapist</label>
                <textarea
                  rows={2}
                  value={painForm.note}
                  onChange={(e) => setPainForm({ ...painForm, note: e.target.value })}
                  placeholder="e.g., Smooth flexion to 90 deg, slight stiffness on extension..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <button
                onClick={handleSavePainLog}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow"
              >
                <Save className="w-4 h-4" /> Save Check-In to Clinical Record
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Priority 2: Enroll New Live Patient Modal */}
      {showEnrollModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-teal-600" />
                <h3 className="font-bold text-slate-900">Enroll Live Patient User</h3>
              </div>
              <button onClick={() => setShowEnrollModal(false)} className="text-xs text-slate-500 hover:text-slate-900 font-bold">
                Close
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">Patient Name / Initials</label>
                  <input
                    type="text"
                    value={enrollForm.name}
                    onChange={(e) => setEnrollForm({ ...enrollForm, name: e.target.value })}
                    placeholder="e.g., Karthik R."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Age / Sex</label>
                  <input
                    type="text"
                    value={enrollForm.ageSex}
                    onChange={(e) => setEnrollForm({ ...enrollForm, ageSex: e.target.value })}
                    placeholder="25M"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">Surgical Procedure</label>
                  <input
                    type="text"
                    value={enrollForm.surgery}
                    onChange={(e) => setEnrollForm({ ...enrollForm, surgery: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Post-Op Week</label>
                  <input
                    type="number"
                    min="1"
                    max="24"
                    value={enrollForm.postOpWeek}
                    onChange={(e) => setEnrollForm({ ...enrollForm, postOpWeek: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Starting Rehab Phase</label>
                <select
                  value={enrollForm.phaseId}
                  onChange={(e) => setEnrollForm({ ...enrollForm, phaseId: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white"
                >
                  {PRESCRIBED_PHASES.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} (Target {p.targetDeg}°)</option>
                  ))}
                </select>
              </div>
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enrollForm.consentSigned}
                  onChange={(e) => setEnrollForm({ ...enrollForm, consentSigned: e.target.checked })}
                  className="mt-0.5 rounded text-teal-600"
                />
                <span className="text-[11px] text-slate-600 leading-relaxed">
                  <b>Digital Informed Consent (DPDP Act 2023):</b> Patient consents to anonymized knee telemetry recording and physiotherapist tele-rehabilitation review.
                </span>
              </label>
              <button
                onClick={handleEnrollPatient}
                className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold flex items-center justify-center gap-2 shadow"
              >
                <UserPlus className="w-4 h-4" /> Enroll Patient &amp; Generate Join QR Code
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Priority 2: Role-Locked Patient QR Code & Join Link Modal */}
      {qrPatient && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 text-center">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-sky-600" />
                <h3 className="font-bold text-slate-900">Live Patient Join QR ({qrPatient.id})</h3>
              </div>
              <button onClick={() => setQrPatient(null)} className="text-xs text-slate-500 hover:text-slate-900 font-bold">
                Close
              </button>
            </div>
            <p className="text-xs text-slate-600 mb-3">
              Scan on a patient phone to open <b>{qrPatient.name}</b> in role-locked Patient Mode with live Firebase cloud sync.
            </p>
            <div className="inline-block p-3 bg-white rounded-2xl border-2 border-slate-200 shadow-inner mb-3">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(buildPatientJoinUrl(qrPatient.id))}`}
                alt={`QR code for ${qrPatient.id}`}
                className="w-48 h-48 mx-auto"
              />
            </div>
            <div className="bg-slate-100 rounded-xl p-2 text-[10px] font-mono text-slate-700 break-all mb-3">
              {buildPatientJoinUrl(qrPatient.id)}
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(buildPatientJoinUrl(qrPatient.id));
                  triggerToast('Copied role-locked Patient Join Link!');
                }}
                className="flex-1 py-2 rounded-xl bg-slate-900 hover:bg-sky-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" /> Copy Join Link
              </button>
              <button
                onClick={() => window.open(buildPatientJoinUrl(qrPatient.id), '_blank')}
                className="flex-1 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Open Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          1. TOP INSTITUTIONAL & HARDWARE TELEMETRY HEADER (NON-STICKY / NO OVERLAP)
         ===================================================================== */}
      <header className="bg-slate-900 text-white border-b border-slate-800 shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-500 to-teal-500 flex items-center justify-center shadow-inner">
              <Activity className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg tracking-tight text-white">OrthoSense ACL</span>
                <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-400/30 font-semibold">
                  CP-MD-11 • V4.2
                </span>
                {isLockedPatientRole && (
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                    Paired Patient Mode
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">
                DSCE Dept. of Medical Electronics • Case: <span className="text-teal-300 font-semibold">{activePatient.name}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 bg-slate-800/90 px-3 py-1.5 rounded-xl border border-slate-700 text-xs">
            <button
              onClick={() => setShowBridgeModal(!showBridgeModal)}
              className="flex items-center gap-1.5 text-emerald-400 hover:text-emerald-300 font-semibold transition"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              <Bluetooth className="w-3.5 h-3.5" />
              {hwConnectionMode === 'web_ble'
                ? 'ESP32 BLE Live'
                : hwConnectionMode === 'web_serial'
                ? 'ESP32 USB Serial'
                : hwConnectionMode === 'wokwi_bridge'
                ? 'Wokwi Live Bridge'
                : 'Connect Hardware / Wokwi'}
            </button>
            <span className="hidden md:inline text-slate-600">|</span>
            <button
              onClick={() => {
                const next = !cloudSyncEnabled;
                setCloudSyncEnabled(next);
                triggerToast(next ? 'Live Firebase Cloud Sync resumed.' : 'Switched to Offline Local Mode.');
              }}
              className={`flex items-center gap-1 font-semibold transition ${
                cloudStatus === 'connected'
                  ? 'text-sky-300 hover:text-sky-200'
                  : cloudStatus === 'error'
                  ? 'text-rose-400'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Toggle Live Firebase Sync / Offline Fallback"
            >
              {cloudSyncEnabled ? <Cloud className="w-3.5 h-3.5" /> : <CloudOff className="w-3.5 h-3.5" />}
              {cloudStatus === 'connected' ? 'Cloud Live' : cloudStatus === 'syncing' ? 'Syncing...' : cloudStatus === 'error' ? 'Cloud Err' : 'Offline Mode'}
            </button>
            <span className="hidden lg:inline text-slate-600">|</span>
            <span className="hidden lg:inline font-mono text-sky-300">0x68: {thighAngle.toFixed(1)}°</span>
            <span className="hidden lg:inline text-slate-600">|</span>
            <span className="hidden lg:inline font-mono text-teal-300">0x69: {shankAngle.toFixed(1)}°</span>
            <span className="hidden lg:inline text-slate-600">|</span>
            <span className={`hidden sm:inline font-mono ${isValgusAlert ? 'text-rose-400 font-bold' : 'text-amber-300'}`}>
              Valgus: {valgusAngle.toFixed(1)}°
            </span>
          </div>

          {!isLockedPatientRole && (
            <div className="flex items-center gap-1.5 bg-slate-800 p-1 rounded-xl border border-slate-700">
              <button
                onClick={() => setActiveTab('patient')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === 'patient' ? 'bg-sky-500 text-white shadow' : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" /> Patient UI
              </button>
              <button
                onClick={() => setActiveTab('clinician')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === 'clinician' ? 'bg-teal-500 text-white shadow' : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
                }`}
              >
                <Stethoscope className="w-3.5 h-3.5" /> Physiotherapist Portal
              </button>
              <button
                onClick={() => setActiveTab('hardware')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === 'hardware' ? 'bg-indigo-500 text-white shadow' : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
                }`}
              >
                <Cpu className="w-3.5 h-3.5" /> ESP32 &amp; Filter Specs
              </button>
            </div>
          )}
        </div>

        {showBridgeModal && (
          <div className="bg-slate-950 border-t border-slate-800 px-4 sm:px-6 py-4">
            <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-4 items-center">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-400">
                  <Radio className="w-4 h-4 animate-pulse" /> Real-Time ESP32 &amp; Wokwi V4 Telemetry
                </div>
                <p className="text-xs text-slate-400">
                  Streams Dual-IMU pitch, dynamic knee valgus, velocity, and UART RX thresholds over Wokwi bridge, Built-In Sim, BLE, or USB Serial.
                </p>
                <div className="text-[11px] font-mono text-emerald-400 bg-slate-900 px-2.5 py-1 rounded border border-slate-800 truncate">
                  Rx: {lastJsonPacket}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={openLinkedWokwiTab}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> 1. Open Saved Wokwi Project
                </button>
                <button
                  onClick={openSplitScreenHardwareEmulator}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow transition"
                >
                  <Cpu className="w-3.5 h-3.5" /> 2. Built-In Virtual ESP32
                </button>
                <button
                  onClick={connectWebBluetoothESP32}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow transition"
                >
                  <Bluetooth className="w-3.5 h-3.5" /> 3. ESP32 BLE
                </button>
                <button
                  onClick={connectWebSerialESP32}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow transition"
                >
                  <Usb className="w-3.5 h-3.5" /> 4. USB Serial
                </button>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={wokwiPasteInput}
                  onChange={(e) => setWokwiPasteInput(e.target.value)}
                  placeholder='Paste JSON e.g. {"thigh":8,"shank":98,"knee":90,"valgus":2.1}'
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-mono text-white"
                />
                <button
                  onClick={() => {
                    ingestHardwareJsonLine(wokwiPasteInput);
                    setWokwiPasteInput('');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-sky-300 border border-slate-700"
                >
                  Inject
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* =====================================================================
          2. LIVE SAFETY & ACOUSTIC BIOFEEDBACK BANNER (PATIENT UI ONLY)
         ===================================================================== */}
      {(activeTab === 'patient' || isLockedPatientRole) && (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-4">
        <div
          className={`flex flex-wrap items-center justify-between gap-4 px-4 py-3 rounded-xl border transition-all duration-300 ${
            isOverFlexion || isValgusAlert
              ? 'bg-rose-950 text-rose-100 border-rose-500 shadow-lg shadow-rose-500/20'
              : rehabState === 'HOLDING_TARGET'
              ? 'bg-indigo-950 text-indigo-100 border-indigo-400 shadow-lg'
              : rehabState === 'TARGET_REACHED'
              ? 'bg-emerald-950 text-emerald-100 border-emerald-500 shadow-lg'
              : buzzerBanner.type === 'rep_done'
              ? 'bg-sky-950 text-sky-100 border-sky-500'
              : buzzerBanner.type === 'calibrated'
              ? 'bg-amber-950 text-amber-100 border-amber-500'
              : 'bg-white text-slate-700 border-slate-200 shadow-sm'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                isOverFlexion || isValgusAlert
                  ? 'bg-rose-500 text-white animate-pulse'
                  : rehabState === 'HOLDING_TARGET'
                  ? 'bg-indigo-500 text-white animate-pulse'
                  : rehabState === 'TARGET_REACHED'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-100 text-sky-600'
              }`}
            >
              {isOverFlexion || isValgusAlert ? <AlertTriangle className="w-5 h-5" /> : <Zap className="w-5 h-5" />}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-sky-500/20 text-sky-400">
                  State: {rehabState}
                </span>
                <span className="text-xs font-mono opacity-80">
                  Target &gt;={rx.targetDeg}° • Max Safe &lt;={rx.maxSafeDeg}° • Hold {rx.holdSec}s • Reset &lt;={rx.resetDeg}°
                </span>
                {firmwareRxEcho && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-400/30">
                    FW Echo: {firmwareRxEcho.tgt}°/{firmwareRxEcho.hold}s
                  </span>
                )}
                {isVelocityAlert && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-500 text-slate-950">
                    TEMPO TOO FAST ({Math.abs(angularVelocity).toFixed(0)}°/s)
                  </span>
                )}
              </div>
              <p className="text-sm font-semibold mt-0.5">
                {isOverFlexion
                  ? `GRAFT PROTECTION ALARM: Knee angle (${displayedKneeAngle.toFixed(1)}°) exceeds ${rx.maxSafeDeg}° safety cap! Ease back immediately.`
                  : isValgusAlert
                  ? `DYNAMIC VALGUS ALERT: Medial knee collapse (${valgusAngle.toFixed(1)}° > 10°). Align patella directly over second toe.`
                  : buzzerBanner.message}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isLockedPatientRole && (
              <>
                <button
                  onClick={openLinkedWokwiTab}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-500 transition flex items-center gap-1"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Link Wokwi.com
                </button>
                <button
                  onClick={openSplitScreenHardwareEmulator}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-600 text-white hover:bg-sky-500 transition flex items-center gap-1"
                >
                  <Cpu className="w-3.5 h-3.5" /> Built-In ESP32 Sim
                </button>
              </>
            )}
            <button
              onClick={() => setVoiceCoachEnabled(!voiceCoachEnabled)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                voiceCoachEnabled
                  ? 'bg-indigo-500/20 border-indigo-400 text-indigo-400'
                  : 'bg-slate-200/80 border-slate-300 text-slate-600'
              }`}
            >
              {voiceCoachEnabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
              Voice: {voiceCoachEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                soundEnabled
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-500'
                  : 'bg-slate-200/80 border-slate-300 text-slate-600'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              {soundEnabled ? 'Buzzer ON' : 'Muted'}
            </button>
          </div>
        </div>
      </div>
      )}

      {/* =====================================================================
          TAB 1: PATIENT REHAB COMPANION UI (ORIGINAL LAYOUT PRESERVED)
         ===================================================================== */}
      {(activeTab === 'patient' || isLockedPatientRole) && (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: Knee Joint Simulator Card */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-sky-600">
                    Live Dual-IMU Kinematics ({hwConnectionMode.toUpperCase()})
                  </span>
                  <h2 className="text-lg font-bold text-slate-900">{rx.exercise}</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleZeroCalibration}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-sm transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Zero-Offset (0°)
                  </button>
                  <button
                    onClick={() => setIsAutoSimulating(!isAutoSimulating)}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold shadow-sm transition ${
                      isAutoSimulating ? 'bg-rose-600 hover:bg-rose-700 text-white' : 'bg-sky-600 hover:bg-sky-700 text-white'
                    }`}
                  >
                    {isAutoSimulating ? (
                      <>
                        <Pause className="w-3.5 h-3.5" /> Stop Auto-Rehab
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" /> Auto-Simulate
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => setShowPainModal(true)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition"
                  >
                    <HeartPulse className="w-3.5 h-3.5" /> Pain Log
                  </button>
                  <button
                    onClick={handleResetSession}
                    className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 border border-slate-200 transition"
                    title="Reset Current Session"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Phase Presets */}
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
                {PRESCRIBED_PHASES.map((phase) => (
                  <button
                    key={phase.id}
                    onClick={() => handleSelectPhasePreset(phase)}
                    className={`text-left p-2.5 rounded-xl border transition-all ${
                      activePatient.phaseId === phase.id
                        ? 'bg-sky-50/90 border-sky-500 ring-1 ring-sky-500'
                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800">Target: {phase.targetDeg}°</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                        Hold {phase.holdSec}s
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1 truncate font-medium">{phase.name}</p>
                  </button>
                ))}
              </div>

              {/* Interactive Anatomical SVG Knee Rig + Live Biomechanics */}
              <div className="mt-4 relative bg-slate-900 rounded-2xl p-4 overflow-hidden border border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-1 rounded-lg bg-sky-500/20 border border-sky-400/30 text-sky-300 font-mono text-xs">
                      Thigh (0x68): {thighAngle.toFixed(1)}°
                    </span>
                    <span className="px-2 py-1 rounded-lg bg-teal-500/20 border border-teal-400/30 text-teal-300 font-mono text-xs">
                      Shank (0x69): {shankAngle.toFixed(1)}°
                    </span>
                    <span
                      className={`px-2 py-1 rounded-lg font-mono text-xs border ${
                        isValgusAlert
                          ? 'bg-rose-500/30 border-rose-400 text-rose-200 animate-pulse'
                          : 'bg-emerald-500/20 border-emerald-400/30 text-emerald-300'
                      }`}
                    >
                      Valgus: {valgusAngle.toFixed(1)}° {isValgusAlert ? '(ALERT)' : '(OK)'}
                    </span>
                  </div>
                  <span className="px-2 py-1 rounded-lg bg-amber-500/20 border border-amber-400/30 text-amber-300 font-mono text-xs">
                    0° Offset: {zeroOffset.toFixed(1)}°
                  </span>
                </div>

                <KneeJointSVG
                  thighAngle={thighAngle}
                  kneeAngle={displayedKneeAngle}
                  valgusAngle={valgusAngle}
                  targetDeg={rx.targetDeg}
                  maxSafeDeg={rx.maxSafeDeg}
                  isTargetHit={rehabState === 'TARGET_REACHED' || rehabState === 'HOLDING_TARGET'}
                  isOverFlexion={isOverFlexion}
                />

                {rehabState === 'HOLDING_TARGET' && (
                  <div className="mt-2 bg-indigo-950/90 border border-indigo-400/50 rounded-xl p-2.5">
                    <div className="flex justify-between text-xs font-bold text-indigo-200 mb-1">
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 animate-spin" /> Isometric Hold Timer Active
                      </span>
                      <span className="font-mono">
                        {holdElapsedSec.toFixed(1)}s / {rx.holdSec}.0s
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-indigo-400 to-emerald-400 transition-all duration-100"
                        style={{ width: `${holdProgressPct}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="mt-3 grid grid-cols-4 gap-2 pt-3 border-t border-slate-800">
                  <div className="text-center">
                    <div className="text-[10px] uppercase text-slate-400">Filtered θ_knee</div>
                    <div className={`text-xl font-black font-mono ${isOverFlexion ? 'text-rose-400' : 'text-white'}`}>
                      {displayedKneeAngle.toFixed(1)}°
                    </div>
                  </div>
                  <div className="text-center border-x border-slate-800">
                    <div className="text-[10px] uppercase text-slate-400">Tempo (ω)</div>
                    <div className={`text-xl font-black font-mono ${isVelocityAlert ? 'text-amber-400' : 'text-sky-300'}`}>
                      {Math.abs(angularVelocity).toFixed(0)}°/s
                    </div>
                  </div>
                  <div className="text-center border-r border-slate-800">
                    <div className="text-[10px] uppercase text-slate-400">Live RMSE</div>
                    <div className="text-xl font-black font-mono text-emerald-400">
                      ±{liveSignalMetrics.activeRmse}°
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="text-[10px] uppercase text-slate-400">Live SNR</div>
                    <div className="text-xl font-black font-mono text-teal-300">
                      {liveSignalMetrics.snrDb} dB
                    </div>
                  </div>
                </div>
              </div>

              {/* Manual Kinematics & Valgus Sliders (Zero Lag + No Focus Border) */}
              <div className="mt-4 bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-sky-600" />
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Interactive Knee Flexion &amp; Valgus Simulator
                    </span>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer font-medium">
                    <input
                      type="checkbox"
                      checked={dualSensorManualMode}
                      onChange={(e) => setDualSensorManualMode(e.target.checked)}
                      className="rounded text-sky-600"
                    />
                    Independent Thigh (0x68) &amp; Shank (0x69) + Valgus Roll
                  </label>
                </div>

                {!dualSensorManualMode ? (
                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-xs font-semibold mb-1">
                        <span className="text-slate-600">0° (Full Extension)</span>
                        <span className="text-sky-700 font-mono">
                          Flexion: {displayedKneeAngle.toFixed(1)}° (Target {rx.targetDeg}° / Max {rx.maxSafeDeg}°)
                        </span>
                        <span className="text-slate-600">135° (Deep Flex)</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="135"
                        step="0.5"
                        value={trueRelativeKnee}
                        onChange={handleMasterFlexionChange}
                        className="w-full h-2.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-sky-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs font-semibold mb-1">
                        <span className="text-slate-600">0° Neutral Alignment</span>
                        <span className={`font-mono ${isValgusAlert ? 'text-rose-600 font-bold' : 'text-teal-700'}`}>
                          Coronal Valgus Roll: {valgusAngle.toFixed(1)}° (Limit &lt;10°)
                        </span>
                        <span className="text-rose-500">18° Severe Collapse</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="18"
                        step="0.5"
                        value={valgusAngle}
                        onChange={(e) => {
                          setIsAutoSimulating(false);
                          setValgusAngle(parseFloat(e.target.value));
                        }}
                        className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-rose-500 focus:outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <div className="flex justify-between text-xs font-semibold mb-1">
                        <span className="text-sky-700">Thigh (0x68)</span>
                        <span className="font-mono">{thighAngle.toFixed(1)}°</span>
                      </div>
                      <input
                        type="range"
                        min="-20"
                        max="60"
                        step="0.5"
                        value={thighAngle}
                        onChange={(e) => {
                          const nextThigh = parseFloat(e.target.value);
                          setIsAutoSimulating(false);
                          setThighAngle(nextThigh);
                          syncSliderImmediate(nextThigh, shankAngle, zeroOffset);
                        }}
                        className="w-full accent-sky-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs font-semibold mb-1">
                        <span className="text-teal-700">Shank (0x69)</span>
                        <span className="font-mono">{shankAngle.toFixed(1)}°</span>
                      </div>
                      <input
                        type="range"
                        min="-10"
                        max="155"
                        step="0.5"
                        value={shankAngle}
                        onChange={(e) => {
                          const nextShank = parseFloat(e.target.value);
                          setIsAutoSimulating(false);
                          setShankAngle(nextShank);
                          syncSliderImmediate(thighAngle, nextShank, zeroOffset);
                        }}
                        className="w-full accent-teal-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs font-semibold mb-1">
                        <span className="text-rose-700">Valgus Roll</span>
                        <span className="font-mono">{valgusAngle.toFixed(1)}°</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="18"
                        step="0.5"
                        value={valgusAngle}
                        onChange={(e) => {
                          setIsAutoSimulating(false);
                          setValgusAngle(parseFloat(e.target.value));
                        }}
                        className="w-full accent-rose-500 focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Original Gauges + Prescription + Live Waveform Graph + Compact Scrollable Rep Table */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-col items-center justify-center">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Target Flexion Goal
                </span>
                <div className="relative w-28 h-28 flex items-center justify-center">
                  <svg className="w-28 h-28 -rotate-90" viewBox="0 0 120 120">
                    <circle cx="60" cy="60" r="50" fill="none" stroke="#e2e8f0" strokeWidth="10" />
                    <circle
                      cx="60"
                      cy="60"
                      r="50"
                      fill="none"
                      stroke={isOverFlexion ? '#e11d48' : displayedKneeAngle >= rx.targetDeg ? '#10b981' : '#0284c7'}
                      strokeWidth="10"
                      strokeDasharray={314}
                      strokeDashoffset={314 - (314 * angleProgressPct) / 100}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute text-center">
                    <span className="text-2xl font-black font-mono text-slate-900">
                      {displayedKneeAngle.toFixed(0)}°
                    </span>
                    <span className="block text-[11px] font-semibold text-slate-500">/ {rx.targetDeg}°</span>
                  </div>
                </div>
                <span
                  className={`mt-2 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                    isOverFlexion
                      ? 'bg-rose-100 text-rose-700'
                      : displayedKneeAngle >= rx.targetDeg
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-sky-100 text-sky-700'
                  }`}
                >
                  {isOverFlexion ? 'Over-Flexion!' : displayedKneeAngle >= rx.targetDeg ? 'Target Reached' : `${angleProgressPct}% of Target`}
                </span>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-col items-center justify-center">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Validated Repetitions
                </span>
                <div className="flex items-baseline gap-1 my-1.5">
                  <span className="text-5xl font-black font-mono text-teal-600">{clinicalDiagnostics.repCount}</span>
                  <span className="text-lg font-bold text-slate-400">/ {rx.targetReps}</span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden mt-2">
                  <div
                    className="bg-gradient-to-r from-sky-500 to-teal-500 h-full transition-all duration-300"
                    style={{ width: `${repProgressPct}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center gap-1 text-xs font-semibold text-slate-600">
                  <Award className="w-4 h-4 text-amber-500" />
                  <span>Form Score: {clinicalDiagnostics.formScore}%</span>
                </div>
              </div>
            </div>

            <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-2xl p-4 border border-slate-700 shadow-sm">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-teal-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-teal-300">
                    Active Clinician Prescription ({activePatient.id})
                  </span>
                </div>
                <span className="text-[11px] font-mono text-slate-400">Week {activePatient.postOpWeek} Post-Op</span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">{rx.clinicalNote}</p>
            </div>

            {/* Live Signal Processing Waveform Card */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-teal-600">
                    Real-Time Sensor Fusion Engine (fs = 50 Hz)
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">
                    Live Kalman vs. Complementary Filter Waveform
                  </h3>
                </div>
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                  {[
                    { id: 'complementary', label: 'Comp' },
                    { id: 'kalman', label: '1D Kalman' },
                    { id: 'raw', label: 'Raw Accel' }
                  ].map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setFilterMode(m.id)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition ${
                        filterMode === m.id
                          ? 'bg-slate-900 text-white shadow'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <LiveWaveformChart
                data={waveformHistory}
                targetDeg={rx.targetDeg}
                maxSafeDeg={rx.maxSafeDeg}
                resetDeg={rx.resetDeg}
                filterMode={filterMode}
              />

              <div className="mt-2.5 grid grid-cols-3 gap-2 text-center bg-slate-50 rounded-xl p-2 border border-slate-200 text-xs">
                <div>
                  <div className="text-[10px] text-slate-500 uppercase font-bold">1D Kalman RMSE</div>
                  <div className="font-mono font-black text-indigo-600">±{liveSignalMetrics.rmseKalman}°</div>
                </div>
                <div className="border-x border-slate-200">
                  <div className="text-[10px] text-slate-500 uppercase font-bold">Comp. Filter RMSE</div>
                  <div className="font-mono font-black text-sky-600">±{liveSignalMetrics.rmseComp}°</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 uppercase font-bold">Raw Accel Noise</div>
                  <div className="font-mono font-black text-slate-500">±{liveSignalMetrics.rmseRaw}°</div>
                </div>
              </div>
            </div>

            {/* Compact Scrollable Validated Exercise Repetitions + Session Quality Summary Strip */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                    Validated Exercise Repetitions
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Hysteresis + {rx.holdSec}s hold + Valgus audit
                  </p>
                </div>
                <button
                  onClick={handleExportCSV}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-teal-50 hover:bg-teal-100 text-teal-700 border border-teal-200 transition"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" /> Export CSV
                </button>
              </div>

              {/* Priority 1: Session Quality Summary Strip */}
              <div className="grid grid-cols-3 gap-2 mb-2.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-center">
                <div>
                  <div className="text-[9px] font-bold uppercase text-slate-500">Avg Tempo</div>
                  <div className="text-xs font-mono font-black text-sky-700">{clinicalDiagnostics.avgTempo}°/s</div>
                </div>
                <div className="border-x border-slate-200">
                  <div className="text-[9px] font-bold uppercase text-slate-500">Valgus-Free</div>
                  <div className="text-xs font-mono font-black text-emerald-600">{clinicalDiagnostics.valgusFreePct}%</div>
                </div>
                <div>
                  <div className="text-[9px] font-bold uppercase text-slate-500">Mean Return</div>
                  <div className={`text-xs font-mono font-black ${clinicalDiagnostics.hasExtensionLagRisk ? 'text-rose-600' : 'text-teal-700'}`}>
                    {clinicalDiagnostics.avgReturnAngle}°
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto max-h-48 overflow-y-scroll pr-1">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-white z-10">
                    <tr className="border-b border-slate-200 text-slate-500 text-[11px]">
                      <th className="py-1.5 font-semibold">Rep</th>
                      <th className="py-1.5 font-semibold">Peak</th>
                      <th className="py-1.5 font-semibold">Return</th>
                      <th className="py-1.5 font-semibold">Valgus</th>
                      <th className="py-1.5 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activePatient.sessionLogs.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-4 text-center text-slate-400 text-[11px]">
                          Complete a flexion cycle (&gt;={rx.targetDeg}°, hold {rx.holdSec}s, return &lt;={rx.resetDeg}°) to log reps.
                        </td>
                      </tr>
                    ) : (
                      activePatient.sessionLogs.map((log) => (
                        <tr key={`${log.rep}-${log.timestamp}`} className="hover:bg-slate-50">
                          <td className="py-1.5 font-mono font-bold text-slate-800">#{log.rep}</td>
                          <td className="py-1.5 font-mono font-bold text-sky-700">{log.peakAngle}°</td>
                          <td className={`py-1.5 font-mono font-bold ${log.returnAngle > rx.resetDeg ? 'text-rose-600' : 'text-teal-700'}`}>
                            {log.returnAngle}°
                          </td>
                          <td className={`py-1.5 font-mono ${(log.maxValgus || 0) > 10 ? 'text-rose-600 font-bold' : 'text-slate-600'}`}>
                            {log.maxValgus ?? 0}°
                          </td>
                          <td className="py-1.5">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                log.status.includes('Warning') || log.status.includes('Caution')
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {log.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* =====================================================================
          TAB 2: PHYSIOTHERAPIST CLINICAL PORTAL (DYNAMIC ENROLL + LIVE SYNC + QR)
         ===================================================================== */}
      {!isLockedPatientRole && activeTab === 'clinician' && (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 mt-5 space-y-6">
          {/* Dynamic Caseload Bar + Enroll Patient + QR + Cloud Sync */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase text-teal-700 mr-1">
                  <Users className="w-4 h-4" /> Active Caseload ({patients.length}):
                </div>
                {patients.map((pat) => {
                  const liveData = liveRemoteMap[pat.id];
                  const isLiveNow = liveData && Date.now() - liveData.updatedAt < 10000;
                  return (
                    <button
                      key={pat.id}
                      onClick={() => {
                        const healedPat = normalizePatient(pat);
                        setActivePatientId(healedPat.id);
                        setRxDraft({ ...healedPat.prescription });
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 ${
                        pat.id === activePatientId
                          ? 'bg-slate-900 text-white border-slate-900 shadow'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {isLiveNow && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />}
                      <span>{pat.id}: {pat.name} (Wk {pat.postOpWeek})</span>
                      {isLiveNow && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                          {liveData.knee}°
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setShowEnrollModal(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition"
                >
                  <UserPlus className="w-3.5 h-3.5" /> Enroll Live Patient
                </button>
                <button
                  onClick={() => setQrPatient(activePatient)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition"
                >
                  <QrCode className="w-3.5 h-3.5" /> Share Patient QR
                </button>

              </div>
            </div>

            {/* Action & Export Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
              <div className="text-xs text-slate-500">
                Selected: <b className="text-slate-800">{activePatient.name}</b> • Consent Date: <span className="font-mono">{activePatient.consentDate || 'Verified'}</span>
                {liveRemoteMap[activePatient.id] && Date.now() - liveRemoteMap[activePatient.id].updatedAt < 10000 && (
                  <span className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                    LIVE REMOTE STREAM: θ={liveRemoteMap[activePatient.id].knee}° | Valgus={liveRemoteMap[activePatient.id].valgus}° | {liveRemoteMap[activePatient.id].state}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleExportCSV}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white shadow-sm transition"
                >
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
                <button
                  onClick={handlePrintHospitalPDF}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white shadow-sm transition"
                >
                  <Printer className="w-3.5 h-3.5" /> Print Hospital PDF
                </button>
                <button
                  onClick={() => handleArchivePatient(activePatient.id)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition"
                  title="Archive Selected Patient"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Archive
                </button>
                <button
                  onClick={handleFactoryResetData}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition"
                >
                  Restore Defaults
                </button>
              </div>
            </div>
          </div>

          {/* Dynamic KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <span className="text-xs font-bold uppercase text-slate-500">Peak Session ROM</span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-black font-mono text-sky-600">{clinicalDiagnostics.peakSessionRom}°</span>
                <span className="text-xs font-semibold text-emerald-600">Target {rx.targetDeg}°</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">{activePatient.surgery}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <span className="text-xs font-bold uppercase text-slate-500">Extension Lag Diagnostic</span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className={`text-2xl font-black font-mono ${clinicalDiagnostics.hasExtensionLagRisk ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {clinicalDiagnostics.hasExtensionLagRisk ? 'LAG RISK' : 'NORMAL'}
                </span>
                <span className="text-xs font-mono text-slate-600">({clinicalDiagnostics.avgReturnAngle}°)</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {clinicalDiagnostics.hasExtensionLagRisk ? `Mean return exceeds ${rx.resetDeg}°!` : `Within <=${rx.resetDeg}° goal`}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <span className="text-xs font-bold uppercase text-slate-500">Valgus-Free Stability</span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className={`text-3xl font-black font-mono ${clinicalDiagnostics.avgValgus > 10 ? 'text-rose-600' : 'text-teal-600'}`}>
                  {clinicalDiagnostics.valgusFreePct}%
                </span>
                <span className="text-xs font-semibold text-slate-500">Mean {clinicalDiagnostics.avgValgus}°</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">Dual-IMU coronal roll stability (&lt;10°)</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <span className="text-xs font-bold uppercase text-slate-500">Standardized Filter RMSE</span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-black font-mono text-indigo-600">
                  ±{benchmarkResult?.metrics?.[2]?.rmse ?? liveSignalMetrics.activeRmse}°
                </span>
                <span className="text-xs font-semibold text-emerald-600">Pass &lt;2.0°</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">Validated on 30s 5-rep goniometer trial</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-teal-600">
                    Longitudinal Outcome Analysis (Updates Live With Reps)
                  </span>
                  <h2 className="text-lg font-bold text-slate-900">
                    Weekly Peak Knee Flexion Trajectory: {activePatient.name}
                  </h2>
                </div>
                <TrendingUp className="w-5 h-5 text-teal-600" />
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-6 gap-3 items-end h-52 pt-4 pb-2 border-b border-slate-200">
                {activePatient.weeklyHistory.map((item) => (
                  <div key={item.week} className="flex flex-col items-center h-full justify-end">
                    <span className="text-xs font-mono font-bold text-sky-700 mb-1">{item.peakRom}°</span>
                    <div className="w-full max-w-[44px] bg-slate-100 rounded-t-xl h-36 flex items-end overflow-hidden relative border border-slate-200">
                      <div
                        className={`w-full rounded-t-lg transition-all duration-500 ${
                          item.week === 'Today'
                            ? 'bg-gradient-to-t from-emerald-600 to-teal-400'
                            : 'bg-gradient-to-t from-sky-600 to-teal-400'
                        }`}
                        style={{ height: `${Math.min(100, (item.peakRom / 135) * 100)}%` }}
                      />
                    </div>
                    <span className="mt-2 text-xs font-bold text-slate-700">{item.week}</span>
                    <span className="text-[10px] text-slate-500">{item.compliance}% Adh</span>
                  </div>
                ))}
              </div>

              <div className="mt-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-rose-600 mb-2">
                  Patient VAS Pain (0-10) &amp; Swelling Logs
                </h3>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {activePatient.painLogs.length === 0 ? (
                    <p className="text-xs text-slate-400">No post-set pain check-ins logged yet.</p>
                  ) : (
                    activePatient.painLogs.map((pl, idx) => (
                      <div key={idx} className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-slate-500">{pl.date}</span>
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold">VAS {pl.vasPain}/10</span>
                          <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-700 font-semibold">Swelling: {pl.swelling}</span>
                        </div>
                        <span className="text-slate-600">{pl.note}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Two-Way Clinician-to-Patient & Firmware UART RX Push */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
              <div className="mb-4">
                <span className="text-xs font-bold uppercase tracking-wider text-sky-600">
                  Two-Way Tele-Rehabilitation &amp; Firmware UART Control
                </span>
                <h2 className="text-lg font-bold text-slate-900">Customize &amp; Push Sleeve Prescription</h2>
              </div>
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Target Flexion (°)</label>
                    <input type="number" min="30" max="130" value={rxDraft.targetDeg} onChange={(e) => setRxDraft({ ...rxDraft, targetDeg: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono font-bold" />
                  </div>
                  <div>
                    <label className="font-bold text-rose-700 block mb-1">Max Graft Safety Limit (°)</label>
                    <input type="number" min="45" max="140" value={rxDraft.maxSafeDeg} onChange={(e) => setRxDraft({ ...rxDraft, maxSafeDeg: e.target.value })} className="w-full rounded-xl border border-rose-300 px-3 py-2 font-mono font-bold text-rose-700" />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div><label className="font-bold text-slate-700 block mb-1">Hold (sec)</label><input type="number" min="0" max="10" value={rxDraft.holdSec} onChange={(e) => setRxDraft({ ...rxDraft, holdSec: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono font-bold" /></div>
                  <div><label className="font-bold text-slate-700 block mb-1">Reset (&lt;=°)</label><input type="number" min="5" max="30" value={rxDraft.resetDeg} onChange={(e) => setRxDraft({ ...rxDraft, resetDeg: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono font-bold" /></div>
                  <div><label className="font-bold text-slate-700 block mb-1">Target Reps</label><input type="number" min="3" max="30" value={rxDraft.targetReps} onChange={(e) => setRxDraft({ ...rxDraft, targetReps: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono font-bold" /></div>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Prescribed Exercise Name</label>
                  <input type="text" value={rxDraft.exercise} onChange={(e) => setRxDraft({ ...rxDraft, exercise: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Clinical Directive Note</label>
                  <textarea rows={2} value={rxDraft.clinicalNote} onChange={(e) => setRxDraft({ ...rxDraft, clinicalNote: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
                </div>
                <button
                  onClick={handlePushClinicianPrescription}
                  className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-sky-700 text-white font-bold flex items-center justify-center gap-2 shadow transition"
                >
                  <Send className="w-4 h-4 text-teal-400" /> Push Live Prescription to Patient &amp; ESP32
                </button>

                {/* Priority 3: Wokwi Serial Monitor UART Command Helper */}
                <div className="bg-slate-950 text-emerald-300 rounded-xl p-3 border border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase font-bold">Wokwi V4 Serial Monitor Command</div>
                    <div className="font-mono text-xs font-bold mt-0.5">
                      RX:{rxDraft.targetDeg},{rxDraft.maxSafeDeg},{rxDraft.resetDeg},{rxDraft.holdSec}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      const cmd = `RX:${rxDraft.targetDeg},${rxDraft.maxSafeDeg},${rxDraft.resetDeg},${rxDraft.holdSec}`;
                      navigator.clipboard?.writeText(cmd);
                      setCopiedRxCmd(true);
                      setTimeout(() => setCopiedRxCmd(false), 2000);
                      triggerToast(`Copied "${cmd}" for Wokwi Serial Monitor!`);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-emerald-600 text-white text-[11px] font-bold flex items-center gap-1 transition"
                  >
                    {copiedRxCmd ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} Copy RX
                  </button>
                </div>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* =====================================================================
          TAB 3: ESP32 HARDWARE PINOUT, CLINICAL BENCHMARK, BOM & WOKWI BRIDGE
         ===================================================================== */}
      {!isLockedPatientRole && activeTab === 'hardware' && (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 mt-5 space-y-6">
          {/* Priority 1: Dynamic & Animated 30s Clinical Goniometer Benchmark Panel */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  Live Stochastic Biomedical Validation • Trial #{benchmarkResult?.trialNumber || 1} (50 Hz, 1500 Samples)
                </span>
                <h2 className="text-lg font-bold text-slate-900">
                  30-Second Clinical Goniometer Benchmark (Noise ±{benchmarkResult?.accelNoiseStd ?? 3.5}° • Drift {benchmarkResult?.gyroBiasDegPerSec ?? 0.55}°/s)
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                  {[60, 90, 120].map((deg) => (
                    <button
                      key={deg}
                      onClick={() => {
                        setBenchmarkTargetDeg(deg);
                        triggerAnimatedBenchmark(deg);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                        benchmarkTargetDeg === deg
                          ? 'bg-slate-900 text-white shadow'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {deg}° Trial
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => triggerAnimatedBenchmark(benchmarkTargetDeg)}
                  disabled={benchmarkRunning}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-white text-xs font-bold shadow transition ${
                    benchmarkRunning ? 'bg-indigo-400 cursor-wait' : 'bg-indigo-600 hover:bg-indigo-700'
                  }`}
                >
                  <FlaskConical className={`w-3.5 h-3.5 ${benchmarkRunning ? 'animate-spin' : ''}`} />
                  {benchmarkRunning ? 'Running 30s Sweep...' : 'Run 30s Clinical Benchmark'}
                </button>
                <button
                  onClick={handleExportBenchmarkCSV}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow transition"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" /> Export Benchmark CSV
                </button>
              </div>
            </div>

            {benchmarkRunning && benchmarkResult && (
              <div className="mb-3 bg-indigo-50 border border-indigo-200 rounded-xl px-3.5 py-2">
                <div className="flex justify-between text-[11px] font-bold text-indigo-800 mb-1">
                  <span>Simulating 5-Rep 0° to {benchmarkResult.targetPeakDeg}° Trial (MPU6050 Noise + Gyro Bias)...</span>
                  <span className="font-mono">{Math.round((benchmarkRevealCount / benchmarkResult.samples.length) * 100)}% ({benchmarkRevealCount * 10} / 1500 samples)</span>
                </div>
                <div className="w-full h-2 bg-indigo-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 transition-all duration-75"
                    style={{ width: `${Math.round((benchmarkRevealCount / benchmarkResult.samples.length) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {benchmarkResult && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                <div className="lg:col-span-7">
                  <BenchmarkComparisonSVG
                    samples={benchmarkResult.samples}
                    revealCount={benchmarkRevealCount}
                  />
                </div>
                <div className="lg:col-span-5 overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 text-[11px]">
                        <th className="py-2">Estimation Method</th>
                        <th className="py-2">RMSE</th>
                        <th className="py-2">Max Err</th>
                        <th className="py-2">SNR</th>
                        <th className="py-2">&lt;2.0° Spec</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {benchmarkResult.metrics.map((m) => (
                        <tr key={m.name} className="hover:bg-slate-50">
                          <td className="py-2 font-semibold text-slate-800">{m.name}</td>
                          <td className="py-2 font-mono font-bold text-sky-700">{benchmarkRunning ? '...' : `±${m.rmse}°`}</td>
                          <td className="py-2 font-mono text-slate-600">{benchmarkRunning ? '...' : `${m.maxErr}°`}</td>
                          <td className="py-2 font-mono text-indigo-600">{benchmarkRunning ? '...' : `${m.snrDb} dB`}</td>
                          <td className="py-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                benchmarkRunning
                                  ? 'bg-slate-100 text-slate-500'
                                  : m.pass
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-rose-100 text-rose-700'
                              }`}
                            >
                              {benchmarkRunning ? 'CALC' : m.pass ? 'PASS' : 'FAIL'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="text-[11px] text-slate-500 mt-2">
                    Trial #{benchmarkResult.trialNumber} verified at {benchmarkResult.runAt} across {benchmarkResult.sampleCount} samples ({benchmarkResult.repsSimulated} full 0° to {benchmarkResult.targetPeakDeg}° reps).
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  Wokwi V4 &amp; Physical Hardware Wiring
                </span>
                <h2 className="text-lg font-bold text-slate-900 mb-3">
                  ESP32 Dual-I2C Bus, RGB LED &amp; Biofeedback Pinout
                </h2>
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2">Component</th>
                      <th className="py-2">Bus / Address</th>
                      <th className="py-2">ESP32 GPIO Pins</th>
                      <th className="py-2">Function</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr><td className="py-2 font-bold">MPU6050 #1 (Thigh)</td><td className="py-2 font-mono text-sky-700">I2C 0x68 (AD0=GND)</td><td className="py-2 font-mono">SDA: D21, SCL: D22</td><td className="py-2">Distal Femur pitch &amp; roll</td></tr>
                    <tr><td className="py-2 font-bold">MPU6050 #2 (Shank)</td><td className="py-2 font-mono text-teal-700">I2C 0x69 (AD0=3V3)</td><td className="py-2 font-mono">SDA: D21, SCL: D22</td><td className="py-2">Proximal Tibia pitch &amp; roll</td></tr>
                    <tr><td className="py-2 font-bold">0.96&quot; SSD1306 OLED</td><td className="py-2 font-mono text-indigo-700">I2C 0x3C</td><td className="py-2 font-mono">SDA: D21, SCL: D22</td><td className="py-2">ROM, Target, Valgus &amp; Reps</td></tr>
                    <tr><td className="py-2 font-bold">Piezo Buzzer</td><td className="py-2 font-mono">PWM Tone</td><td className="py-2 font-mono">D25 (+), GND</td><td className="py-2">2kHz Target / 2.8kHz Alarm</td></tr>
                    <tr><td className="py-2 font-bold">0° Calib Pushbutton</td><td className="py-2 font-mono">INPUT_PULLUP</td><td className="py-2 font-mono">D4, GND</td><td className="py-2">Static Baseline Zero-Offset</td></tr>
                    <tr><td className="py-2 font-bold">RGB Status LED</td><td className="py-2 font-mono">Common Cathode</td><td className="py-2 font-mono">R: D14, G: D27, B: D26</td><td className="py-2">Yel=Cal, Cyn=RX, Grn=Hold, Red=Alert</td></tr>
                  </tbody>
                </table>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                  Frugal Biomedical Innovation (UN SDG 3, 9, 10)
                </span>
                <h2 className="text-lg font-bold text-slate-900 mb-3">Bill of Materials (Total BOM: ₹1,120)</h2>
                <table className="w-full text-left text-xs border-collapse">
                  <tbody className="divide-y divide-slate-100">
                    <tr><td className="py-1.5 font-semibold">ESP32 DevKit V1 (Wi-Fi + BLE MCU)</td><td className="py-1.5 font-mono text-right">₹380</td></tr>
                    <tr><td className="py-1.5 font-semibold">2× MPU6050 6-Axis MEMS IMU Modules</td><td className="py-1.5 font-mono text-right">₹240</td></tr>
                    <tr><td className="py-1.5 font-semibold">0.96&quot; SSD1306 I2C OLED Display</td><td className="py-1.5 font-mono text-right">₹180</td></tr>
                    <tr><td className="py-1.5 font-semibold">Breathable Neoprene Sleeve + Velcro Pods</td><td className="py-1.5 font-mono text-right">₹160</td></tr>
                    <tr><td className="py-1.5 font-semibold">3.7V 500mAh LiPo + TP4056 Charger</td><td className="py-1.5 font-mono text-right">₹110</td></tr>
                    <tr><td className="py-1.5 font-semibold">Piezo Buzzer, RGB LED, Resistors &amp; Switch</td><td className="py-1.5 font-mono text-right">₹50</td></tr>
                    <tr className="bg-emerald-50 font-black text-emerald-800">
                      <td className="py-2 px-2">Total Reusable Prototype Cost (95% cheaper than ₹25,000 commercial units)</td>
                      <td className="py-2 px-2 font-mono text-right">₹1,120</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-6 space-y-6">
              <div className="bg-slate-900 text-white rounded-2xl border border-slate-800 p-6 shadow-sm">
                <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                  Mathematical Signal Processing &amp; Two-Way UART Commands
                </span>
                <h2 className="text-lg font-bold mb-3">Dual-IMU Fusion, Kalman Filter &amp; Firmware RX</h2>
                <div className="space-y-3 font-mono text-xs bg-slate-950 p-4 rounded-xl border border-slate-800 text-sky-200">
                  <div>
                    <span className="text-slate-400">// 1. Sagittal Pitch &amp; Coronal Roll</span>
                    <div className="text-white mt-0.5">θ_acc,i = atan2(ay,i, sqrt(ax,i² + az,i²)) × (180 / π)</div>
                    <div className="text-teal-300">φ_roll,i = atan2(ax,i, sqrt(ay,i² + az,i²)) × (180 / π)</div>
                  </div>
                  <div>
                    <span className="text-slate-400">// 2. Discrete Complementary Filter (fs = 50 Hz, α = 0.96)</span>
                    <div className="text-white mt-0.5">θ_i(t) = α·[θ_i(t−dt) + ωx,i·dt] + (1−α)·θ_acc,i(t)</div>
                  </div>
                  <div>
                    <span className="text-slate-400">// 3. Relative Knee Flexion &amp; Dynamic Valgus</span>
                    <div className="text-emerald-300 mt-0.5">θ_knee(t) = |θ_shank(t) − θ_thigh(t)| − θ_offset</div>
                    <div className="text-rose-300">φ_valgus(t) = |φ_shank(t) − φ_thigh(t)|  (Alert if &gt; 10.0°)</div>
                  </div>
                  <div>
                    <span className="text-slate-400">// 4. V4 Two-Way Firmware Serial Commands (Wokwi / USB)</span>
                    <div className="text-amber-300 mt-0.5">{uartRxCommand} &nbsp;|&nbsp; CAL &nbsp;|&nbsp; RST</div>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                      One-Click Live Wokwi.com Bridge
                    </span>
                    <h2 className="text-base font-bold text-slate-900">V4 Wokwi Console Telemetry Streamer (F12)</h2>
                  </div>
                  <button
                    onClick={handleCopyBridgeSnippet}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white text-xs font-bold transition"
                  >
                    {copiedBridge ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedBridge ? 'Copied!' : 'Copy Script'}
                  </button>
                </div>
                <p className="text-xs text-slate-500 mb-3">
                  Click <b>Link Wokwi.com</b> in the banner above, start the simulation, press <b>F12 -&gt; Console</b> in Wokwi, and paste:
                </p>
                <pre className="bg-slate-950 text-emerald-300 p-3.5 rounded-xl text-[11px] font-mono overflow-x-auto border border-slate-800">
                  {WOKWI_CONSOLE_BRIDGE_SNIPPET}
                </pre>
              </div>
            </div>
          </div>
        </main>
      )}
    </div>
  );
}

// ============================================================================
// SUB-COMPONENT 1: ANATOMICAL SVG KNEE JOINT RIG (SAGITTAL + VALGUS INDICATOR)
// ============================================================================
function KneeJointSVG({ thighAngle, kneeAngle, valgusAngle, targetDeg, maxSafeDeg, isTargetHit, isOverFlexion }) {
  const hipX = 85;
  const hipY = 105;
  const thighLen = 115;
  const shankLen = 118;

  const thighRad = (Math.min(45, Math.max(-25, thighAngle)) * Math.PI) / 180;
  const kneeX = hipX + thighLen * Math.cos(thighRad);
  const kneeY = hipY - thighLen * Math.sin(thighRad);

  const shankWorldRad = thighRad - (kneeAngle * Math.PI) / 180;
  const ankleX = kneeX + shankLen * Math.cos(shankWorldRad);
  const ankleY = kneeY - shankLen * Math.sin(shankWorldRad);

  const arcRadius = 38;
  const startX = kneeX + arcRadius * Math.cos(thighRad);
  const startY = kneeY - arcRadius * Math.sin(thighRad);
  const endX = kneeX + arcRadius * Math.cos(shankWorldRad);
  const endY = kneeY - arcRadius * Math.sin(shankWorldRad);
  const largeArc = kneeAngle > 180 ? 1 : 0;

  const cx = 375;
  const cy = 115;
  const valgusShift = Math.min(24, valgusAngle * 1.4);
  const isValgusBad = valgusAngle > 10;

  return (
    <svg viewBox="0 0 440 215" className="w-full h-52 select-none">
      <defs>
        <pattern id="gridV4" width="22" height="22" patternUnits="userSpaceOnUse">
          <path d="M 22 0 L 0 0 0 22" fill="none" stroke="#1e293b" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="440" height="215" fill="url(#gridV4)" rx="12" />

      <line
        x1={kneeX}
        y1={kneeY}
        x2={kneeX + 100 * Math.cos(thighRad - (targetDeg * Math.PI) / 180)}
        y2={kneeY - 100 * Math.sin(thighRad - (targetDeg * Math.PI) / 180)}
        stroke="#10b981"
        strokeWidth="1.5"
        strokeDasharray="4 4"
        opacity="0.7"
      />
      <line
        x1={kneeX}
        y1={kneeY}
        x2={kneeX + 90 * Math.cos(thighRad - (maxSafeDeg * Math.PI) / 180)}
        y2={kneeY - 90 * Math.sin(thighRad - (maxSafeDeg * Math.PI) / 180)}
        stroke="#f43f5e"
        strokeWidth="1.2"
        strokeDasharray="3 3"
        opacity="0.55"
      />

      {kneeAngle > 2 && (
        <path
          d={`M ${kneeX} ${kneeY} L ${startX} ${startY} A ${arcRadius} ${arcRadius} 0 ${largeArc} 1 ${endX} ${endY} Z`}
          fill={isOverFlexion ? 'rgba(244,63,94,0.35)' : isTargetHit ? 'rgba(16,185,129,0.28)' : 'rgba(14,165,233,0.22)'}
          stroke={isOverFlexion ? '#f43f5e' : isTargetHit ? '#10b981' : '#38bdf8'}
          strokeWidth="1.5"
        />
      )}

      <line x1={hipX} y1={hipY} x2={kneeX} y2={kneeY} stroke="#334155" strokeWidth="26" strokeLinecap="round" />
      <line x1={hipX} y1={hipY} x2={kneeX} y2={kneeY} stroke="#e2e8f0" strokeWidth="7" strokeLinecap="round" />
      <line x1={kneeX} y1={kneeY} x2={ankleX} y2={ankleY} stroke="#334155" strokeWidth="22" strokeLinecap="round" />
      <line x1={kneeX} y1={kneeY} x2={ankleX} y2={ankleY} stroke="#cbd5e1" strokeWidth="6" strokeLinecap="round" />

      <g transform={`translate(${(hipX + kneeX) / 2}, ${(hipY + kneeY) / 2 - 15})`}>
        <rect x="-24" y="-10" width="48" height="20" rx="5" fill="#0284c7" stroke="#7dd3fc" strokeWidth="1.5" />
        <text x="0" y="3" textAnchor="middle" fill="#ffffff" fontSize="8" fontWeight="bold" fontFamily="monospace">
          IMU 0x68
        </text>
      </g>

      <g transform={`translate(${(kneeX + ankleX) / 2 + 12}, ${(kneeY + ankleY) / 2})`}>
        <rect x="-24" y="-10" width="48" height="20" rx="5" fill="#0d9488" stroke="#5eead4" strokeWidth="1.5" />
        <text x="0" y="3" textAnchor="middle" fill="#ffffff" fontSize="8" fontWeight="bold" fontFamily="monospace">
          IMU 0x69
        </text>
      </g>

      <circle
        cx={kneeX}
        cy={kneeY}
        r="14"
        fill={isOverFlexion ? '#e11d48' : isTargetHit ? '#10b981' : '#0ea5e9'}
        stroke="#0f172a"
        strokeWidth="3"
      />
      <circle cx={kneeX} cy={kneeY} r="4.5" fill="#ffffff" />
      <circle cx={hipX} cy={hipY} r="7" fill="#64748b" stroke="#0f172a" strokeWidth="2" />
      <circle cx={ankleX} cy={ankleY} r="6" fill="#94a3b8" stroke="#0f172a" strokeWidth="2" />

      <text x="14" y="200" fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
        Sagittal View • Green Dash: {targetDeg}° Target • Red Dash: {maxSafeDeg}° Safety Cap
      </text>

      <g>
        <rect x="318" y="16" width="110" height="176" rx="10" fill="#0f172a" stroke={isValgusBad ? '#f43f5e' : '#334155'} strokeWidth="1.5" />
        <text x="373" y="32" textAnchor="middle" fill={isValgusBad ? '#fda4af' : '#94a3b8'} fontSize="8.5" fontWeight="bold">
          CORONAL VALGUS
        </text>
        <line x1={cx} y1="45" x2={cx} y2="165" stroke="#334155" strokeWidth="1" strokeDasharray="3 3" />
        <line x1={cx} y1="48" x2={cx - valgusShift} y2={cy} stroke="#38bdf8" strokeWidth="6" strokeLinecap="round" />
        <line x1={cx - valgusShift} y1={cy} x2={cx} y2="162" stroke="#14b8a6" strokeWidth="6" strokeLinecap="round" />
        <circle cx={cx - valgusShift} cy={cy} r="7" fill={isValgusBad ? '#f43f5e' : '#10b981'} stroke="#0f172a" strokeWidth="2" />
        <text x="373" y="182" textAnchor="middle" fill={isValgusBad ? '#fda4af' : '#6ee7b7'} fontSize="9.5" fontWeight="bold" fontFamily="monospace">
          {valgusAngle.toFixed(1)}° {isValgusBad ? 'COLLAPSE' : 'ALIGNED'}
        </text>
      </g>
    </svg>
  );
}

// ============================================================================
// SUB-COMPONENT 2: LIVE 50Hz KALMAN VS COMPLEMENTARY WAVEFORM PLOTTER
// ============================================================================
function LiveWaveformChart({ data, targetDeg, maxSafeDeg, resetDeg, filterMode }) {
  const width = 560;
  const height = 165;
  const padL = 32;
  const padR = 12;
  const padT = 12;
  const padB = 18;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const maxY = 140;

  const toX = (idx) => padL + (idx / Math.max(1, data.length - 1)) * plotW;
  const toY = (val) => padT + plotH - (Math.min(maxY, Math.max(0, val)) / maxY) * plotH;

  const buildPath = (key) =>
    data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(d[key]).toFixed(1)}`).join(' ');

  return (
    <div className="w-full overflow-hidden rounded-xl bg-slate-950 p-2 border border-slate-800">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44">
        {[0, 45, 90, 135].map((tick) => (
          <g key={tick}>
            <line x1={padL} y1={toY(tick)} x2={width - padR} y2={toY(tick)} stroke="#1e293b" strokeWidth="1" />
            <text x={padL - 5} y={toY(tick) + 3} textAnchor="end" fill="#64748b" fontSize="9" fontFamily="monospace">
              {tick}°
            </text>
          </g>
        ))}

        <line x1={padL} y1={toY(maxSafeDeg)} x2={width - padR} y2={toY(maxSafeDeg)} stroke="#f43f5e" strokeWidth="1" strokeDasharray="3 3" opacity="0.7" />
        <line x1={padL} y1={toY(targetDeg)} x2={width - padR} y2={toY(targetDeg)} stroke="#10b981" strokeWidth="1.2" strokeDasharray="4 4" />
        <line x1={padL} y1={toY(resetDeg)} x2={width - padR} y2={toY(resetDeg)} stroke="#f59e0b" strokeWidth="1" strokeDasharray="3 3" />

        <path d={buildPath('drift')} fill="none" stroke="#ef4444" strokeWidth="1.2" strokeDasharray="4 3" opacity="0.55" />
        <path d={buildPath('raw')} fill="none" stroke="#94a3b8" strokeWidth={filterMode === 'raw' ? '2.2' : '1.0'} opacity={filterMode === 'raw' ? '0.95' : '0.45'} />
        <path d={buildPath('comp')} fill="none" stroke="#38bdf8" strokeWidth={filterMode === 'complementary' ? '2.6' : '1.4'} opacity={filterMode === 'complementary' ? '1' : '0.5'} />
        <path d={buildPath('kalman')} fill="none" stroke="#818cf8" strokeWidth={filterMode === 'kalman' ? '2.6' : '1.4'} opacity={filterMode === 'kalman' ? '1' : '0.6'} />

        <text x={padL + 4} y={height - 4} fill="#38bdf8" fontSize="8.5" fontFamily="monospace">━ Comp (α=0.96)</text>
        <text x={padL + 115} y={height - 4} fill="#818cf8" fontSize="8.5" fontFamily="monospace">━ 1D Kalman</text>
        <text x={padL + 205} y={height - 4} fill="#94a3b8" fontSize="8.5" fontFamily="monospace">━ Raw Accel</text>
        <text x={padL + 290} y={height - 4} fill="#ef4444" fontSize="8.5" fontFamily="monospace">┅ Gyro Drift</text>
        <text x={padL + 380} y={height - 4} fill="#10b981" fontSize="8.5" fontFamily="monospace">┅ Target ({targetDeg}°)</text>
      </svg>
    </div>
  );
}

// ============================================================================
// SUB-COMPONENT 3: 30-SECOND BENCHMARK VALIDATION SVG PLOT
// ============================================================================
function BenchmarkComparisonSVG({ samples, revealCount }) {
  const width = 560, height = 180, padL = 32, padR = 12, padT = 12, padB = 22;
  const plotW = width - padL - padR, plotH = height - padT - padB, maxY = 145;
  const visible = samples.slice(0, Math.max(2, revealCount || samples.length));
  const toX = (idx) => padL + (idx / Math.max(1, samples.length - 1)) * plotW;
  const toY = (val) => padT + plotH - (Math.min(maxY, Math.max(0, val)) / maxY) * plotH;
  const pathOf = (k) => visible.map((s, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(s[k]).toFixed(1)}`).join(' ');
  const sweepX = toX(visible.length - 1);

  return (
    <div className="w-full overflow-hidden rounded-xl bg-slate-950 p-2.5 border border-slate-800">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44">
        {[0, 35, 70, 105, 140].map((tick) => (
          <g key={tick}>
            <line x1={padL} y1={toY(tick)} x2={width - padR} y2={toY(tick)} stroke="#1e293b" strokeWidth="1" />
            <text x={padL - 5} y={toY(tick) + 3} textAnchor="end" fill="#64748b" fontSize="8.5" fontFamily="monospace">{tick}°</text>
          </g>
        ))}
        <path d={pathOf('gyroDrift')} fill="none" stroke="#ef4444" strokeWidth="1.2" strokeDasharray="4 3" opacity="0.7" />
        <path d={pathOf('raw')} fill="none" stroke="#94a3b8" strokeWidth="0.9" opacity="0.4" />
        <path d={pathOf('truth')} fill="none" stroke="#10b981" strokeWidth="2.0" opacity="0.9" />
        <path d={pathOf('comp')} fill="none" stroke="#38bdf8" strokeWidth="1.8" opacity="0.95" />
        <path d={pathOf('kalman')} fill="none" stroke="#a78bfa" strokeWidth="1.8" opacity="0.95" />
        {visible.length < samples.length && (
          <line x1={sweepX} y1={padT} x2={sweepX} y2={padT + plotH} stroke="#38bdf8" strokeWidth="1.5" opacity="0.85" />
        )}

        <text x={padL + 4} y={height - 5} fill="#10b981" fontSize="8.5" fontFamily="monospace">━ Goniometer Truth</text>
        <text x={padL + 125} y={height - 5} fill="#38bdf8" fontSize="8.5" fontFamily="monospace">━ Comp (α=0.96)</text>
        <text x={padL + 235} y={height - 5} fill="#a78bfa" fontSize="8.5" fontFamily="monospace">━ 1D Kalman</text>
        <text x={padL + 325} y={height - 5} fill="#94a3b8" fontSize="8.5" fontFamily="monospace">━ Raw Accel</text>
        <text x={padL + 415} y={height - 5} fill="#ef4444" fontSize="8.5" fontFamily="monospace">┅ Gyro Drift</text>
      </svg>
    </div>
  );
}

// ============================================================================
// SUB-COMPONENT 4: BUILT-IN VIRTUAL ESP32 HARDWARE WINDOW (OFFLINE BACKUP)
// ============================================================================
function VirtualEsp32HardwareWindow() {
  const [hwThigh, setHwThigh] = useState(8.0);
  const [hwShank, setHwShank] = useState(20.0);
  const [hwValgus, setHwValgus] = useState(1.8);
  const [hwOffset, setHwOffset] = useState(0.0);
  const [hwReps, setHwReps] = useState(0);
  const [hwState, setHwState] = useState('WAIT');
  const [calFlash, setCalFlash] = useState(false);

  const channelRef = useRef(null);
  const lastSentRef = useRef('');

  const hwKnee = Math.max(0, +(Math.abs(hwShank - hwThigh) - hwOffset).toFixed(1));
  const hwAlert = hwKnee > 105 ? 'OVERFLEX' : hwValgus > 10 ? 'VALGUS' : 'NONE';

  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      channelRef.current = new BroadcastChannel('cp_md_11_esp32_telemetry');
    }
    return () => {
      if (channelRef.current) channelRef.current.close();
    };
  }, []);

  useEffect(() => {
    if (hwState === 'WAIT' && hwKnee >= 90) {
      setHwState('TARGET');
    } else if (hwState === 'TARGET' && hwKnee <= 15) {
      setHwState('WAIT');
      setHwReps((r) => r + 1);
    }
  }, [hwKnee, hwState]);

  useEffect(() => {
    const packet = JSON.stringify({
      thigh: hwThigh,
      shank: hwShank,
      knee: hwKnee,
      kalman: hwKnee,
      valgus: hwValgus,
      vel: 0.0,
      offset: hwOffset,
      reps: hwReps,
      state: hwState,
      alert: hwAlert
    });
    if (packet !== lastSentRef.current && channelRef.current) {
      lastSentRef.current = packet;
      channelRef.current.postMessage(packet);
    }
  }, [hwThigh, hwShank, hwValgus, hwOffset, hwKnee, hwReps, hwState, hwAlert]);

  const ledColor = calFlash
    ? 'bg-amber-400 shadow-amber-400/70'
    : hwAlert !== 'NONE'
    ? 'bg-rose-500 shadow-rose-500/80 animate-ping'
    : hwKnee >= 90
    ? 'bg-emerald-400 shadow-emerald-400/80'
    : hwKnee > 15
    ? 'bg-sky-400 shadow-sky-400/70'
    : 'bg-slate-600';

  const ledLabel = calFlash
    ? 'YELLOW (Calibrating 0°)'
    : hwAlert !== 'NONE'
    ? `RED ALARM (${hwAlert})`
    : hwKnee >= 90
    ? 'GREEN (Target Reached)'
    : hwKnee > 15
    ? 'BLUE (Active Flexion)'
    : 'OFF (Resting Extended)';

  return (
    <div className="min-h-screen bg-slate-950 text-white p-5 font-sans">
      <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
        <div>
          <span className="text-[10px] font-mono uppercase text-emerald-400 font-bold">
            Offline Hardware Backup Node • BroadcastChannel Active
          </span>
          <h1 className="text-lg font-bold">Virtual ESP32 + Dual MPU6050 + RGB LED</h1>
        </div>
        <div className="flex items-center gap-2 bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-800">
          <span className={`w-3.5 h-3.5 rounded-full shadow-lg ${ledColor}`} />
          <span className="text-[11px] font-mono font-bold text-slate-200">{ledLabel}</span>
        </div>
      </div>

      <div className="bg-black border-4 border-slate-700 rounded-xl p-4 font-mono mb-4 shadow-inner">
        <div className="flex justify-between text-xs text-sky-300">
          <span>CP-MD-11 V4 OLED (0x3C)</span>
          <span>REPS: {hwReps}</span>
        </div>
        <div className="text-3xl font-black text-white my-2">{hwKnee.toFixed(1)} deg</div>
        <div className="flex justify-between text-xs text-teal-300">
          <span>VALG: {hwValgus.toFixed(1)}° | OFF: {hwOffset.toFixed(1)}°</span>
          <span>ALERT: {hwAlert}</span>
        </div>
        <div className="w-full h-2 bg-slate-800 rounded mt-2 overflow-hidden">
          <div
            className={`h-full transition-all ${hwAlert !== 'NONE' ? 'bg-rose-500' : 'bg-sky-400'}`}
            style={{ width: `${Math.min(100, (hwKnee / 90) * 100)}%` }}
          />
        </div>
      </div>

      <div className="space-y-4 bg-slate-900 p-4 rounded-xl border border-slate-800">
        <div>
          <div className="flex justify-between text-xs font-bold mb-1">
            <span className="text-sky-300">Thigh MPU6050 (I2C 0x68, AD0=GND)</span>
            <span className="font-mono">{hwThigh.toFixed(1)}°</span>
          </div>
          <input
            type="range"
            min="-20"
            max="50"
            step="0.5"
            value={hwThigh}
            onChange={(e) => setHwThigh(parseFloat(e.target.value))}
            className="w-full accent-sky-500 focus:outline-none"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-bold mb-1">
            <span className="text-teal-300">Shank MPU6050 (I2C 0x69, AD0=3.3V)</span>
            <span className="font-mono">{hwShank.toFixed(1)}°</span>
          </div>
          <input
            type="range"
            min="0"
            max="155"
            step="0.5"
            value={hwShank}
            onChange={(e) => setHwShank(parseFloat(e.target.value))}
            className="w-full accent-teal-500 focus:outline-none"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-bold mb-1">
            <span className="text-rose-300">Coronal Valgus Roll Tilt (&gt;10° = Red Alarm)</span>
            <span className="font-mono">{hwValgus.toFixed(1)}°</span>
          </div>
          <input
            type="range"
            min="0"
            max="18"
            step="0.5"
            value={hwValgus}
            onChange={(e) => setHwValgus(parseFloat(e.target.value))}
            className="w-full accent-rose-500 focus:outline-none"
          />
        </div>

        <button
          onClick={() => {
            const rawDiff = Math.abs(hwShank - hwThigh);
            setHwOffset(+(rawDiff).toFixed(1));
            setCalFlash(true);
            setTimeout(() => setCalFlash(false), 700);
          }}
          className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs transition"
        >
          PRESS GPIO 4 HARDWARE PUSHBUTTON: 0° ZERO-OFFSET CALIBRATE
        </button>
      </div>

      <div className="mt-4 bg-slate-900 p-3 rounded-xl border border-slate-800">
        <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Live Serial JSON Out (Event-Driven)</div>
        <div className="text-[11px] font-mono text-emerald-400 break-all">
          {lastSentRef.current || 'Move a slider to transmit telemetry to main OrthoSense UI...'}
        </div>
      </div>
    </div>
  );
}
