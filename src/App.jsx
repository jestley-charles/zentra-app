import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Plus,
  Home,
  Receipt,
  PiggyBank,
  Wallet,
  Calculator,
  Bus,
  Utensils,
  Coffee,
  Cookie,
  Moon,
  ShoppingBag,
  Heart,
  Zap,
  Gamepad2,
  BookOpen,
  Tag,
  Car,
  Smartphone,
  Trash2,
  Check,
  X,
  Pencil,
  Calendar,
  ArrowRightLeft,
  CreditCard,
  Coins,
  MoreVertical,
  Copy,
  CheckCircle2,
  Circle,
  Settings,
  Download,
  Upload,
  RotateCcw,
  AlertTriangle,
  CheckSquare,
  Square,
  SlidersHorizontal,
  Info,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Delete,
  Layers,
  Bell,
  BellRing,
  Play,
  Power,
  TrendingUp,
  Award,
  Clock,
  Wifi,
  Battery,
  Signal,
  ChevronsUp,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';
import SupporterCard from './SupporterCard';
import { useSupporter } from './useSupporter';

// ============================================================================
// CONSTANTS, ICON REGISTRY & DATE HELPERS (ZERO SAMPLE DATA)
// ============================================================================
const STORAGE_KEY = 'zentra_prod_v6';
const APP_VERSION = '1.0.5';
// Set this to your GitHub repo ("username/zentra-app") or a direct version.json URL
const DEFAULT_UPDATE_SOURCE = 'jestley-charles/zentra-app';

// User feedback preferences (vibration / sound effects), persisted separately
const UI_PREFS_KEY = 'zentra_ui_prefs';
const uiPrefs = (() => {
  try {
    const raw = JSON.parse(localStorage.getItem(UI_PREFS_KEY) || '{}');
    return { haptics: raw.haptics !== false, sfx: raw.sfx !== false };
  } catch {
    return { haptics: true, sfx: true };
  }
})();

let audioCtx = null;
const SFX_PRESETS = {
  tap: [[620, 0.05, 'sine']],
  nav: [[480, 0.05, 'sine'], [700, 0.06, 'sine']],
  primary: [[660, 0.06, 'triangle'], [990, 0.09, 'triangle']],
  close: [[460, 0.05, 'sine'], [330, 0.07, 'sine']],
  danger: [[220, 0.14, 'sawtooth']],
  toggle: [[760, 0.05, 'square']],
};
const playSfx = (kind = 'tap') => {
  if (!uiPrefs.sfx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = audioCtx || new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    let t = audioCtx.currentTime;
    (SFX_PRESETS[kind] || SFX_PRESETS.tap).forEach(([freq, dur, type]) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
      t += dur * 0.8;
    });
  } catch {
    // Audio unsupported
  }
};

// Crisp haptic feedback for all clickable controls (Android Capacitor Haptics + Web Vibration fallback)
let lastHapticTs = 0;
const triggerHaptic = () => {
  if (!uiPrefs.haptics) return;
  const now = Date.now();
  if (now - lastHapticTs < 30) return;
  lastHapticTs = now;
  try {
    const haptics =
      typeof window !== 'undefined' ? window.Capacitor?.Plugins?.Haptics : null;
    if (haptics?.impact) {
      Promise.resolve(haptics.impact({ style: 'LIGHT' })).catch(() => {
        if (haptics?.vibrate) Promise.resolve(haptics.vibrate({ duration: 15 })).catch(() => {});
      });
      return;
    }
    if (haptics?.vibrate) {
      Promise.resolve(haptics.vibrate({ duration: 15 })).catch(() => {});
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(15);
    }
  } catch {
    // Ignore on unsupported devices
  }
};

const compareSemver = (a = '0.0.0', b = '0.0.0') => {
  const parse = (v) =>
    String(v)
      .replace(/^v/i, '')
      .split('.')
      .map((n) => parseInt(n, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < Math.max(pa.length, pb.length, 3); i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
};

const ICON_MAP = {
  Bus,
  Coffee,
  Utensils,
  Moon,
  Cookie,
  ShoppingBag,
  Heart,
  Zap,
  Gamepad2,
  BookOpen,
  Tag,
  Car,
  Smartphone,
  Sparkles,
};

const ICON_OPTIONS = Object.keys(ICON_MAP);

const COLOR_OPTIONS = [
  '#FF7A00',
  '#FFD028',
  '#FF3B1D',
  '#F59E0B',
  '#34D399',
  '#38BDF8',
  '#A78BFA',
  '#F472B6',
];

const DEFAULT_CATEGORIES = [
  { id: 'transport', name: 'Transportation', icon: 'Bus', color: '#FF7A00', allowance: 0, isDefault: true },
  { id: 'breakfast', name: 'Breakfast', icon: 'Coffee', color: '#FFD028', allowance: 0, isDefault: true },
  { id: 'lunch', name: 'Lunch', icon: 'Utensils', color: '#FF5A1F', allowance: 0, isDefault: true },
  { id: 'dinner', name: 'Dinner', icon: 'Moon', color: '#F59E0B', allowance: 0, isDefault: true },
  { id: 'snacks', name: 'Snacks', icon: 'Cookie', color: '#FB7185', allowance: 0, isDefault: true },
];

const WALLET_PRESETS = ['Cash on Hand', 'GCash', 'Maya', 'Bank 1', 'Bank 2'];
const SAVINGS_PRESETS = ['Emergency Fund', 'Travel', 'Gadgets', 'Bank Savings'];

const toISODate = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const parseISODate = (iso) => {
  if (!iso) return new Date();
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

const getTodayISO = (offsetDays = 0) => {
  const d = new Date();
  if (offsetDays) d.setDate(d.getDate() + offsetDays);
  return toISODate(d);
};

const getYesterdayISO = (offsetDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays - 1);
  return toISODate(d);
};

const getNextMondayISO = (offsetDays = 0) => {
  const d = new Date();
  if (offsetDays) d.setDate(d.getDate() + offsetDays);
  const day = d.getDay();
  const daysUntilMon = day === 0 ? 1 : 8 - day;
  d.setDate(d.getDate() + daysUntilMon);
  return toISODate(d);
};

const formatTime12h = (hhmm = '08:00') => {
  const [hStr, mStr] = String(hhmm).split(':');
  let h = Number(hStr);
  const m = mStr || '00';
  if (!Number.isFinite(h)) h = 8;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${ampm}`;
};

// Capacitor LocalNotifications + Web Notification API bridge
const fireMorningOSNotification = (title, body, onClickCallback) => {
  try {
    // Capacitor Native LocalNotifications bridge (ready for APK export)
    if (typeof window !== 'undefined' && window.Capacitor?.Plugins?.LocalNotifications) {
      window.Capacitor.Plugins.LocalNotifications.schedule({
        notifications: [
          {
            id: Math.floor(Date.now() % 100000),
            title,
            body,
            schedule: { at: new Date(Date.now() + 200) },
          },
        ],
      }).catch(() => {});
    }
    // Browser Web Notification API
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      const notif = new Notification(title, { body });
      notif.onclick = () => {
        window.focus();
        if (onClickCallback) onClickCallback();
        notif.close();
      };
    }
  } catch {
    // Gracefully fall back to in-app heads-up banner
  }
};

// Schedules the real repeating daily morning notification on Android (Capacitor APK)
const scheduleDailyCapacitorNotification = async (hhmm = '08:00') => {
  try {
    const plugin =
      typeof window !== 'undefined' ? window.Capacitor?.Plugins?.LocalNotifications : null;
    if (!plugin) return;

    const perm = await plugin.requestPermissions();
    if (perm?.display !== 'granted') return;

    const [hStr, mStr] = String(hhmm).split(':');
    const hour = Number.isFinite(Number(hStr)) ? Number(hStr) : 8;
    const minute = Number.isFinite(Number(mStr)) ? Number(mStr) : 0;

    // Cancel previous daily reminder ID (9001) before rescheduling
    await plugin.cancel({ notifications: [{ id: 9001 }] }).catch(() => {});
    await plugin.schedule({
      notifications: [
        {
          id: 9001,
          title: 'ZENTRA · Morning Check-In',
          body: 'Good morning! How much did you spend yesterday? Tap to log your expenses.',
          schedule: {
            on: { hour, minute },
            repeats: true,
            allowWhileIdle: true,
          },
          extra: { action: 'yesterday-checkin' },
        },
      ],
    });
  } catch {
    // No-op in web preview
  }
};

const getMondayOfISO = (iso) => {
  const d = parseISODate(iso);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return toISODate(d);
};

const addDaysISO = (iso, days) => {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
};

const formatShortDate = (iso) => {
  const d = parseISODate(iso);
  return d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
};

const formatWeekdayShortDate = (iso) => {
  const d = parseISODate(iso);
  return d.toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric' });
};

const formatWeekRange = (mondayISO) => {
  const sundayISO = addDaysISO(mondayISO, 6);
  return `${formatShortDate(mondayISO)} – ${formatShortDate(sundayISO)}`;
};

const formatGroupDate = (isoDate) => {
  if (!isoDate) return 'Today';
  if (isoDate === getTodayISO()) return 'Today';
  if (isoDate === getYesterdayISO()) return 'Yesterday';
  return formatWeekdayShortDate(isoDate);
};

const getOrdinal = (n) => {
  const num = Number(n) || 1;
  const s = ['th', 'st', 'nd', 'rd'];
  const v = num % 100;
  return num + (s[(v - 20) % 10] || s[v] || s[0]);
};

const formatPHP = (num) => {
  const value = Number(num);
  if (!Number.isFinite(value)) return '₱0';
  const isNegative = value < 0;
  const formatted = Math.abs(value).toLocaleString('en-PH', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  return `${isNegative ? '-' : ''}₱${formatted}`;
};

const getNextMonthShortName = (iso) => {
  const d = parseISODate(iso);
  const next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  return next.toLocaleDateString('en-PH', { month: 'short' });
};

const getEmptyState = () => {
  const today = getTodayISO(0);
  return {
    onboardingCompleted: false,
    cadence: 'weekly', // 'daily' | 'weekly'
    startDate: today,
    activeWeekMonday: getMondayOfISO(today),
    morningNotifTime: '08:00',
    simulatedDateOffset: 0,
    updateSource: DEFAULT_UPDATE_SOURCE,
    wallets: [],
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    expenses: [],
    bills: [],
    savingsBuckets: [],
  };
};

// Safe arithmetic expression evaluator for the built-in calculator (no eval)
const evaluateExpression = (expr) => {
  try {
    const cleaned = String(expr)
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/−/g, '-')
      .replace(/[^0-9+\-*/.% ]/g, '')
      .trim();
    if (!cleaned) return 0;

    // Tokenize numbers & operators
    const tokens = [];
    let i = 0;
    while (i < cleaned.length) {
      const ch = cleaned[i];
      if (ch === ' ') {
        i++;
        continue;
      }
      if ('+-*/'.includes(ch)) {
        // Handle unary minus
        if (ch === '-' && (tokens.length === 0 || typeof tokens[tokens.length - 1] === 'string')) {
          let numStr = '-';
          i++;
          while (i < cleaned.length && /[0-9.]/.test(cleaned[i])) {
            numStr += cleaned[i++];
          }
          if (numStr !== '-') tokens.push(parseFloat(numStr));
        } else {
          tokens.push(ch);
          i++;
        }
      } else if (/[0-9.]/.test(ch)) {
        let numStr = '';
        while (i < cleaned.length && /[0-9.]/.test(cleaned[i])) {
          numStr += cleaned[i++];
        }
        let val = parseFloat(numStr);
        if (cleaned[i] === '%') {
          val = val / 100;
          i++;
        }
        if (Number.isFinite(val)) tokens.push(val);
      } else {
        i++;
      }
    }

    // Remove trailing operator if any
    while (tokens.length > 0 && typeof tokens[tokens.length - 1] === 'string') {
      tokens.pop();
    }
    if (tokens.length === 0) return 0;

    // First pass: * and /
    const pass1 = [tokens[0]];
    for (let j = 1; j < tokens.length; j += 2) {
      const op = tokens[j];
      const next = tokens[j + 1];
      if (typeof next !== 'number') break;
      if (op === '*') {
        pass1[pass1.length - 1] = pass1[pass1.length - 1] * next;
      } else if (op === '/') {
        pass1[pass1.length - 1] = next === 0 ? 0 : pass1[pass1.length - 1] / next;
      } else {
        pass1.push(op, next);
      }
    }

    // Second pass: + and -
    let result = typeof pass1[0] === 'number' ? pass1[0] : 0;
    for (let j = 1; j < pass1.length; j += 2) {
      const op = pass1[j];
      const next = pass1[j + 1];
      if (typeof next !== 'number') break;
      if (op === '+') result += next;
      else if (op === '-') result -= next;
    }

    if (!Number.isFinite(result)) return 0;
    return Math.round(result * 100) / 100;
  } catch {
    return 0;
  }
};

// ============================================================================
// SNAPPY ROLLING NUMBER (160ms GPU-FRIENDLY INTERPOLATION)
// ============================================================================
const AnimatedNumber = ({ value, className = '', prefix = '₱' }) => {
  const safeVal = Number.isFinite(Number(value)) ? Number(value) : 0;
  const [displayValue, setDisplayValue] = useState(safeVal);
  const prevRef = useRef(safeVal);

  useEffect(() => {
    const start = prevRef.current;
    const end = safeVal;
    if (start === end) return;

    const duration = 160;
    const startTime = performance.now();
    let rafId;

    const tick = (now) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(start + (end - start) * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplayValue(end);
        prevRef.current = end;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [safeVal]);

  const isNegative = displayValue < 0;
  const formatted = Math.abs(Math.round(displayValue)).toLocaleString('en-PH');

  return (
    <span className={`tabular-nums ${className}`}>
      {isNegative ? '-' : ''}
      {prefix}
      {formatted}
    </span>
  );
};

// ============================================================================
// 3D-STYLE GOLD-CROWNED TIGER MASCOT (LIGHTWEIGHT VECTOR RENDER)
// ============================================================================
const TigerMascot3D = ({ size = 64, health = 'healthy', showCoin = false }) => {
  const isOver = health === 'over';
  const isCaution = health === 'caution';
  const uid = useRef(`tm-${Math.random().toString(36).slice(2, 8)}`).current;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 140 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="select-none shrink-0"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`${uid}-fur`} cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FFE169" />
          <stop offset="52%" stopColor="#FF961F" />
          <stop offset="100%" stopColor="#C9410C" />
        </radialGradient>
        <linearGradient id={`${uid}-crown`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFF29C" />
          <stop offset="50%" stopColor="#FFD028" />
          <stop offset="100%" stopColor="#E67E00" />
        </linearGradient>
        <radialGradient id={`${uid}-muzzle`} cx="45%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FFF8E7" />
          <stop offset="100%" stopColor="#F5D6A8" />
        </radialGradient>
        <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
          <stop
            offset="0%"
            stopColor={isOver ? '#FF3B1D' : isCaution ? '#FF9500' : '#FFD028'}
            stopOpacity="0.45"
          />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Ambient Glow */}
      <circle cx="70" cy="76" r="60" fill={`url(#${uid}-glow)`} />

      {/* Ears */}
      <circle cx="35" cy="52" r="16" fill={`url(#${uid}-fur)`} stroke="#4A1708" strokeWidth="2.5" />
      <circle cx="35" cy="52" r="8" fill="#5E1D0C" />
      <circle cx="105" cy="52" r="16" fill={`url(#${uid}-fur)`} stroke="#4A1708" strokeWidth="2.5" />
      <circle cx="105" cy="52" r="8" fill="#5E1D0C" />

      {/* Head Base */}
      <ellipse cx="70" cy="80" rx="44" ry="40" fill={`url(#${uid}-fur)`} stroke="#4A1708" strokeWidth="2.5" />

      {/* Glossy Top Highlight */}
      <ellipse cx="56" cy="58" rx="18" ry="8" fill="white" opacity="0.22" transform="rotate(-12 56 58)" />

      {/* Tiger Stripes */}
      <path d="M62 43L66 56L70 43L74 56L78 43" stroke="#2D0D05" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M29 74L41 77" stroke="#2D0D05" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M31 85L43 85" stroke="#2D0D05" strokeWidth="4" strokeLinecap="round" />
      <path d="M111 74L99 77" stroke="#2D0D05" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M109 85L97 85" stroke="#2D0D05" strokeWidth="4" strokeLinecap="round" />

      {/* Gold Crown */}
      <g transform="rotate(-8 70 34)">
        <path
          d="M44 43L40 20L57 30L70 13L83 30L100 20L96 43Z"
          fill={`url(#${uid}-crown)`}
          stroke="#5C2A00"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <rect x="44" y="39" width="52" height="7" rx="3.5" fill="#FFAA00" stroke="#5C2A00" strokeWidth="2" />
        <circle cx="70" cy="31" r="3.5" fill="#FF3B1D" />
      </g>

      {/* Eyes */}
      <ellipse cx="54" cy="76" rx="7.5" ry="8.5" fill="#180907" />
      <ellipse cx="86" cy="76" rx="7.5" ry="8.5" fill="#180907" />
      <circle cx="51.5" cy="73" r="2.6" fill="white" />
      <circle cx="83.5" cy="73" r="2.6" fill="white" />

      {/* Expressive Brows */}
      {isOver ? (
        <>
          <path d="M44 65L63 70" stroke="#2D0D05" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M96 65L77 70" stroke="#2D0D05" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M106 60C106 60 112 68 106 72C100 68 106 60 106 60Z" fill="#38BDF8" />
        </>
      ) : isCaution ? (
        <>
          <path d="M45 67L62 66" stroke="#2D0D05" strokeWidth="3" strokeLinecap="round" />
          <path d="M95 67L78 66" stroke="#2D0D05" strokeWidth="3" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d="M46 66Q54 61 62 65" stroke="#2D0D05" strokeWidth="3" strokeLinecap="round" />
          <path d="M78 65Q86 61 94 66" stroke="#2D0D05" strokeWidth="3" strokeLinecap="round" />
        </>
      )}

      {/* Muzzle & Nose */}
      <ellipse cx="70" cy="94" rx="20" ry="14" fill={`url(#${uid}-muzzle)`} />
      <path d="M64 88H76L70 95Z" fill="#2D0D05" />
      {isOver ? (
        <path d="M62 102Q70 96 78 102" stroke="#2D0D05" strokeWidth="2.8" strokeLinecap="round" />
      ) : (
        <path d="M62 98Q70 105 78 98" stroke="#2D0D05" strokeWidth="2.8" strokeLinecap="round" />
      )}

      {/* Optional Glowing Peso Coin */}
      {showCoin && (
        <g transform="translate(96, 86)">
          <circle cx="18" cy="18" r="17" fill={`url(#${uid}-crown)`} stroke="#5C2A00" strokeWidth="2.5" />
          <circle cx="18" cy="18" r="12.5" fill="none" stroke="#FFF4B8" strokeWidth="1.5" strokeDasharray="3 2" />
          <text
            x="18"
            y="24"
            textAnchor="middle"
            fill="#4A1D00"
            fontSize="17"
            fontWeight="900"
            fontFamily="sans-serif"
          >
            ₱
          </text>
        </g>
      )}
    </svg>
  );
};

// ============================================================================
// REUSABLE BOTTOM SHEET MODAL (MD3 STYLE)
// ============================================================================
const BottomSheet = ({ open, onClose, title, subtitle, children, footer, zClass = 'z-50' }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={`absolute inset-0 ${zClass} bg-black/75 backdrop-blur-sm flex items-end justify-center`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-h-[88%] bg-[#170A0A] border-t border-orange-200/20 rounded-t-[28px] flex flex-col overflow-hidden shadow-2xl animate-sheet"
      >
        <div className="px-5 pt-4 pb-3 border-b border-white/[0.07] flex items-center justify-between shrink-0">
          <div className="min-w-0 pr-2">
            <h3 className="text-base font-black text-white truncate">{title}</h3>
            {subtitle && <p className="text-[11px] text-white/50 truncate mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-10 w-10 rounded-full bg-white/[0.06] hover:bg-white/15 flex items-center justify-center text-white/75 zentra-tap shrink-0 cursor-pointer"
            aria-label="Close sheet"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar px-5 py-4">{children}</div>

        {footer && (
          <div className="px-5 py-3.5 border-t border-white/[0.07] bg-[#140808] shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// BUILT-IN FLOATING CALCULATOR OVERLAY (MOVABLE DRAWER)
// ============================================================================
const CalculatorOverlay = ({ open, onClose, onUseInExpense, onCopy }) => {
  const [expr, setExpr] = useState('');
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  useEffect(() => {
    if (open) setOffset({ x: 0, y: 0 });
  }, [open]);

  if (!open) return null;

  const liveResult = evaluateExpression(expr);

  const handleHeaderPointerDown = (e) => {
    if (e.target.closest('button')) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handleHeaderPointerMove = (e) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const clampedX = Math.max(-140, Math.min(140, dragRef.current.origX + dx));
    const clampedY = Math.max(-20, Math.min(340, dragRef.current.origY + dy));
    setOffset({ x: clampedX, y: clampedY });
  };

  const handleHeaderPointerUp = (e) => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  const appendToken = (tok) => {
    setExpr((prev) => {
      if (tok === '.' && prev.split(/[+\-×÷]/).pop().includes('.')) return prev;
      return prev + tok;
    });
  };

  const applyShortcut = (fn) => {
    const base = expr ? evaluateExpression(expr) : 0;
    const next = Math.round(fn(base) * 100) / 100;
    setExpr(String(next));
  };

  const handleCopy = () => {
    const valStr = String(liveResult);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(valStr).catch(() => {});
    }
    if (onCopy) onCopy(formatPHP(liveResult));
  };

  const keys = [
    ['C', '⌫', '%', '÷'],
    ['7', '8', '9', '×'],
    ['4', '5', '6', '−'],
    ['1', '2', '3', '+'],
    ['00', '0', '.', '='],
  ];

  return (
    <div
      className="absolute inset-0 z-[95] bg-black/75 backdrop-blur-sm flex items-start justify-end p-3 pt-16"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0)` }}
        className="w-full max-w-[340px] bg-[#160909] border border-[#FFD028]/35 rounded-[24px] p-4 space-y-3 shadow-2xl animate-sheet"
      >
        <div
          onPointerDown={handleHeaderPointerDown}
          onPointerMove={handleHeaderPointerMove}
          onPointerUp={handleHeaderPointerUp}
          className="flex items-center justify-between touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <span className="text-xs font-black uppercase tracking-wider text-[#FFD028] flex items-center gap-1.5">
            <Calculator className="w-4 h-4" />
            Quick Calculator
          </span>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-full bg-white/[0.06] flex items-center justify-center text-white/75 zentra-tap cursor-pointer"
            aria-label="Close calculator"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Display */}
        <div className="rounded-2xl bg-black/55 border border-white/10 px-4 py-3 text-right space-y-1">
          <p className="text-xs font-semibold text-white/45 min-h-[16px] truncate tabular-nums">
            {expr || '0'}
          </p>
          <p className="text-3xl font-black text-white tabular-nums truncate">
            {formatPHP(liveResult)}
          </p>
        </div>

        {/* Finance Shortcut Chips */}
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => applyShortcut((v) => v * 2)}
            className="py-2 rounded-xl bg-white/[0.06] hover:bg-white/12 text-[11px] font-bold text-[#FFD028] zentra-tap cursor-pointer"
          >
            ×2 Fare
          </button>
          <button
            type="button"
            onClick={() => applyShortcut((v) => v / 4)}
            className="py-2 rounded-xl bg-white/[0.06] hover:bg-white/12 text-[11px] font-bold text-white/80 zentra-tap cursor-pointer"
          >
            ÷4 Wkly
          </button>
          <button
            type="button"
            onClick={() => applyShortcut((v) => v / 7)}
            className="py-2 rounded-xl bg-white/[0.06] hover:bg-white/12 text-[11px] font-bold text-white/80 zentra-tap cursor-pointer"
          >
            ÷7 Daily
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="py-2 rounded-xl bg-white/[0.06] hover:bg-white/12 text-[11px] font-bold text-[#34D399] zentra-tap cursor-pointer"
          >
            Copy
          </button>
        </div>

        {/* Keypad */}
        <div className="grid grid-cols-4 gap-2">
          {keys.flat().map((k) => {
            const isOp = ['÷', '×', '−', '+', '='].includes(k);
            const isAction = ['C', '⌫', '%'].includes(k);
            return (
              <button
                key={k}
                type="button"
                onClick={() => {
                  if (k === 'C') setExpr('');
                  else if (k === '⌫') setExpr((p) => p.slice(0, -1));
                  else if (k === '=') setExpr(String(liveResult));
                  else appendToken(k);
                }}
                className={`h-12 rounded-xl text-base font-black flex items-center justify-center zentra-tap cursor-pointer ${
                  k === '='
                    ? 'zentra-grad text-[#1A0804]'
                    : isOp
                    ? 'bg-[#FF7A00]/20 text-[#FFD028] border border-[#FF7A00]/30'
                    : isAction
                    ? 'bg-white/[0.08] text-white/80'
                    : 'bg-white/[0.04] text-white border border-white/[0.06]'
                }`}
              >
                {k === '⌫' ? <Delete className="w-5 h-5" /> : k}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onUseInExpense(liveResult)}
          className="w-full py-3.5 rounded-xl zentra-grad zentra-tap zentra-sheen text-[#1A0804] font-black text-sm cursor-pointer"
        >
          Use this ({formatPHP(liveResult)})
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// IPHONE ASSISTIVETOUCH-STYLE FLOATING CALCULATOR ICON (DRAGGABLE + AUTO-HIDE)
// ============================================================================
const FloatingCalcButton = ({ containerRef, isCalcOpen, onOpenCalc }) => {
  const [side, setSide] = useState('right'); // 'left' | 'right'
  const [yPos, setYPos] = useState(84);
  const [dragPos, setDragPos] = useState(null); // { x, y } while dragging
  const [isHidden, setIsHidden] = useState(false);

  const draggingRef = useRef(false);
  const movedRef = useRef(false);
  const startPointerRef = useRef({ x: 0, y: 0, origX: 0, origY: 0 });
  const idleTimerRef = useRef(null);

  const resetIdleTimer = useCallback(() => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    if (isCalcOpen || draggingRef.current) return;
    idleTimerRef.current = setTimeout(() => {
      setIsHidden(true);
    }, 4000);
  }, [isCalcOpen]);

  useEffect(() => {
    if (isCalcOpen) {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      setIsHidden(false);
    } else if (!isHidden) {
      resetIdleTimer();
    }
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, [isCalcOpen, isHidden, resetIdleTimer]);

  const handlePointerDown = (e) => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const currentX = side === 'right' ? rect.width - 58 : 10;
    const clampedY = Math.min(Math.max(72, yPos), rect.height - 138);

    draggingRef.current = true;
    movedRef.current = false;
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);

    startPointerRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: currentX,
      origY: clampedY,
    };
    setDragPos({ x: currentX, y: clampedY });
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (!draggingRef.current) return;
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const dx = e.clientX - startPointerRef.current.x;
    const dy = e.clientY - startPointerRef.current.y;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
      movedRef.current = true;
    }
    const nextX = Math.min(Math.max(6, startPointerRef.current.origX + dx), rect.width - 54);
    const nextY = Math.min(Math.max(68, startPointerRef.current.origY + dy), rect.height - 138);
    setDragPos({ x: nextX, y: nextY });
  };

  const handlePointerUp = (e) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);

    const container = containerRef.current;
    if (container && dragPos) {
      const rect = container.getBoundingClientRect();
      const snapSide = dragPos.x + 24 < rect.width / 2 ? 'left' : 'right';
      setSide(snapSide);
      setYPos(Math.min(Math.max(72, dragPos.y), rect.height - 138));
    }
    setDragPos(null);

    if (!movedRef.current) {
      onOpenCalc();
    } else {
      resetIdleTimer();
    }
  };

  const handleTabPointerDown = (e) => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const currentX = side === 'right' ? rect.width - 28 : 0;
    const clampedY = Math.min(Math.max(72, yPos), rect.height - 138);

    draggingRef.current = true;
    movedRef.current = false;
    startPointerRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: currentX,
      origY: clampedY,
    };
    setDragPos({ x: currentX, y: clampedY });
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handleTabPointerMove = (e) => {
    if (!draggingRef.current) return;
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const dx = e.clientX - startPointerRef.current.x;
    const dy = e.clientY - startPointerRef.current.y;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
      movedRef.current = true;
    }
    const nextX = Math.min(Math.max(0, startPointerRef.current.origX + dx), rect.width - 28);
    const nextY = Math.min(Math.max(68, startPointerRef.current.origY + dy), rect.height - 138);
    setDragPos({ x: nextX, y: nextY });
  };

  const handleTabPointerUp = (e) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);

    const container = containerRef.current;
    if (container && dragPos) {
      const rect = container.getBoundingClientRect();
      const snapSide = dragPos.x + 14 < rect.width / 2 ? 'left' : 'right';
      setSide(snapSide);
      setYPos(Math.min(Math.max(72, dragPos.y), rect.height - 138));
    }
    setDragPos(null);

    if (!movedRef.current) {
      setIsHidden(false);
      resetIdleTimer();
    }
  };

  if (isHidden && !isCalcOpen) {
    const tabStyle = dragPos
      ? { left: `${dragPos.x}px`, top: `${dragPos.y + 6}px`, transition: 'none' }
      : { top: `${yPos + 6}px` };

    return (
      <button
        type="button"
        onPointerDown={handleTabPointerDown}
        onPointerMove={handleTabPointerMove}
        onPointerUp={handleTabPointerUp}
        style={tabStyle}
        className={`absolute ${
          dragPos
            ? 'rounded-xl px-1.5'
            : side === 'right'
            ? 'right-0 rounded-l-xl border-r-0 pl-1.5 pr-1'
            : 'left-0 rounded-r-xl border-l-0 pr-1.5 pl-1'
        } z-[90] h-9 bg-[#1E0C09]/95 border border-[#FFD028]/50 flex items-center justify-center text-[#FFD028] shadow-lg touch-none select-none cursor-grab active:cursor-grabbing`}
        aria-label="Show calculator icon"
        title="Tap to show or drag to move calculator"
      >
        <ChevronsUp className={`w-4 h-4 ${side === 'right' ? '-rotate-90' : 'rotate-90'}`} />
      </button>
    );
  }

  const stylePos = dragPos
    ? { left: `${dragPos.x}px`, top: `${dragPos.y}px`, transition: 'none' }
    : {
        left: side === 'left' ? '10px' : 'calc(100% - 58px)',
        top: `${yPos}px`,
        transition: 'left 240ms cubic-bezier(0.22, 1.25, 0.36, 1), top 200ms ease',
      };

  return (
    <button
      type="button"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      style={stylePos}
      className="absolute z-[90] h-12 w-12 rounded-full bg-[#1C0B09]/95 border-2 border-[#FFD028]/70 flex items-center justify-center text-[#FFD028] shadow-[0_8px_24px_rgba(255,90,20,0.4)] touch-none select-none cursor-grab active:cursor-grabbing active:scale-95"
      aria-label="Open built-in calculator"
    >
      <Calculator className="w-5 h-5 stroke-[2.5]" />
    </button>
  );
};

// ============================================================================
// DAILY RECAP, INTERACTIVE SVG SAVINGS GRAPH & FILTERABLE LOAN ENDURANCE MODAL
// ============================================================================
const DailyRecapModal = ({
  open,
  onClose,
  yesterdayISO,
  dailyAllowance,
  yesterdaySpent,
  tracked = true,
  chartData,
  loans,
  loanFilterId,
  setLoanFilterId,
  onAddLoan,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const savedYesterday = tracked ? dailyAllowance - yesterdaySpent : 0;
  const isOver = savedYesterday < 0;

  // Filtered loans calculation
  const filteredLoans = useMemo(() => {
    if (loanFilterId === 'all') return loans;
    return loans.filter((l) => l.id === loanFilterId);
  }, [loans, loanFilterId]);

  const loanStats = useMemo(() => {
    const totalRemainingBalance = filteredLoans.reduce((sum, l) => {
      const rem = Number(l.remainingBalance);
      if (rem > 0) return sum + rem;
      const mos = Number(l.monthsLeft) || 1;
      return sum + (Number(l.monthlyAmount) || 0) * mos;
    }, 0);

    const totalMonthlyPayment = filteredLoans.reduce(
      (sum, l) => sum + (Number(l.monthlyAmount) || 0),
      0
    );

    const maxMonthsLeft = filteredLoans.reduce((max, l) => {
      const mos =
        Number(l.monthsLeft) ||
        (Number(l.remainingBalance) > 0 && Number(l.monthlyAmount) > 0
          ? Math.ceil(Number(l.remainingBalance) / Number(l.monthlyAmount))
          : 1);
      return Math.max(max, mos);
    }, 0);

    const totalDaysLeft = maxMonthsLeft * 30;
    const paidCount = filteredLoans.filter((l) => l.paid).length;
    const endurancePct =
      filteredLoans.length > 0
        ? Math.min(100, Math.max(8, Math.round((paidCount / filteredLoans.length) * 100)))
        : 0;

    const targetDate = new Date();
    targetDate.setMonth(targetDate.getMonth() + maxMonthsLeft);
    const debtFreeLabel =
      maxMonthsLeft > 0
        ? targetDate.toLocaleDateString('en-PH', { month: 'short', year: 'numeric' })
        : 'Debt-Free';

    return {
      totalRemainingBalance,
      totalMonthlyPayment,
      maxMonthsLeft,
      totalDaysLeft,
      endurancePct,
      debtFreeLabel,
    };
  }, [filteredLoans]);

  if (!open) return null;

  const maxChartVal = Math.max(
    100,
    dailyAllowance,
    ...chartData.map((d) => Math.max(d.spent, d.allowance))
  );

  const activePoint = hoveredIdx !== null ? chartData[hoveredIdx] : chartData[chartData.length - 1];

  return (
    <div
      className="absolute inset-0 z-[58] bg-black/80 backdrop-blur-md flex items-end justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-h-[92%] bg-[#160909] border-t border-[#FFD028]/30 rounded-t-[28px] flex flex-col overflow-hidden shadow-2xl animate-sheet"
      >
        <div className="px-5 pt-4 pb-3 border-b border-white/[0.07] flex items-center justify-between shrink-0">
          <div>
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#FFD028]" />
              Daily Recap &amp; Loan Freedom
            </h3>
            <p className="text-[11px] text-white/50 mt-0.5">
              Yesterday: {formatWeekdayShortDate(yesterdayISO)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-10 w-10 rounded-full bg-white/[0.06] hover:bg-white/15 flex items-center justify-center text-white/75 zentra-tap cursor-pointer"
            aria-label="Close recap"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar px-5 py-4 space-y-4">
          {/* 1. YESTERDAY'S SAVINGS HERO */}
          <section className="zentra-card rounded-2xl p-4 flex items-center justify-between gap-3">
            <div className="space-y-1">
              <span
                className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                  isOver ? 'bg-[#FF3B1D]/20 text-[#FF6B5B]' : 'bg-[#34D399]/20 text-[#34D399]'
                }`}
              >
                {!tracked ? 'Not started yet' : isOver ? 'Overspent Yesterday' : 'Saved Yesterday'}
              </span>
              <p
                className={`text-3xl font-black tabular-nums ${
                  isOver ? 'text-[#FF4D3D]' : 'text-[#34D399]'
                }`}
              >
                {!tracked ? '—' : isOver ? `-${formatPHP(Math.abs(savedYesterday))}` : `+${formatPHP(savedYesterday)}`}
              </p>
              <p className="text-[11px] text-white/55 tabular-nums">
                {tracked
                  ? `Allowance ${formatPHP(dailyAllowance)} − Spent ${formatPHP(yesterdaySpent)}`
                  : 'Tracking begins on your start date'}
              </p>
            </div>
            <TigerMascot3D size={68} health={isOver ? 'over' : 'healthy'} showCoin={!isOver} />
          </section>

          {/* 2. INTERACTIVE SVG SAVINGS & SPENDING GRAPH */}
          <section className="zentra-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-extrabold uppercase tracking-wider text-white/60">
                7-Day Spending vs. Allowance
              </p>
              {activePoint && (
                <span className="text-[11px] font-bold text-[#FFD028] tabular-nums">
                  {activePoint.label}: {formatPHP(activePoint.spent)}
                </span>
              )}
            </div>

            <div className="w-full h-36 bg-black/35 rounded-xl p-3 flex flex-col justify-end relative">
              <svg viewBox="0 0 280 100" className="w-full h-full overflow-visible">
                {/* Allowance Reference Dashed Line */}
                {dailyAllowance > 0 && (
                  <line
                    x1="0"
                    x2="280"
                    y1={100 - (dailyAllowance / maxChartVal) * 85}
                    y2={100 - (dailyAllowance / maxChartVal) * 85}
                    stroke="#FFD028"
                    strokeWidth="1"
                    strokeDasharray="4 4"
                    opacity="0.55"
                  />
                )}

                {chartData.map((pt, idx) => {
                  const barW = 22;
                  const gap = 18;
                  const x = idx * (barW + gap) + 8;
                  const barH = Math.max(4, (pt.spent / maxChartVal) * 85);
                  const y = 100 - barH;
                  const over = pt.spent > pt.allowance && pt.allowance > 0;
                  const isActive = hoveredIdx === idx;
                  return (
                    <g
                      key={pt.iso}
                      onClick={() => setHoveredIdx(idx)}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={x}
                        y={y}
                        width={barW}
                        height={barH}
                        rx="6"
                        fill={over ? '#FF3B1D' : isActive ? '#FFD028' : '#FF7A00'}
                        opacity={isActive ? 1 : 0.85}
                      />
                      <text
                        x={x + barW / 2}
                        y="114"
                        textAnchor="middle"
                        fill="rgba(255,255,255,0.55)"
                        fontSize="9"
                        fontWeight="700"
                      >
                        {pt.shortDay}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {activePoint && (
              <div className="flex items-center justify-between text-[11px] text-white/60 pt-1 border-t border-white/[0.06] tabular-nums">
                <span>
                  {activePoint.label} Saved:{' '}
                  <strong className={activePoint.saved < 0 ? 'text-[#FF4D3D]' : 'text-[#34D399]'}>
                    {formatPHP(activePoint.saved)}
                  </strong>
                </span>
                <span>Daily Cap: {formatPHP(activePoint.allowance)}</span>
              </div>
            )}
          </section>

          {/* 3. FILTERABLE LOAN ENDURANCE TRACKER */}
          <section className="zentra-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#FFD028]" />
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-white/75">
                  Loan Endurance Tracker
                </h4>
              </div>
              {loans.length > 0 && (
                <span className="text-[11px] font-black text-[#FFD028]">
                  Target: {loanStats.debtFreeLabel}
                </span>
              )}
            </div>

            {loans.length === 0 ? (
              <div className="rounded-xl bg-black/35 border border-white/[0.07] p-4 text-center space-y-2.5">
                <p className="text-xs font-bold text-white/75">No active loans tracked</p>
                <p className="text-[11px] text-white/45">
                  Add a loan to see how many months &amp; pesos left until you&apos;re debt-free.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onAddLoan();
                  }}
                  className="px-4 py-2 rounded-xl zentra-grad text-[#1A0804] text-xs font-black zentra-tap cursor-pointer"
                >
                  + Add a Loan
                </button>
              </div>
            ) : (
              <>
                {/* Loan Filter Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setLoanFilterId('all')}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 zentra-tap cursor-pointer ${
                      loanFilterId === 'all'
                        ? 'zentra-grad text-[#1A0804]'
                        : 'bg-white/[0.06] text-white/65 border border-white/10'
                    }`}
                  >
                    All Loans ({loans.length})
                  </button>
                  {loans.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setLoanFilterId(l.id)}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 zentra-tap cursor-pointer ${
                        loanFilterId === l.id
                          ? 'zentra-grad text-[#1A0804]'
                          : 'bg-white/[0.06] text-white/65 border border-white/10'
                      }`}
                    >
                      {l.name}
                    </button>
                  ))}
                </div>

                {/* Endurance Metrics */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-black/40 border border-white/[0.07] p-3">
                    <p className="text-[10px] font-bold uppercase text-white/45">
                      Remaining Balance
                    </p>
                    <p className="text-lg font-black text-white tabular-nums mt-0.5">
                      {formatPHP(loanStats.totalRemainingBalance)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-black/40 border border-white/[0.07] p-3">
                    <p className="text-[10px] font-bold uppercase text-white/45">
                      Time to Endure
                    </p>
                    <p className="text-lg font-black text-[#FFD028] tabular-nums mt-0.5">
                      {loanStats.maxMonthsLeft} mos{' '}
                      <span className="text-[11px] font-bold text-white/50">
                        (~{loanStats.totalDaysLeft}d)
                      </span>
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-white/60 tabular-nums">
                    <span>Monthly Burden: {formatPHP(loanStats.totalMonthlyPayment)}/mo</span>
                    <span className="font-bold text-[#FFD028]">{loanStats.endurancePct}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-black/50 overflow-hidden">
                    <div
                      className="h-full zentra-grad rounded-full transition-all duration-300"
                      style={{ width: `${loanStats.endurancePct}%` }}
                    />
                  </div>
                </div>
              </>
            )}
          </section>
        </div>

        <div className="px-5 py-4 border-t border-white/[0.07] bg-[#140808] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3.5 rounded-xl zentra-grad zentra-tap zentra-sheen text-[#1A0804] font-black text-sm cursor-pointer"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// MAIN ZENTRA PRODUCTION APP (v6)
// ============================================================================
export default function App() {
  // Runs from app start so Google Play can confirm payments that finished while ZENTRA was closed
  const supporter = useSupporter();

  // --------------------------------------------------------------------------
  // PERSISTED STATE (ZERO SAMPLE DATA)
  // --------------------------------------------------------------------------
  const [data, setData] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...getEmptyState(),
          ...parsed,
          categories:
            Array.isArray(parsed.categories) && parsed.categories.length > 0
              ? parsed.categories
              : DEFAULT_CATEGORIES.map((c) => ({ ...c })),
        };
      }
    } catch (err) {
      console.error('Failed to load ZENTRA state:', err);
    }
    return getEmptyState();
  });

  // Onboarding Wizard State (0 = Splash, 1..4 = Steps)
  const [wizardStep, setWizardStep] = useState(0);
  const [showPostSetupStandby, setShowPostSetupStandby] = useState(false);

  // Next-Day Simulation Modal & Notification Engine
  const [showSimulateModal, setShowSimulateModal] = useState(false);
  const [simDaysJump, setSimDaysJump] = useState(1);
  const [simDelaySec, setSimDelaySec] = useState(3);
  const simTimerRef = useRef(null);

  // Global haptic vibration on all clickable elements in the app
  useEffect(() => {
    const onPointerDown = (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      const clickable = target.closest(
        'button, a, input, select, textarea, summary, label, [role="button"], [tabindex], .zentra-tap, .cursor-pointer'
      );
      if (clickable && !clickable.hasAttribute('disabled')) {
        triggerHaptic();
        const label = `${clickable.getAttribute('aria-label') || ''} ${clickable.textContent || ''}`.toLowerCase();
        const cls = String(clickable.className || '');
        const isField = /^(input|select|textarea)$/i.test(clickable.tagName);
        if (!isField) {
          let kind = 'tap';
          if (cls.includes('FF3B1D') || /reset|delete/.test(label)) kind = 'danger';
          else if (cls.includes('zentra-grad')) kind = 'primary';
          else if (/close|cancel|later|dismiss/.test(label)) kind = 'close';
          else if (clickable.closest('nav')) kind = 'nav';
          playSfx(kind);
        }
      }
    };
    document.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true });
    return () => document.removeEventListener('pointerdown', onPointerDown, { capture: true });
  }, []);

  // Yesterday Check-in & Recap Modal State
  const [yesterdayCheckInMode, setYesterdayCheckInMode] = useState(false);
  const [showRecapModal, setShowRecapModal] = useState(false);
  const [loanFilterId, setLoanFilterId] = useState('all');

  // Auto-Update (OTA APK) State
  const [updateInfo, setUpdateInfo] = useState(null); // { version, notes, apkUrl, isSimulated }
  const [updateStatus, setUpdateStatus] = useState('idle'); // 'idle' | 'checking' | 'available' | 'downloading' | 'ready' | 'up-to-date' | 'error'
  const [updateProgress, setUpdateProgress] = useState(0);
  const [updateError, setUpdateError] = useState('');

  // Container ref for draggable calculator
  const phoneFrameRef = useRef(null);

  // Main App Navigation & Filters
  const [activeTab, setActiveTab] = useState('home'); // 'home' | 'allowances' | 'bills' | 'money'
  const [moneySubTab, setMoneySubTab] = useState('wallets'); // 'wallets' | 'savings'
  const [expenseFilter, setExpenseFilter] = useState('all');
  const [billFilter, setBillFilter] = useState('all'); // 'all' | 'bill' | 'loan'

  // Multi-Select State (MD3 Contextual Action Bar)
  const [selectedIds, setSelectedIds] = useState([]);
  const isSelecting = selectedIds.length > 0;

  // Global Calculator State
  const [showCalc, setShowCalc] = useState(false);
  const [envelopeChoice, setEnvelopeChoice] = useState(null);
  const [pendingCadence, setPendingCadence] = useState(null);
  const requestCadenceChange = (id) => {
    if (id === data.cadence) return;
    setPendingCadence(id);
  };

  // Wizard Step 1 (Wallet) Inline Form
  const [wizWalletTitle, setWizWalletTitle] = useState('');
  const [wizWalletBal, setWizWalletBal] = useState('');
  const [wizWalletEditId, setWizWalletEditId] = useState(null);

  // Wizard Step 2 / Allowances Custom Category Form
  const [showCustomCatModal, setShowCustomCatModal] = useState(false);
  const [editingCatId, setEditingCatId] = useState(null);
  const [catNameDraft, setCatNameDraft] = useState('');
  const [catLimitDraft, setCatLimitDraft] = useState('');
  const [catIconDraft, setCatIconDraft] = useState('ShoppingBag');
  const [catColorDraft, setCatColorDraft] = useState('#38BDF8');
  const [catFormError, setCatFormError] = useState('');

  // Wizard Step 3 (Bills) Inline Form
  const [wizBillType, setWizBillType] = useState('bill');
  const [wizBillName, setWizBillName] = useState('');
  const [wizBillAmt, setWizBillAmt] = useState('');
  const [wizBillDue, setWizBillDue] = useState('15');
  const [wizBillMonths, setWizBillMonths] = useState('');
  const [wizBillRem, setWizBillRem] = useState('');

  // Wizard Step 4 (Savings) Inline Form
  const [wizSavTitle, setWizSavTitle] = useState('');
  const [wizSavBal, setWizSavBal] = useState('');
  const [wizSavEditId, setWizSavEditId] = useState(null);

  // Sheets in Main App
  const [showStartDateSheet, setShowStartDateSheet] = useState(false);
  const [startDateDraft, setStartDateDraft] = useState(data.startDate);

  // Expense Add/Edit Sheet
  const [showExpenseSheet, setShowExpenseSheet] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState(null);
  const [expCategoryId, setExpCategoryId] = useState('transport');
  const [expTripMode, setExpTripMode] = useState('Going');
  const [expAmount, setExpAmount] = useState('');
  const [expNote, setExpNote] = useState('');
  const [expDate, setExpDate] = useState(getTodayISO());
  const [expWalletId, setExpWalletId] = useState('');
  const [expError, setExpError] = useState('');

  // Bill Add/Edit Sheet
  const [showBillSheet, setShowBillSheet] = useState(false);
  const [editingBillId, setEditingBillId] = useState(null);
  const [billType, setBillType] = useState('bill');
  const [billName, setBillName] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billDueDay, setBillDueDay] = useState('15');
  const [billMonthsLeft, setBillMonthsLeft] = useState('');
  const [billRemainingBal, setBillRemainingBal] = useState('');
  const [billPaid, setBillPaid] = useState(false);
  const [billError, setBillError] = useState('');

  // Wallet Add/Edit Sheet
  const [showWalletSheet, setShowWalletSheet] = useState(false);
  const [editingWalletId, setEditingWalletId] = useState(null);
  const [walletTitle, setWalletTitle] = useState('');
  const [walletBalance, setWalletBalance] = useState('');
  const [walletColor, setWalletColor] = useState('#FF7A00');
  const [walletError, setWalletError] = useState('');

  // Savings Bucket Add/Edit Sheet
  const [showSavingsSheet, setShowSavingsSheet] = useState(false);
  const [editingSavingsId, setEditingSavingsId] = useState(null);
  const [savingsTitle, setSavingsTitle] = useState('');
  const [savingsBalance, setSavingsBalance] = useState('');
  const [savingsColor, setSavingsColor] = useState('#FFD028');
  const [savingsError, setSavingsError] = useState('');

  // Settings Sheet
  const [showSettingsSheet, setShowSettingsSheet] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [showBackupSheet, setShowBackupSheet] = useState(false);
  const [uiPrefsState, setUiPrefsState] = useState({ ...uiPrefs });
  const lastFocusedFieldRef = useRef(null);
  const updateUiPref = (key, value) => {
    uiPrefs[key] = value;
    setUiPrefsState({ ...uiPrefs });
    try {
      localStorage.setItem(UI_PREFS_KEY, JSON.stringify(uiPrefs));
    } catch {
      // ignore
    }
    if (value) {
      if (key === 'haptics') triggerHaptic();
      if (key === 'sfx') playSfx('toggle');
    }
  };

  // Remember the last focused text field so the calculator can paste into it
  useEffect(() => {
    const onFocusIn = (e) => {
      const t = e.target;
      if (
        t instanceof HTMLInputElement &&
        !['date', 'time', 'file', 'checkbox', 'radio', 'button'].includes(t.type) &&
        !t.closest('[data-calc]')
      ) {
        lastFocusedFieldRef.current = t;
      }
    };
    document.addEventListener('focusin', onFocusIn);
    return () => document.removeEventListener('focusin', onFocusIn);
  }, []);
  const fileInputRef = useRef(null);

  // 3-Dot Overflow Action Sheet
  const [actionTarget, setActionTarget] = useState(null);

  // 5-Second Undo Snackbar
  const [snackbar, setSnackbar] = useState(null);
  const snackbarTimerRef = useRef(null);

  const triggerSnackbar = useCallback((message, onUndo = null) => {
    if (snackbarTimerRef.current) clearTimeout(snackbarTimerRef.current);
    const id = Date.now();
    setSnackbar({ id, message, onUndo });
    snackbarTimerRef.current = setTimeout(() => {
      setSnackbar((prev) => (prev && prev.id === id ? null : prev));
    }, 5000);
  }, []);

  const handleUndoClick = () => {
    if (snackbar?.onUndo) snackbar.onUndo();
    if (snackbarTimerRef.current) clearTimeout(snackbarTimerRef.current);
    setSnackbar(null);
  };

  // --------------------------------------------------------------------------
  // PERSISTENCE & AUTOMATIC BACKGROUND MONDAY ROLLOVER
  // --------------------------------------------------------------------------
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (err) {
      console.error('Failed to save ZENTRA state:', err);
    }
  }, [data]);

  useEffect(() => {
    if (!data.onboardingCompleted) return;
    const today = getTodayISO(data.simulatedDateOffset);
    const activeMonday = data.activeWeekMonday || getMondayOfISO(data.startDate || today);
    const activeSunday = addDaysISO(activeMonday, 6);

    if (today >= data.startDate && today > activeSunday) {
      const totalWeeklyAllowance = data.categories.reduce((sum, c) => {
        const val = Number(c.allowance) || 0;
        return sum + (data.cadence === 'daily' ? val * 7 : val);
      }, 0);

      const spentInClosedWeek = data.expenses
        .filter((e) => e.date >= activeMonday && e.date <= activeSunday)
        .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

      const leftover = Math.max(0, totalWeeklyAllowance - spentInClosedWeek);
      const newMonday = getMondayOfISO(today);

      setData((prev) => {
        let updatedBuckets = prev.savingsBuckets;
        if (leftover > 0) {
          if (prev.savingsBuckets.length > 0) {
            updatedBuckets = prev.savingsBuckets.map((b, idx) =>
              idx === 0 ? { ...b, balance: (Number(b.balance) || 0) + leftover } : b
            );
          } else {
            updatedBuckets = [
              {
                id: `sav-${Date.now()}`,
                title: 'Weekly Rollover Savings',
                balance: leftover,
                color: '#FFD028',
              },
            ];
          }
        }
        return {
          ...prev,
          activeWeekMonday: newMonday,
          savingsBuckets: updatedBuckets,
        };
      });
    }
  }, [data.onboardingCompleted]);

  const switchTab = (tab) => {
    setActiveTab(tab);
    setSelectedIds([]);
  };

  // --------------------------------------------------------------------------
  // CORE FINANCIAL ENGINE (DAILY/WEEKLY CADENCE + MID-MONTH SMART BILLS)
  // --------------------------------------------------------------------------
  const financials = useMemo(() => {
    const todayISO = getTodayISO(data.simulatedDateOffset);
    const yesterdayISO = getYesterdayISO(data.simulatedDateOffset);
    const startISO = data.startDate || todayISO;
    const isSetupMode = startISO > todayISO;
    const isDaily = data.cadence === 'daily';

    const activeMonday = data.activeWeekMonday || getMondayOfISO(startISO);
    const activeSunday = addDaysISO(activeMonday, 6);

    // Filter expenses for the active cadence
    const activePeriodExpenses = data.expenses.filter((e) => {
      if (isDaily) {
        const targetDay = isSetupMode ? startISO : todayISO;
        return e.date === targetDay;
      }
      return e.date >= activeMonday && e.date <= activeSunday;
    });

    const totalAllowance = data.categories.reduce(
      (sum, c) => sum + (Number(c.allowance) || 0),
      0
    );
    const totalSpent = activePeriodExpenses.reduce(
      (sum, e) => sum + (Number(e.amount) || 0),
      0
    );

    // Mid-month Smart Bills & Loans Logic
    const effectiveDayISO = todayISO < startISO ? startISO : todayISO;
    const startDateObj = parseISODate(startISO);
    const refDateObj = parseISODate(effectiveDayISO);
    const startYear = startDateObj.getFullYear();
    const startMonth = startDateObj.getMonth();
    const startDay = startDateObj.getDate();

    const isStartingPartialMonth =
      refDateObj.getFullYear() === startYear &&
      refDateObj.getMonth() === startMonth &&
      startDay > 1;

    const daysInStartMonth = new Date(startYear, startMonth + 1, 0).getDate();
    const remainingDaysInMonth = Math.max(1, daysInStartMonth - startDay + 1);
    const remainingWeeksInMonth = Math.max(1, Math.ceil(remainingDaysInMonth / 7));
    const nextMonthName = getNextMonthShortName(startISO);

    const enrichedBills = data.bills.map((b) => {
      const dueDay = Math.min(31, Math.max(1, Number(b.dueDay) || 1));
      const isNextCycle = isStartingPartialMonth && dueDay < startDay;
      return {
        ...b,
        dueDay,
        isNextCycle,
        nextCycleLabel: isNextCycle ? `Next Cycle (${nextMonthName} ${dueDay})` : null,
      };
    });

    const totalMonthlyBills = enrichedBills.reduce(
      (sum, b) => sum + (Number(b.monthlyAmount) || 0),
      0
    );

    const remainingUnpaidThisMonth = enrichedBills
      .filter((b) => !b.isNextCycle && !b.paid)
      .reduce((sum, b) => sum + (Number(b.monthlyAmount) || 0), 0);

    const weeklyBillReserve = isStartingPartialMonth
      ? Math.round(remainingUnpaidThisMonth / remainingWeeksInMonth)
      : Math.round(totalMonthlyBills / 4);

    const dailyBillReserve = isStartingPartialMonth
      ? Math.round(remainingUnpaidThisMonth / remainingDaysInMonth)
      : Math.round(totalMonthlyBills / 30);

    const activeBillReserve = isDaily ? dailyBillReserve : weeklyBillReserve;

    // Real Spendable Budget for the active cadence
    const realSpendableBudget = totalAllowance - activeBillReserve - totalSpent;

    const spentPct =
      totalAllowance > 0
        ? Math.min(100, Math.round(((totalSpent + activeBillReserve) / totalAllowance) * 100))
        : totalSpent > 0
        ? 100
        : 0;

    const isOverBudget = realSpendableBudget < 0;
    let health = 'healthy';
    if (isOverBudget) health = 'over';
    else if (totalAllowance > 0 && spentPct >= 75) health = 'caution';

    // Category envelopes for active cadence
    const categoryStats = data.categories.map((cat) => {
      const spent = activePeriodExpenses
        .filter((e) => e.categoryId === cat.id)
        .reduce((s, e) => s + (Number(e.amount) || 0), 0);
      const limit = Number(cat.allowance) || 0;
      const remaining = limit - spent;
      const pct = limit > 0 ? Math.min(100, Math.round((spent / limit) * 100)) : spent > 0 ? 100 : 0;
      return {
        ...cat,
        spent,
        remaining,
        pct,
        isOver: remaining < 0,
      };
    });

    // Wallets & Savings Totals
    const totalCurrentMoney = data.wallets.reduce((s, w) => s + (Number(w.balance) || 0), 0);
    const totalSavings = data.savingsBuckets.reduce((s, b) => s + (Number(b.balance) || 0), 0);
    const netLiquidCash = totalCurrentMoney - totalSavings;

    const paidBills = enrichedBills.filter((b) => b.paid);
    const unpaidBills = enrichedBills.filter((b) => !b.paid && !b.isNextCycle);
    const paidAmount = paidBills.reduce((s, b) => s + (Number(b.monthlyAmount) || 0), 0);
    const billsPaidPct =
      totalMonthlyBills > 0 ? Math.min(100, Math.round((paidAmount / totalMonthlyBills) * 100)) : 0;

    // Daily equivalent allowance & 7-day chart data for Daily Recap
    const dailyAllowanceEquiv = isDaily ? totalAllowance : Math.round(totalAllowance / 7);
    const yesterdaySpent = data.expenses
      .filter((e) => e.date === yesterdayISO)
      .reduce((s, e) => s + (Number(e.amount) || 0), 0);

    const chartData = [];
    for (let offset = 6; offset >= 0; offset--) {
      const iso = addDaysISO(yesterdayISO, -offset);
      const spent = data.expenses
        .filter((e) => e.date === iso)
        .reduce((s, e) => s + (Number(e.amount) || 0), 0);
      const dObj = parseISODate(iso);
      chartData.push({
        iso,
        shortDay: dObj.toLocaleDateString('en-PH', { weekday: 'narrow' }),
        label: formatShortDate(iso),
        spent,
        allowance: dailyAllowanceEquiv,
        saved: dailyAllowanceEquiv - spent,
      });
    }

    const activeLoans = enrichedBills.filter((b) => b.type === 'loan');

    return {
      todayISO,
      yesterdayISO,
      startISO,
      isSetupMode,
      isDaily,
      activeMonday,
      activeSunday,
      totalAllowance,
      totalSpent,
      activeBillReserve,
      weeklyBillReserve,
      dailyBillReserve,
      realSpendableBudget,
      spentPct,
      isOverBudget,
      health,
      categoryStats,
      enrichedBills,
      isStartingPartialMonth,
      remainingWeeksInMonth,
      remainingDaysInMonth,
      remainingUnpaidThisMonth,
      totalMonthlyBills,
      paidCount: paidBills.length,
      unpaidCount: unpaidBills.length,
      paidAmount,
      billsPaidPct,
      totalCurrentMoney,
      totalSavings,
      netLiquidCash,
      dailyAllowanceEquiv,
      yesterdaySpent,
      chartData,
      activeLoans,
    };
  }, [data]);

  const categoryMap = useMemo(() => {
    const map = {};
    data.categories.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [data.categories]);

  const walletMap = useMemo(() => {
    const map = {};
    data.wallets.forEach((w) => {
      map[w.id] = w;
    });
    return map;
  }, [data.wallets]);

  // --------------------------------------------------------------------------
  // FILTERED & GROUPED LISTS
  // --------------------------------------------------------------------------
  const filteredExpenses = useMemo(() => {
    if (expenseFilter === 'all') return data.expenses;
    return data.expenses.filter((e) => e.categoryId === expenseFilter);
  }, [data.expenses, expenseFilter]);

  const groupedExpenses = useMemo(() => {
    const groups = {};
    filteredExpenses.forEach((exp) => {
      const key = exp.date || getTodayISO();
      if (!groups[key]) groups[key] = [];
      groups[key].push(exp);
    });
    return Object.entries(groups).sort(([a], [b]) => (a < b ? 1 : -1));
  }, [filteredExpenses]);

  const filteredBills = useMemo(() => {
    return financials.enrichedBills.filter((b) => {
      if (billFilter === 'bill') return b.type === 'bill';
      if (billFilter === 'loan') return b.type === 'loan';
      return true;
    });
  }, [financials.enrichedBills, billFilter]);

  // Multi-select helpers
  const currentVisibleIds = useMemo(() => {
    if (activeTab === 'home') return filteredExpenses.map((e) => e.id);
    if (activeTab === 'bills') return filteredBills.map((b) => b.id);
    if (activeTab === 'money') {
      return moneySubTab === 'wallets'
        ? data.wallets.map((w) => w.id)
        : data.savingsBuckets.map((s) => s.id);
    }
    return [];
  }, [activeTab, moneySubTab, filteredExpenses, filteredBills, data.wallets, data.savingsBuckets]);

  const allVisibleSelected =
    currentVisibleIds.length > 0 && currentVisibleIds.every((id) => selectedIds.includes(id));

  const toggleSelectId = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    setSelectedIds(allVisibleSelected ? [] : currentVisibleIds);
  };

  // --------------------------------------------------------------------------
  // CALCULATOR INTEGRATION
  // --------------------------------------------------------------------------
  const handleUseCalcInExpense = (val) => {
    const cleanVal = Math.max(0, Number(val) || 0);
    setShowCalc(false);
    const field = lastFocusedFieldRef.current;
    if (field && field.isConnected && !field.disabled && field.offsetParent !== null) {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(field, String(cleanVal));
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.focus();
      return;
    }
    if (!data.onboardingCompleted) {
      triggerSnackbar(`Copied ${formatPHP(cleanVal)} — finish setup to log expenses`);
      return;
    }
    if (showExpenseSheet) {
      setExpAmount(String(cleanVal));
      setExpError('');
    } else {
      setEditingExpenseId(null);
      setExpCategoryId(data.categories[0]?.id || 'transport');
      setExpTripMode('Going');
      setExpAmount(cleanVal > 0 ? String(cleanVal) : '');
      setExpNote('');
      setExpDate(financials.isSetupMode ? data.startDate : getTodayISO());
      setExpWalletId(data.wallets[0]?.id || '');
      setExpError('');
      setShowExpenseSheet(true);
    }
  };

  // --------------------------------------------------------------------------
  // CATEGORY ENVELOPE HANDLERS
  // --------------------------------------------------------------------------
  const handleUpdateCategoryAllowance = (catId, value) => {
    const num = Math.max(0, Number(value) || 0);
    setData((prev) => ({
      ...prev,
      categories: prev.categories.map((c) => (c.id === catId ? { ...c, allowance: num } : c)),
    }));
  };

  const openAddCustomCategory = () => {
    setEditingCatId(null);
    setCatNameDraft('');
    setCatLimitDraft('');
    setCatIconDraft('ShoppingBag');
    setCatColorDraft('#38BDF8');
    setCatFormError('');
    setShowCustomCatModal(true);
  };

  const openEditCategory = (cat) => {
    setEditingCatId(cat.id);
    setCatNameDraft(cat.name);
    setCatLimitDraft(cat.allowance > 0 ? String(cat.allowance) : '');
    setCatIconDraft(cat.icon || 'Tag');
    setCatColorDraft(cat.color || '#FF7A00');
    setCatFormError('');
    setShowCustomCatModal(true);
  };

  const handleSaveCustomCategory = (e) => {
    e.preventDefault();
    if (!catNameDraft.trim()) {
      setCatFormError('Please enter a category title.');
      return;
    }
    const limit = Math.max(0, Number(catLimitDraft) || 0);
    if (editingCatId) {
      setData((prev) => ({
        ...prev,
        categories: prev.categories.map((c) =>
          c.id === editingCatId
            ? {
                ...c,
                name: catNameDraft.trim(),
                allowance: limit,
                icon: catIconDraft,
                color: catColorDraft,
              }
            : c
        ),
      }));
      triggerSnackbar(`Updated "${catNameDraft.trim()}"`);
    } else {
      const newCat = {
        id: `cat-${Date.now()}`,
        name: catNameDraft.trim(),
        icon: catIconDraft,
        color: catColorDraft,
        allowance: limit,
        isDefault: false,
      };
      setData((prev) => ({ ...prev, categories: [...prev.categories, newCat] }));
      triggerSnackbar(`Added "${newCat.name}"`);
    }
    setShowCustomCatModal(false);
  };

  const handleDeleteCustomCategory = (cat) => {
    const prevCats = data.categories;
    setData((prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c.id !== cat.id),
    }));
    if (expenseFilter === cat.id) setExpenseFilter('all');
    triggerSnackbar(`Deleted "${cat.name}"`, () => {
      setData((prev) => ({ ...prev, categories: prevCats }));
    });
  };

  // --------------------------------------------------------------------------
  // WIZARD STEP 1, 3, 4 INLINE HANDLERS
  // --------------------------------------------------------------------------
  const handleWizAddWallet = (e) => {
    e.preventDefault();
    const title = wizWalletTitle.trim();
    const bal = Number(wizWalletBal);
    if (!title || Number.isNaN(bal) || bal < 0) return;

    if (wizWalletEditId) {
      setData((prev) => ({
        ...prev,
        wallets: prev.wallets.map((w) =>
          w.id === wizWalletEditId ? { ...w, title, balance: bal } : w
        ),
      }));
      setWizWalletEditId(null);
    } else {
      const color = COLOR_OPTIONS[data.wallets.length % COLOR_OPTIONS.length];
      setData((prev) => ({
        ...prev,
        wallets: [...prev.wallets, { id: `wal-${Date.now()}`, title, balance: bal, color }],
      }));
    }
    setWizWalletTitle('');
    setWizWalletBal('');
  };

  const handleWizAddBill = (e) => {
    e.preventDefault();
    const name = wizBillName.trim();
    const amt = Number(wizBillAmt);
    if (!name || Number.isNaN(amt) || amt <= 0) return;
    const dueDay = Math.min(31, Math.max(1, Number(wizBillDue) || 1));
    const newBill = {
      id: `bill-${Date.now()}`,
      type: wizBillType,
      name,
      monthlyAmount: amt,
      dueDay,
      monthsLeft: wizBillType === 'loan' && wizBillMonths ? Math.max(1, Number(wizBillMonths)) : null,
      remainingBalance:
        wizBillType === 'loan' && wizBillRem ? Math.max(0, Number(wizBillRem)) : null,
      paid: false,
    };
    setData((prev) => ({ ...prev, bills: [newBill, ...prev.bills] }));
    setWizBillName('');
    setWizBillAmt('');
    setWizBillMonths('');
    setWizBillRem('');
  };

  const handleWizAddSavings = (e) => {
    e.preventDefault();
    const title = wizSavTitle.trim();
    const bal = Number(wizSavBal);
    if (!title || Number.isNaN(bal) || bal < 0) return;

    if (wizSavEditId) {
      setData((prev) => ({
        ...prev,
        savingsBuckets: prev.savingsBuckets.map((s) =>
          s.id === wizSavEditId ? { ...s, title, balance: bal } : s
        ),
      }));
      setWizSavEditId(null);
    } else {
      const color = COLOR_OPTIONS[(data.savingsBuckets.length + 1) % COLOR_OPTIONS.length];
      setData((prev) => ({
        ...prev,
        savingsBuckets: [
          ...prev.savingsBuckets,
          { id: `sav-${Date.now()}`, title, balance: bal, color },
        ],
      }));
    }
    setWizSavTitle('');
    setWizSavBal('');
  };

  const finishOnboarding = () => {
    setData((prev) => ({
      ...prev,
      onboardingCompleted: true,
      activeWeekMonday: getMondayOfISO(prev.startDate || getTodayISO(prev.simulatedDateOffset)),
    }));
    setWizardStep(0);
    setShowPostSetupStandby(true);
  };

  // --------------------------------------------------------------------------
  // NEXT-DAY SIMULATION ENGINE & MORNING NOTIFICATION HANDLER
  // --------------------------------------------------------------------------
  const openYesterdayCheckIn = useCallback(
    (targetYesterdayISO) => {
      setShowPostSetupStandby(false);
      setShowSimulateModal(false);
      setActiveTab('home');
      setEditingExpenseId(null);
      setExpCategoryId(data.categories[0]?.id || 'transport');
      setExpTripMode('Going');
      setExpAmount('');
      setExpNote('');
      setExpDate(targetYesterdayISO || getYesterdayISO(data.simulatedDateOffset));
      setExpWalletId(data.wallets[0]?.id || '');
      setExpError('');
      setYesterdayCheckInMode(true);
      setShowExpenseSheet(true);
    },
    [data.categories, data.wallets, data.simulatedDateOffset]
  );

  const startNextDaySimulation = async (daysToJump = simDaysJump, delaySec = simDelaySec) => {
    if (simTimerRef.current) clearTimeout(simTimerRef.current);
    const nextOffset = (data.simulatedDateOffset || 0) + Math.max(1, Number(daysToJump) || 1);
    const nextTodayISO = getTodayISO(nextOffset);
    const nextYesterdayISO = getYesterdayISO(nextOffset);
    const totalDelaySec = Math.max(1, Math.min(60, Number(delaySec) || 3));

    setShowSettingsSheet(false);
    setShowSimulateModal(false);
    setShowPostSetupStandby(false);

    // Advance and immediately persist simulated date so it survives app close/background
    const nextState = {
      ...data,
      simulatedDateOffset: nextOffset,
      activeWeekMonday: getMondayOfISO(nextTodayISO),
    };
    setData(nextState);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // Ignore storage quota errors
    }

    const timeLabel = formatTime12h(data.morningNotifTime || '08:00');
    const title = `ZENTRA • ${timeLabel}`;
    const body = `Good morning! How much did you spend yesterday (${formatWeekdayShortDate(
      nextYesterdayISO
    )})? Tap to log your expenses.`;

    const capPlugins = typeof window !== 'undefined' ? window.Capacitor?.Plugins : null;

    if (capPlugins?.LocalNotifications) {
      try {
        await capPlugins.LocalNotifications.requestPermissions();
        await capPlugins.LocalNotifications.cancel({ notifications: [{ id: 9002 }] }).catch(
          () => {}
        );
        await capPlugins.LocalNotifications.schedule({
          notifications: [
            {
              id: 9002,
              title,
              body,
              schedule: {
                at: new Date(Date.now() + totalDelaySec * 1000),
                allowWhileIdle: true,
              },
              extra: {
                action: 'yesterday-checkin',
                yesterdayISO: nextYesterdayISO,
              },
            },
          ],
        });
      } catch {
        // Continue to minimize app even if permission was denied
      }

      // Actually close / minimize the Android app so the real OS notification arrives in background
      try {
        if (capPlugins?.App?.minimizeApp) {
          await capPlugins.App.minimizeApp();
          return;
        }
        if (capPlugins?.App?.exitApp) {
          await capPlugins.App.exitApp();
          return;
        }
      } catch {
        // Fall through to snackbar if minimize fails
      }
      triggerSnackbar(`Notification scheduled in ${totalDelaySec}s`);
      return;
    }

    // Web preview fallback: schedule browser notification after delay
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
    triggerSnackbar(`Simulation scheduled — notification in ${totalDelaySec}s`);
    simTimerRef.current = setTimeout(() => {
      fireMorningOSNotification(title, body, () => openYesterdayCheckIn(nextYesterdayISO));
      triggerSnackbar(body);
    }, totalDelaySec * 1000);
  };

  useEffect(() => {
    return () => {
      if (simTimerRef.current) clearTimeout(simTimerRef.current);
    };
  }, []);

  // Native Android (Capacitor) daily notification scheduler & tap-to-open listener
  useEffect(() => {
    if (!data.onboardingCompleted) return;
    scheduleDailyCapacitorNotification(data.morningNotifTime || '08:00');
  }, [data.onboardingCompleted, data.morningNotifTime]);

  useEffect(() => {
    const plugin =
      typeof window !== 'undefined' ? window.Capacitor?.Plugins?.LocalNotifications : null;
    if (!plugin?.addListener) return;

    let handle;
    try {
      Promise.resolve(
        plugin.addListener('localNotificationActionPerformed', (event) => {
          const targetISO =
            event?.notification?.extra?.yesterdayISO || getYesterdayISO(data.simulatedDateOffset);
          openYesterdayCheckIn(targetISO);
        })
      )
        .then((h) => {
          handle = h;
        })
        .catch(() => {});
    } catch {
      // Ignore if native listener registration fails
    }

    return () => {
      if (handle?.remove) handle.remove();
    };
  }, [openYesterdayCheckIn, data.simulatedDateOffset]);

  // --------------------------------------------------------------------------
  // ONLINE VERSION CHECK & APK SELF-UPDATER
  // --------------------------------------------------------------------------
  const checkForUpdates = useCallback(
    async (silent = true) => {
      const rawSource = DEFAULT_UPDATE_SOURCE;
      const source =
        !rawSource || rawSource === 'YOUR_USERNAME/zentra-app'
          ? DEFAULT_UPDATE_SOURCE
          : rawSource;
      if (!source) {
        if (!silent) {
          triggerSnackbar('Set your GitHub repo or version.json URL in Settings first.');
        }
        return;
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (!silent) triggerSnackbar('Offline — connect to the internet to check updates.');
        return;
      }

      setUpdateStatus('checking');
      setUpdateError('');

      try {
        const isDirectUrl = /^https?:\/\//i.test(source);
        const endpoint = isDirectUrl
          ? source
          : `https://api.github.com/repos/${source}/releases/latest`;

        const res = await fetch(endpoint, {
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        });

        if (!res.ok) {
          throw new Error(`Update server returned ${res.status}`);
        }

        const payload = await res.json();
        let remoteVersion = '';
        let apkUrl = '';
        let notes = '';

        if (isDirectUrl) {
          remoteVersion = payload.version || '';
          apkUrl = payload.apkUrl || payload.url || '';
          notes = payload.notes || 'Bug fixes and performance improvements.';
        } else {
          remoteVersion = (payload.tag_name || payload.name || '').replace(/^v/i, '');
          const apkAsset = (payload.assets || []).find((a) =>
            String(a.name || '').toLowerCase().endsWith('.apk')
          );
          apkUrl = apkAsset?.browser_download_url || payload.html_url || '';
          notes = payload.body || 'New ZENTRA release is ready to install.';
        }

        if (remoteVersion && compareSemver(remoteVersion, APP_VERSION) > 0 && apkUrl) {
          setUpdateInfo({
            version: remoteVersion.replace(/^v/i, ''),
            notes,
            apkUrl,
            isSimulated: false,
          });
          setUpdateStatus('available');
          setUpdateProgress(0);
        } else {
          setUpdateStatus('up-to-date');
          if (!silent) triggerSnackbar(`ZENTRA v${APP_VERSION} is already up to date!`);
        }
      } catch (err) {
        setUpdateStatus('error');
        setUpdateError(err?.message || 'Could not reach update server.');
        if (!silent) triggerSnackbar('Update check failed — verify your repo URL.');
      }
    },
    [data.updateSource, triggerSnackbar]
  );

  // Automatically check for a newer APK every time the app opens
  useEffect(() => {
    checkForUpdates(true);
  }, [checkForUpdates]);

  const handleDownloadAndInstallUpdate = async () => {
    if (!updateInfo) return;
    setUpdateStatus('downloading');
    setUpdateProgress(12);
    setUpdateError('');

    // Simulated update flow for testing inside Preview
    if (updateInfo.isSimulated) {
      let pct = 15;
      const timer = setInterval(() => {
        pct = Math.min(100, pct + 22);
        setUpdateProgress(pct);
        if (pct >= 100) {
          clearInterval(timer);
          setUpdateStatus('ready');
          triggerSnackbar(`ZENTRA v${updateInfo.version} APK downloaded & installer triggered!`);
        }
      }, 280);
      return;
    }

    try {
      const capPlugins = typeof window !== 'undefined' ? window.Capacitor?.Plugins : null;

      // Native Android Capacitor path: download APK directly to cache & open Android Package Installer
      if (capPlugins?.Filesystem && capPlugins?.FileOpener) {
        setUpdateProgress(35);
        const fileName = `ZENTRA-v${updateInfo.version}.apk`;
        const downloaded = await capPlugins.Filesystem.downloadFile({
          url: updateInfo.apkUrl,
          path: fileName,
          directory: 'CACHE',
        });
        setUpdateProgress(100);
        setUpdateStatus('ready');
        await capPlugins.FileOpener.open({
          filePath: downloaded.path,
          contentType: 'application/vnd.android.package-archive',
        });
        return;
      }

      // Universal Android / Web fallback: trigger native browser/DownloadManager APK download
      setUpdateProgress(65);
      const a = document.createElement('a');
      a.href = updateInfo.apkUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.download = `ZENTRA-v${updateInfo.version}.apk`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      setTimeout(() => {
        setUpdateProgress(100);
        setUpdateStatus('ready');
        triggerSnackbar('APK download started — tap the downloaded file to install.');
      }, 600);
    } catch (err) {
      setUpdateStatus('error');
      setUpdateError(err?.message || 'Download failed. Try opening the link directly.');
    }
  };

  // --------------------------------------------------------------------------
  // EXPENSE CRUD
  // --------------------------------------------------------------------------
  const openAddExpense = (preselectedCatId = null) => {
    setYesterdayCheckInMode(false);
    setEditingExpenseId(null);
    setExpCategoryId(preselectedCatId || data.categories[0]?.id || 'transport');
    setExpTripMode('Going');
    setExpAmount('');
    setExpNote('');
    setExpDate(financials.isSetupMode ? data.startDate : financials.todayISO);
    setExpWalletId(data.wallets[0]?.id || '');
    setExpError('');
    setShowExpenseSheet(true);
  };

  const openEditExpense = (item) => {
    setEditingExpenseId(item.id);
    setExpCategoryId(item.categoryId || 'transport');
    const isTrans = item.categoryId === 'transport';
    setExpTripMode(isTrans ? item.tripMode || 'Going' : 'Going');
    const unitAmt =
      isTrans && item.tripMode === 'Back & Forth ×2'
        ? item.unitAmount ?? Math.round((Number(item.amount) / 2) * 100) / 100
        : item.amount;
    setExpAmount(String(unitAmt));
    setExpNote(item.note || '');
    setExpDate(item.date || getTodayISO());
    setExpWalletId(item.walletId || '');
    setExpError('');
    setShowExpenseSheet(true);
  };

  const isTransportSelected = expCategoryId === 'transport';
  const isBackAndForth = isTransportSelected && expTripMode === 'Back & Forth ×2';
  const parsedExpUnit = Number(expAmount) || 0;
  const computedExpTotal = isBackAndForth ? parsedExpUnit * 2 : parsedExpUnit;

  const handleSaveExpense = (e) => {
    e.preventDefault();
    if (computedExpTotal <= 0) {
      setExpError('Please enter an amount greater than ₱0.');
      return;
    }

    const cat = categoryMap[expCategoryId];
    const nowTime = new Date().toLocaleTimeString('en-PH', {
      hour: 'numeric',
      minute: '2-digit',
    });

    if (editingExpenseId) {
      const oldExp = data.expenses.find((x) => x.id === editingExpenseId);
      setData((prev) => {
        // Adjust wallet balances if wallet changed or amount changed
        let wallets = prev.wallets;
        if (oldExp?.walletId) {
          wallets = wallets.map((w) =>
            w.id === oldExp.walletId
              ? { ...w, balance: (Number(w.balance) || 0) + (Number(oldExp.amount) || 0) }
              : w
          );
        }
        if (expWalletId) {
          wallets = wallets.map((w) =>
            w.id === expWalletId
              ? { ...w, balance: (Number(w.balance) || 0) - computedExpTotal }
              : w
          );
        }
        return {
          ...prev,
          wallets,
          expenses: prev.expenses.map((item) =>
            item.id === editingExpenseId
              ? {
                  ...item,
                  categoryId: expCategoryId,
                  tripMode: isTransportSelected ? expTripMode : null,
                  unitAmount: parsedExpUnit,
                  amount: computedExpTotal,
                  note: expNote.trim(),
                  date: expDate || getTodayISO(),
                  walletId: expWalletId || null,
                }
              : item
          ),
        };
      });
      triggerSnackbar('Updated expense');
    } else {
      const newExpense = {
        id: `exp-${Date.now()}`,
        categoryId: expCategoryId,
        tripMode: isTransportSelected ? expTripMode : null,
        unitAmount: parsedExpUnit,
        amount: computedExpTotal,
        note: expNote.trim(),
        date: expDate || getTodayISO(),
        timeLabel: nowTime,
        walletId: expWalletId || null,
      };
      setData((prev) => ({
        ...prev,
        wallets: expWalletId
          ? prev.wallets.map((w) =>
              w.id === expWalletId
                ? { ...w, balance: (Number(w.balance) || 0) - computedExpTotal }
                : w
            )
          : prev.wallets,
        expenses: [newExpense, ...prev.expenses],
      }));
      triggerSnackbar(`Logged ${formatPHP(computedExpTotal)} · ${cat?.name || 'Expense'}`);
    }

    if (yesterdayCheckInMode && !editingExpenseId) {
      setExpAmount('');
      setExpNote('');
      setExpError('');
    } else {
      setShowExpenseSheet(false);
    }
  };

  const handleDeleteExpenses = (ids) => {
    if (!ids.length) return;
    const prevExpenses = data.expenses;
    const prevWallets = data.wallets;
    const toRemove = prevExpenses.filter((e) => ids.includes(e.id));

    setData((prev) => {
      let wallets = prev.wallets;
      toRemove.forEach((exp) => {
        if (exp.walletId) {
          wallets = wallets.map((w) =>
            w.id === exp.walletId
              ? { ...w, balance: (Number(w.balance) || 0) + (Number(exp.amount) || 0) }
              : w
          );
        }
      });
      return {
        ...prev,
        wallets,
        expenses: prev.expenses.filter((e) => !ids.includes(e.id)),
      };
    });
    setSelectedIds([]);
    triggerSnackbar(
      `Deleted ${ids.length} expense${ids.length > 1 ? 's' : ''}`,
      () => {
        setData((prev) => ({ ...prev, expenses: prevExpenses, wallets: prevWallets }));
      }
    );
  };

  const handleDuplicateExpense = (item) => {
    const copy = {
      ...item,
      id: `exp-${Date.now()}`,
      date: getTodayISO(data.simulatedDateOffset),
    };
    setData((prev) => ({
      ...prev,
      wallets: copy.walletId
        ? prev.wallets.map((w) =>
            w.id === copy.walletId
              ? { ...w, balance: (Number(w.balance) || 0) - (Number(copy.amount) || 0) }
              : w
          )
        : prev.wallets,
      expenses: [copy, ...prev.expenses],
    }));
    triggerSnackbar('Duplicated expense');
  };

  // --------------------------------------------------------------------------
  // BILLS & LOANS CRUD
  // --------------------------------------------------------------------------
  const openAddBill = () => {
    setEditingBillId(null);
    setBillType('bill');
    setBillName('');
    setBillAmount('');
    setBillDueDay('15');
    setBillMonthsLeft('');
    setBillRemainingBal('');
    setBillPaid(false);
    setBillError('');
    setShowBillSheet(true);
  };

  const openEditBill = (bill) => {
    setEditingBillId(bill.id);
    setBillType(bill.type || 'bill');
    setBillName(bill.name || '');
    setBillAmount(String(bill.monthlyAmount ?? ''));
    setBillDueDay(String(bill.dueDay ?? '15'));
    setBillMonthsLeft(bill.monthsLeft ? String(bill.monthsLeft) : '');
    setBillRemainingBal(bill.remainingBalance ? String(bill.remainingBalance) : '');
    setBillPaid(Boolean(bill.paid));
    setBillError('');
    setShowBillSheet(true);
  };

  const handleSaveBill = (e) => {
    e.preventDefault();
    const name = billName.trim();
    const amt = Number(billAmount);
    if (!name) {
      setBillError('Please enter a name for this bill or loan.');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setBillError('Please enter a monthly amount greater than ₱0.');
      return;
    }
    const dueDay = Math.min(31, Math.max(1, Number(billDueDay) || 1));
    const payload = {
      type: billType,
      name,
      monthlyAmount: amt,
      dueDay,
      monthsLeft: billType === 'loan' && billMonthsLeft ? Math.max(1, Number(billMonthsLeft)) : null,
      remainingBalance:
        billType === 'loan' && billRemainingBal ? Math.max(0, Number(billRemainingBal)) : null,
      paid: billPaid,
    };

    if (editingBillId) {
      setData((prev) => ({
        ...prev,
        bills: prev.bills.map((b) => (b.id === editingBillId ? { ...b, ...payload } : b)),
      }));
      triggerSnackbar(`Updated "${name}"`);
    } else {
      setData((prev) => ({
        ...prev,
        bills: [{ id: `bill-${Date.now()}`, ...payload }, ...prev.bills],
      }));
      triggerSnackbar(`Added "${name}"`);
    }
    setShowBillSheet(false);
  };

  const handleSetBillsPaidStatus = (ids, paidStatus) => {
    if (!ids.length) return;
    const prevBills = data.bills;
    setData((prev) => ({
      ...prev,
      bills: prev.bills.map((b) => (ids.includes(b.id) ? { ...b, paid: paidStatus } : b)),
    }));
    setSelectedIds([]);
    triggerSnackbar(
      `Marked ${ids.length} item${ids.length > 1 ? 's' : ''} as ${paidStatus ? 'Paid' : 'Unpaid'}`,
      () => {
        setData((prev) => ({ ...prev, bills: prevBills }));
      }
    );
  };

  const handleDeleteBills = (ids) => {
    if (!ids.length) return;
    const prevBills = data.bills;
    setData((prev) => ({
      ...prev,
      bills: prev.bills.filter((b) => !ids.includes(b.id)),
    }));
    setSelectedIds([]);
    triggerSnackbar(`Deleted ${ids.length} item${ids.length > 1 ? 's' : ''}`, () => {
      setData((prev) => ({ ...prev, bills: prevBills }));
    });
  };

  const handleDuplicateBill = (bill) => {
    const copy = {
      ...bill,
      id: `bill-${Date.now()}`,
      name: `${bill.name} (Copy)`,
      paid: false,
    };
    setData((prev) => ({ ...prev, bills: [copy, ...prev.bills] }));
    triggerSnackbar(`Duplicated "${bill.name}"`);
  };

  // --------------------------------------------------------------------------
  // WALLETS & SAVINGS CRUD
  // --------------------------------------------------------------------------
  const openAddWallet = () => {
    setEditingWalletId(null);
    setWalletTitle('');
    setWalletBalance('');
    setWalletColor(COLOR_OPTIONS[data.wallets.length % COLOR_OPTIONS.length]);
    setWalletError('');
    setShowWalletSheet(true);
  };

  const openEditWallet = (w) => {
    setEditingWalletId(w.id);
    setWalletTitle(w.title || '');
    setWalletBalance(String(w.balance ?? 0));
    setWalletColor(w.color || '#FF7A00');
    setWalletError('');
    setShowWalletSheet(true);
  };

  const handleSaveWallet = (e) => {
    e.preventDefault();
    const title = walletTitle.trim();
    const bal = Number(walletBalance);
    if (!title) {
      setWalletError('Please enter an account title.');
      return;
    }
    if (!Number.isFinite(bal)) {
      setWalletError('Please enter a valid balance.');
      return;
    }
    if (editingWalletId) {
      setData((prev) => ({
        ...prev,
        wallets: prev.wallets.map((w) =>
          w.id === editingWalletId ? { ...w, title, balance: bal, color: walletColor } : w
        ),
      }));
      triggerSnackbar(`Updated "${title}"`);
    } else {
      setData((prev) => ({
        ...prev,
        wallets: [...prev.wallets, { id: `wal-${Date.now()}`, title, balance: bal, color: walletColor }],
      }));
      triggerSnackbar(`Added "${title}"`);
    }
    setShowWalletSheet(false);
  };

  const handleDeleteWallets = (ids) => {
    if (!ids.length) return;
    const prevWallets = data.wallets;
    setData((prev) => ({
      ...prev,
      wallets: prev.wallets.filter((w) => !ids.includes(w.id)),
    }));
    setSelectedIds([]);
    triggerSnackbar(`Deleted ${ids.length} account${ids.length > 1 ? 's' : ''}`, () => {
      setData((prev) => ({ ...prev, wallets: prevWallets }));
    });
  };

  const handleDuplicateWallet = (w) => {
    const copy = { ...w, id: `wal-${Date.now()}`, title: `${w.title} (Copy)` };
    setData((prev) => ({ ...prev, wallets: [...prev.wallets, copy] }));
    triggerSnackbar(`Duplicated "${w.title}"`);
  };

  const openAddSavings = () => {
    setEditingSavingsId(null);
    setSavingsTitle('');
    setSavingsBalance('');
    setSavingsColor(COLOR_OPTIONS[(data.savingsBuckets.length + 1) % COLOR_OPTIONS.length]);
    setSavingsError('');
    setShowSavingsSheet(true);
  };

  const openEditSavings = (s) => {
    setEditingSavingsId(s.id);
    setSavingsTitle(s.title || '');
    setSavingsBalance(String(s.balance ?? 0));
    setSavingsColor(s.color || '#FFD028');
    setSavingsError('');
    setShowSavingsSheet(true);
  };

  const handleSaveSavings = (e) => {
    e.preventDefault();
    const title = savingsTitle.trim();
    const bal = Number(savingsBalance);
    if (!title) {
      setSavingsError('Please enter a savings title.');
      return;
    }
    if (!Number.isFinite(bal) || bal < 0) {
      setSavingsError('Please enter a valid amount.');
      return;
    }
    if (editingSavingsId) {
      setData((prev) => ({
        ...prev,
        savingsBuckets: prev.savingsBuckets.map((s) =>
          s.id === editingSavingsId ? { ...s, title, balance: bal, color: savingsColor } : s
        ),
      }));
      triggerSnackbar(`Updated "${title}"`);
    } else {
      setData((prev) => ({
        ...prev,
        savingsBuckets: [
          ...prev.savingsBuckets,
          { id: `sav-${Date.now()}`, title, balance: bal, color: savingsColor },
        ],
      }));
      triggerSnackbar(`Added "${title}"`);
    }
    setShowSavingsSheet(false);
  };

  const handleDeleteSavings = (ids) => {
    if (!ids.length) return;
    const prevBuckets = data.savingsBuckets;
    setData((prev) => ({
      ...prev,
      savingsBuckets: prev.savingsBuckets.filter((s) => !ids.includes(s.id)),
    }));
    setSelectedIds([]);
    triggerSnackbar(`Deleted ${ids.length} bucket${ids.length > 1 ? 's' : ''}`, () => {
      setData((prev) => ({ ...prev, savingsBuckets: prevBuckets }));
    });
  };

  const handleDuplicateSavings = (s) => {
    const copy = { ...s, id: `sav-${Date.now()}`, title: `${s.title} (Copy)` };
    setData((prev) => ({ ...prev, savingsBuckets: [...prev.savingsBuckets, copy] }));
    triggerSnackbar(`Duplicated "${s.title}"`);
  };

  // --------------------------------------------------------------------------
  // START DATE & BACKUP HANDLERS
  // --------------------------------------------------------------------------
  const handleSaveStartDate = (iso) => {
    const cleanISO = iso || getTodayISO(data.simulatedDateOffset);
    setData((prev) => ({
      ...prev,
      startDate: cleanISO,
      activeWeekMonday: getMondayOfISO(cleanISO),
    }));
    setShowStartDateSheet(false);
    triggerSnackbar(`Start date set to ${formatShortDate(cleanISO)}`);
  };

  const handleExportJSON = async () => {
    const fileName = `zentra-backup-${getTodayISO(data.simulatedDateOffset)}.json`;
    const jsonStr = JSON.stringify(data, null, 2);

    try {
      const capPlugins = typeof window !== 'undefined' ? window.Capacitor?.Plugins : null;

      // Native Android Capacitor export: write file & open native Android Share/Save sheet
      if (capPlugins?.Filesystem) {
        const cacheFile = await capPlugins.Filesystem.writeFile({
          path: fileName,
          data: jsonStr,
          directory: 'CACHE',
          encoding: 'utf8',
        });

        // Also attempt saving directly into Documents folder as a persistent copy
        capPlugins.Filesystem.writeFile({
          path: fileName,
          data: jsonStr,
          directory: 'DOCUMENTS',
          encoding: 'utf8',
        }).catch(() => {});

        if (capPlugins?.Share?.share && cacheFile?.uri) {
          try {
            await capPlugins.Share.share({
              title: 'ZENTRA JSON Backup',
              text: `ZENTRA backup (${fileName})`,
              url: cacheFile.uri,
              dialogTitle: 'Save or Share ZENTRA Backup',
            });
            triggerSnackbar(`Exported ${fileName}`);
            return;
          } catch (shareErr) {
            // If user dismissed share sheet, still confirm file was saved
            if (String(shareErr?.message || '').toLowerCase().includes('cancel')) {
              triggerSnackbar(`Saved to Documents/${fileName}`);
              return;
            }
          }
        }

        triggerSnackbar(`Saved backup: Documents/${fileName}`);
        return;
      }

      // Standard web browser download
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      triggerSnackbar(`Exported ${fileName}`);
    } catch {
      triggerSnackbar('Failed to export backup');
    }
  };

  const handleImportJSON = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const processText = (rawText) => {
      try {
        const cleaned = String(rawText || '').replace(/^\uFEFF/, '').trim();
        const parsed = JSON.parse(cleaned);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('Invalid JSON');
        }
        const nextData = {
          ...getEmptyState(),
          ...parsed,
          categories:
            Array.isArray(parsed.categories) && parsed.categories.length > 0
              ? parsed.categories
              : DEFAULT_CATEGORIES.map((c) => ({ ...c })),
        };
        setData(nextData);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(nextData));
        } catch {
          // Ignore storage quota errors
        }
        setShowBackupSheet(false);
        setShowSettingsSheet(false);
        triggerSnackbar('Imported backup successfully');
      } catch {
        triggerSnackbar('Invalid backup file — select a ZENTRA .json backup');
      }
    };

    try {
      if (typeof file.text === 'function') {
        const text = await file.text();
        processText(text);
      } else {
        const reader = new FileReader();
        reader.onload = (ev) => processText(ev.target?.result);
        reader.onerror = () => triggerSnackbar('Could not read selected file');
        reader.readAsText(file);
      }
    } catch {
      triggerSnackbar('Could not read selected file');
    } finally {
      e.target.value = '';
    }
  };

  const handleResetAllData = () => {
    setData(getEmptyState());
    setSelectedIds([]);
    setConfirmReset(false);
    setShowBackupSheet(false);
    setShowSettingsSheet(false);
    setWizardStep(0);
    triggerSnackbar('All data reset to ₱0');
  };

  const renderCatIcon = (iconName, className = 'w-5 h-5') => {
    const IconComp = ICON_MAP[iconName] || Tag;
    return <IconComp className={className} />;
  };

  // ==========================================================================
  // RENDER
  // ==========================================================================
  return (
    <div className="min-h-screen w-full bg-[#060303] text-white flex items-center justify-center sm:p-4 font-sans selection:bg-[#FF7A00]/30">
      <style>{`
        .zentra-canvas {
          background:
            radial-gradient(120% 44% at 50% -6%, rgba(215, 36, 20, 0.24) 0%, rgba(120, 18, 12, 0.08) 45%, rgba(14, 8, 8, 0) 75%),
            linear-gradient(180deg, #180A0A 0%, #0E0808 65%, #0A0505 100%);
        }
        .zentra-grad {
          background: linear-gradient(135deg, #FF3B1D 0%, #FF7A00 55%, #FFD028 100%);
        }
        .zentra-card {
          background: rgba(255, 255, 255, 0.045);
          border: 1px solid rgba(255, 160, 120, 0.13);
          box-shadow: inset 0 1px 0 rgba(255, 220, 190, 0.05), 0 8px 24px rgba(0, 0, 0, 0.32);
        }
        .zentra-tap {
          transition: transform 140ms cubic-bezier(0.22, 1.25, 0.36, 1), background-color 140ms ease, border-color 140ms ease;
        }
        .zentra-tap:active {
          transform: scale(0.97);
        }
        .zentra-sheen {
          position: relative;
          overflow: hidden;
        }
        .zentra-sheen::after {
          content: '';
          position: absolute;
          top: -50%;
          left: -70%;
          width: 45%;
          height: 200%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent);
          transform: rotate(24deg);
          transition: left 360ms ease;
          pointer-events: none;
        }
        .zentra-sheen:hover::after,
        .zentra-sheen:active::after {
          left: 135%;
        }
        @keyframes sheetUp {
          0% { opacity: 0; transform: translateY(22px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        .animate-sheet {
          animation: sheetUp 180ms cubic-bezier(0.22, 1.25, 0.36, 1) forwards;
        }
        @keyframes fadeSlide {
          0% { opacity: 0; transform: translateY(8px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        .animate-fade {
          animation: fadeSlide 160ms cubic-bezier(0.22, 1.25, 0.36, 1) forwards;
        }
        @keyframes calcGlow {
          0%, 100% { box-shadow: 0 0 0 0 rgba(255, 208, 40, 0.45), 0 8px 22px rgba(255, 90, 20, 0.38); }
          50% { box-shadow: 0 0 0 6px rgba(255, 208, 40, 0), 0 8px 26px rgba(255, 90, 20, 0.55); }
        }
        .animate-calc-glow {
          animation: calcGlow 2.2s ease-in-out infinite;
        }
        .zentra-safe-top {
          padding-top: max(1rem, env(safe-area-inset-top));
        }
        .zentra-safe-bottom {
          bottom: max(0.75rem, env(safe-area-inset-bottom));
        }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

      {/* Mobile Viewport Container */}
      <div
        ref={phoneFrameRef}
        className="relative w-full sm:max-w-[430px] h-[100dvh] sm:h-[852px] sm:rounded-[38px] overflow-hidden zentra-canvas sm:border sm:border-orange-200/15 sm:shadow-[0_0_60px_rgba(215,36,20,0.22)] flex flex-col"
      >
        {/* ====================================================================
            POST-SETUP STANDBY MESSAGE SCREEN
           ==================================================================== */}
        {data.onboardingCompleted && showPostSetupStandby && (
          <div className="flex-1 flex flex-col items-center justify-between px-6 py-10 text-center animate-fade">
            <span className="text-xs font-black tracking-[0.28em] text-[#FFD028] uppercase">
              ALL SET
            </span>

            <div className="space-y-5 flex flex-col items-center">
              <TigerMascot3D size={160} health="healthy" showCoin />
              <div className="space-y-2.5 max-w-[320px]">
                <h2 className="text-2xl font-black text-white leading-snug">
                  You&apos;re Ready to Roll!
                </h2>
                <p className="text-sm text-white/70 leading-relaxed">
                  You can now close this app and we&apos;ll notify you first thing in the morning
                  once the day you set it up starts.
                </p>
              </div>

              <div className="zentra-card rounded-2xl p-3.5 w-full max-w-[300px] grid grid-cols-2 gap-3 text-left">
                <div>
                  <p className="text-[10px] font-bold uppercase text-white/45">Start Date</p>
                  <p className="text-xs font-black text-white mt-0.5">
                    {formatWeekdayShortDate(data.startDate)}
                  </p>
                </div>
                <div className="border-l border-white/10 pl-3">
                  <p className="text-[10px] font-bold uppercase text-white/45">Morning Alert</p>
                  <p className="text-xs font-black text-[#FFD028] mt-0.5">
                    {formatTime12h(data.morningNotifTime || '08:00')}
                  </p>
                </div>
              </div>
            </div>

            <div className="w-full space-y-2.5 pb-4">
              <button
                type="button"
                onClick={() => startNextDaySimulation(1, simDelaySec)}
                className="w-full py-4 rounded-2xl zentra-grad zentra-tap zentra-sheen text-[#1A0804] font-black text-sm flex items-center justify-center gap-2 shadow-[0_12px_28px_rgba(255,90,20,0.4)] cursor-pointer"
              >
                <Power className="w-4 h-4 stroke-[2.8]" />
                Close App &amp; Wait for Morning
              </button>
              <button
                type="button"
                onClick={() => setShowPostSetupStandby(false)}
                className="w-full py-3 rounded-xl bg-white/[0.06] text-xs font-bold text-white/80 hover:text-white zentra-tap cursor-pointer"
              >
                Go to Dashboard
              </button>
            </div>
          </div>
        )}

        {/* ====================================================================
            BRANCH A: ONBOARDING SPLASH & 4-STEP GUIDED SETUP WIZARD
           ==================================================================== */}
        {!data.onboardingCompleted ? (
          wizardStep === 0 ? (
            /* WELCOME SPLASH */
            <div className="flex-1 flex flex-col items-center justify-between px-6 py-10 text-center animate-fade">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black tracking-[0.28em] text-[#FFD028] uppercase">
                  ZENTRA FINANCE
                </span>
              </div>

              <div className="space-y-5 flex flex-col items-center">
                <div className="relative">
                  <TigerMascot3D size={184} health="healthy" showCoin />
                </div>
                <div className="space-y-2 max-w-[300px]">
                  <h1 className="text-3xl font-black tracking-tight text-white">
                    Master Every Peso.
                  </h1>
                  <p className="text-sm text-white/60 leading-relaxed">
                    Set your wallets, daily or weekly category allowances, monthly bills, and
                    savings in 4 quick steps.
                  </p>
                </div>
              </div>

              <div className="w-full space-y-2.5 pb-4">
                <button
                  type="button"
                  onClick={() => setWizardStep(1)}
                  className="w-full py-4 rounded-2xl zentra-grad zentra-tap zentra-sheen text-[#1A0804] font-black text-base tracking-wide shadow-[0_12px_28px_rgba(255,90,20,0.4)] cursor-pointer"
                >
                  Start Fresh Setup
                </button>
                <button
                  type="button"
                  onClick={finishOnboarding}
                  className="w-full py-3 rounded-xl text-xs font-bold text-white/50 hover:text-white zentra-tap cursor-pointer"
                >
                  Skip setup & go straight to app
                </button>
              </div>
            </div>
          ) : (
            /* 4-STEP GUIDED WIZARD */
            <div className="flex-1 flex flex-col overflow-hidden">
              {/* Wizard Top Progress Bar */}
              <header className="px-4 pt-4 pb-3 border-b border-white/[0.07] space-y-3 shrink-0">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setWizardStep((s) => Math.max(0, s - 1))}
                    className="h-10 px-2.5 rounded-xl bg-white/[0.05] hover:bg-white/10 flex items-center gap-1 text-xs font-bold text-white/75 zentra-tap cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Back
                  </button>
                  <span className="text-xs font-black tracking-wider uppercase text-[#FFD028]">
                    Step {wizardStep} of 4
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      wizardStep < 4 ? setWizardStep((s) => s + 1) : finishOnboarding()
                    }
                    className="h-10 px-3 rounded-xl text-xs font-bold text-white/55 hover:text-white zentra-tap cursor-pointer"
                  >
                    Skip
                  </button>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full zentra-grad rounded-full transition-all duration-200"
                    style={{ width: `${(wizardStep / 4) * 100}%` }}
                  />
                </div>
              </header>

              {/* Wizard Scrollable Body */}
              <div className="flex-1 overflow-y-auto no-scrollbar px-5 py-5 pb-28 space-y-5">
                {/* STEP 1: CURRENT MONEY RIGHT NOW (WALLETS) */}
                {wizardStep === 1 && (
                  <div className="space-y-4 animate-fade">
                    <div>
                      <h2 className="text-xl font-black text-white">
                        How much money do you have right now?
                      </h2>
                      <p className="text-xs text-white/55 mt-1 leading-relaxed">
                        Include your banks, e-wallets, and cash—even money you plan to save.
                      </p>
                    </div>

                    {/* Live Total Pill */}
                    <div className="zentra-card rounded-2xl p-3.5 flex items-center justify-between">
                      <span className="text-xs font-bold text-white/60">Total Current Money</span>
                      <AnimatedNumber
                        value={financials.totalCurrentMoney}
                        className="text-xl font-black text-[#FFD028]"
                      />
                    </div>

                    {/* Quick-fill Title Chips */}
                    <div className="flex flex-wrap gap-1.5">
                      {WALLET_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setWizWalletTitle(preset)}
                          className={`px-3 py-1.5 rounded-full text-xs font-bold border zentra-tap cursor-pointer ${
                            wizWalletTitle === preset
                              ? 'zentra-grad text-[#1A0804] border-transparent'
                              : 'bg-white/[0.05] border-white/10 text-white/75'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>

                    {/* Add/Edit Wallet Form */}
                    <form onSubmit={handleWizAddWallet} className="zentra-card rounded-2xl p-3.5 space-y-3">
                      <input
                        type="text"
                        placeholder="Account title (e.g., BPI, GCash, Cash)"
                        value={wizWalletTitle}
                        onChange={(e) => setWizWalletTitle(e.target.value)}
                        className="w-full bg-black/50 border border-white/15 focus:border-[#FFD028] rounded-xl px-3.5 py-2.5 text-sm font-semibold text-white placeholder:text-white/35 outline-none"
                      />
                      <div className="flex items-center gap-2">
                        <div className="flex-1 flex items-center bg-black/50 border border-white/15 focus-within:border-[#FFD028] rounded-xl px-3.5 py-2.5">
                          <span className="text-sm font-black text-[#FFD028] mr-2">₱</span>
                          <input
                            type="number"
                            inputMode="decimal"
                            min="0"
                            placeholder="Current balance"
                            value={wizWalletBal}
                            onChange={(e) => setWizWalletBal(e.target.value)}
                            className="w-full bg-transparent text-sm font-black tabular-nums text-white outline-none placeholder:text-white/35"
                          />
                        </div>
                        <button
                          type="submit"
                          className="h-11 px-4 rounded-xl zentra-grad text-[#1A0804] font-black text-xs zentra-tap cursor-pointer shrink-0"
                        >
                          {wizWalletEditId ? 'Update' : 'Add'}
                        </button>
                      </div>
                    </form>

                    {/* Added Wallets List */}
                    {data.wallets.length > 0 && (
                      <div className="space-y-2">
                        {data.wallets.map((w) => (
                          <div
                            key={w.id}
                            className="zentra-card rounded-2xl p-3 flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0"
                                style={{ backgroundColor: `${w.color}22`, color: w.color }}
                              >
                                <Wallet className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-white truncate">{w.title}</p>
                                <p className="text-xs font-black text-[#FFD028] tabular-nums">
                                  {formatPHP(w.balance)}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setWizWalletEditId(w.id);
                                  setWizWalletTitle(w.title);
                                  setWizWalletBal(String(w.balance));
                                }}
                                className="h-9 w-9 rounded-lg bg-white/[0.06] flex items-center justify-center text-white/70 zentra-tap cursor-pointer"
                                aria-label="Edit account"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setData((prev) => ({
                                    ...prev,
                                    wallets: prev.wallets.filter((x) => x.id !== w.id),
                                  }))
                                }
                                className="h-9 w-9 rounded-lg bg-[#FF3B1D]/15 flex items-center justify-center text-[#FF6B5B] zentra-tap cursor-pointer"
                                aria-label="Delete account"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* STEP 2: ALLOWANCE CADENCE & CATEGORY ENVELOPES */}
                {wizardStep === 2 && (
                  <div className="space-y-4 animate-fade">
                    <div>
                      <h2 className="text-xl font-black text-white">
                        Do you budget Daily or Weekly?
                      </h2>
                      <p className="text-xs text-white/55 mt-1">
                        Set an allowance per category. You can switch cadence anytime.
                      </p>
                    </div>

                    {/* Prominent Cadence Toggle */}
                    <div className="grid grid-cols-2 p-1 rounded-2xl bg-black/50 border border-white/10">
                      {[
                        { id: 'daily', label: 'Daily Allowance' },
                        { id: 'weekly', label: 'Weekly Allowance' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => requestCadenceChange(opt.id)}
                          className={`py-3 rounded-xl text-xs font-black zentra-tap cursor-pointer ${
                            data.cadence === opt.id
                              ? 'zentra-grad text-[#1A0804]'
                              : 'text-white/60'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {/* Compact Start Date Selector */}
                    <div className="zentra-card rounded-2xl p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-white/55">
                          Start Date
                        </span>
                        {financials.isSetupMode && (
                          <span className="px-2 py-0.5 rounded-full bg-[#FFD028]/15 text-[#FFD028] text-[10px] font-black">
                            Setup Mode
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setData((prev) => ({
                              ...prev,
                              startDate: getTodayISO(),
                              activeWeekMonday: getMondayOfISO(getTodayISO()),
                            }))
                          }
                          className={`py-2 px-2 rounded-xl text-[11px] font-bold border zentra-tap cursor-pointer ${
                            data.startDate === getTodayISO()
                              ? 'zentra-grad text-[#1A0804] border-transparent'
                              : 'bg-white/[0.05] border-white/10 text-white/75'
                          }`}
                        >
                          Today ({formatWeekdayShortDate(getTodayISO())})
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const mon = getNextMondayISO();
                            setData((prev) => ({
                              ...prev,
                              startDate: mon,
                              activeWeekMonday: getMondayOfISO(mon),
                            }));
                          }}
                          className={`py-2 px-2 rounded-xl text-[11px] font-bold border zentra-tap cursor-pointer ${
                            data.startDate === getNextMondayISO()
                              ? 'zentra-grad text-[#1A0804] border-transparent'
                              : 'bg-white/[0.05] border-white/10 text-white/75'
                          }`}
                        >
                          Next Mon ({formatShortDate(getNextMondayISO())})
                        </button>
                      </div>
                      <input
                        type="date"
                        value={data.startDate}
                        onChange={(e) => {
                          const val = e.target.value || getTodayISO();
                          setData((prev) => ({
                            ...prev,
                            startDate: val,
                            activeWeekMonday: getMondayOfISO(val),
                          }));
                        }}
                        className="w-full bg-black/50 border border-white/12 rounded-xl px-3 py-2 text-xs font-bold text-white outline-none [color-scheme:dark]"
                      />
                      <div className="flex items-center justify-between pt-1.5 border-t border-white/[0.07]">
                        <span className="text-[11px] font-bold text-white/60 flex items-center gap-1.5">
                          <Bell className="w-3.5 h-3.5 text-[#FFD028]" />
                          Morning Notification
                        </span>
                        <input
                          type="time"
                          value={data.morningNotifTime || '08:00'}
                          onChange={(e) =>
                            setData((prev) => ({
                              ...prev,
                              morningNotifTime: e.target.value || '08:00',
                            }))
                          }
                          className="bg-black/50 border border-white/12 rounded-lg px-2.5 py-1 text-xs font-bold text-[#FFD028] outline-none [color-scheme:dark]"
                        />
                      </div>
                    </div>

                    {/* Live Total Summary */}
                    <div className="zentra-card rounded-2xl p-3.5 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-white/60">
                          Total {data.cadence === 'daily' ? 'Daily' : 'Weekly'} Allowance
                        </p>
                        <p className="text-[11px] text-white/40 tabular-nums">
                          {data.cadence === 'daily'
                            ? `≈ ${formatPHP(financials.totalAllowance * 7)} / week`
                            : `≈ ${formatPHP(Math.round(financials.totalAllowance / 7))} / day`}
                        </p>
                      </div>
                      <AnimatedNumber
                        value={financials.totalAllowance}
                        className="text-xl font-black text-[#FFD028]"
                      />
                    </div>

                    {/* Per-Category Allowance Inputs */}
                    <div className="space-y-2">
                      {data.categories.map((cat) => (
                        <div
                          key={cat.id}
                          className="zentra-card rounded-2xl p-2.5 flex items-center gap-2.5"
                        >
                          <div
                            className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0"
                            style={{ backgroundColor: `${cat.color}22`, color: cat.color }}
                          >
                            {renderCatIcon(cat.icon, 'w-4 h-4')}
                          </div>
                          <span className="text-xs font-bold text-white flex-1 truncate">
                            {cat.name}
                          </span>
                          <div className="w-28 flex items-center bg-black/50 border border-white/12 focus-within:border-[#FFD028] rounded-xl px-2.5 py-2">
                            <span className="text-xs font-black text-[#FFD028] mr-1">₱</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              min="0"
                              placeholder="0"
                              value={cat.allowance === 0 ? '' : cat.allowance}
                              onChange={(e) =>
                                handleUpdateCategoryAllowance(cat.id, e.target.value)
                              }
                              className="w-full bg-transparent text-xs font-black tabular-nums text-white outline-none"
                            />
                          </div>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={openAddCustomCategory}
                        className="w-full py-3 rounded-2xl bg-white/[0.05] hover:bg-white/10 border border-dashed border-orange-200/25 text-xs font-extrabold text-[#FFD028] flex items-center justify-center gap-1.5 zentra-tap cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        Add Custom Category
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 3: MONTHLY BILLS & LOANS */}
                {wizardStep === 3 && (
                  <div className="space-y-4 animate-fade">
                    <div>
                      <h2 className="text-xl font-black text-white">
                        Add your monthly bills &amp; loans
                      </h2>
                      <p className="text-xs text-white/55 mt-1">
                        Optional — ZENTRA automatically reserves their share from your budget.
                      </p>
                    </div>

                    {/* Live Smart Reserve Preview */}
                    <div className="zentra-card rounded-2xl p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-white/60">Monthly Total</span>
                        <span className="font-black text-white tabular-nums">
                          {formatPHP(financials.totalMonthlyBills)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-white/60">
                          Smart {financials.isDaily ? 'Daily' : 'Weekly'} Reserve
                        </span>
                        <span className="font-black text-[#FFD028] tabular-nums">
                          {formatPHP(financials.activeBillReserve)}/
                          {financials.isDaily ? 'day' : 'wk'}
                        </span>
                      </div>
                      {financials.isStartingPartialMonth && (
                        <p className="text-[10px] text-white/45 pt-1 border-t border-white/[0.07]">
                          Bills due before day {parseISODate(financials.startISO).getDate()} auto-tag
                          as Next Cycle.
                        </p>
                      )}
                    </div>

                    {/* Add Bill/Loan Form */}
                    <form onSubmit={handleWizAddBill} className="zentra-card rounded-2xl p-3.5 space-y-3">
                      <div className="grid grid-cols-2 p-1 rounded-xl bg-black/50 border border-white/[0.07]">
                        {[
                          { id: 'bill', label: 'Bill' },
                          { id: 'loan', label: 'Loan' },
                        ].map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setWizBillType(t.id)}
                            className={`py-2 rounded-lg text-xs font-extrabold zentra-tap cursor-pointer ${
                              wizBillType === t.id ? 'zentra-grad text-[#1A0804]' : 'text-white/60'
                            }`}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>

                      <input
                        type="text"
                        placeholder="Title (e.g., Rent, WiFi, Phone Loan)"
                        value={wizBillName}
                        onChange={(e) => setWizBillName(e.target.value)}
                        className="w-full bg-black/50 border border-white/15 focus:border-[#FFD028] rounded-xl px-3.5 py-2.5 text-sm font-semibold text-white placeholder:text-white/35 outline-none"
                      />

                      <div className="grid grid-cols-2 gap-2">
                        <div className="flex items-center bg-black/50 border border-white/15 rounded-xl px-3 py-2.5">
                          <span className="text-xs font-black text-[#FFD028] mr-1.5">₱</span>
                          <input
                            type="number"
                            inputMode="decimal"
                            min="0"
                            placeholder="Monthly"
                            value={wizBillAmt}
                            onChange={(e) => setWizBillAmt(e.target.value)}
                            className="w-full bg-transparent text-xs font-black tabular-nums text-white outline-none"
                          />
                        </div>
                        <input
                          type="number"
                          min="1"
                          max="31"
                          placeholder="Due Day (1–31)"
                          value={wizBillDue}
                          onChange={(e) => setWizBillDue(e.target.value)}
                          className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2.5 text-xs font-bold tabular-nums text-white outline-none"
                        />
                      </div>

                      {wizBillType === 'loan' && (
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            min="1"
                            placeholder="Months Left (opt.)"
                            value={wizBillMonths}
                            onChange={(e) => setWizBillMonths(e.target.value)}
                            className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                          />
                          <input
                            type="number"
                            min="0"
                            placeholder="Rem. Balance ₱"
                            value={wizBillRem}
                            onChange={(e) => setWizBillRem(e.target.value)}
                            className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none"
                          />
                        </div>
                      )}

                      <button
                        type="submit"
                        className="w-full py-2.5 rounded-xl zentra-grad text-[#1A0804] font-black text-xs zentra-tap cursor-pointer"
                      >
                        + Add {wizBillType === 'loan' ? 'Loan' : 'Bill'}
                      </button>
                    </form>

                    {/* Added Bills Preview */}
                    {financials.enrichedBills.length > 0 && (
                      <div className="space-y-2">
                        {financials.enrichedBills.map((b) => (
                          <div
                            key={b.id}
                            className="zentra-card rounded-2xl p-3 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="text-sm font-bold text-white truncate">{b.name}</p>
                                {b.isNextCycle && (
                                  <span className="px-1.5 py-0.5 rounded bg-white/10 text-white/70 text-[10px] font-bold">
                                    {b.nextCycleLabel}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-white/50 tabular-nums">
                                {formatPHP(b.monthlyAmount)}/mo · Due {getOrdinal(b.dueDay)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setData((prev) => ({
                                  ...prev,
                                  bills: prev.bills.filter((x) => x.id !== b.id),
                                }))
                              }
                              className="h-9 w-9 rounded-lg bg-[#FF3B1D]/15 flex items-center justify-center text-[#FF6B5B] zentra-tap cursor-pointer shrink-0"
                              aria-label="Delete bill"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* STEP 4: ACTUAL SAVINGS RIGHT NOW (SKIPPABLE) */}
                {wizardStep === 4 && (
                  <div className="space-y-4 animate-fade">
                    <div>
                      <h2 className="text-xl font-black text-white">
                        How much of your money is actual savings?
                      </h2>
                      <p className="text-xs text-white/55 mt-1 leading-relaxed">
                        Separate your untouchable savings into custom buckets so you see your real
                        liquid cash.
                      </p>
                    </div>

                    {/* Live Savings vs Liquid Cash Pill */}
                    <div className="zentra-card rounded-2xl p-3.5 grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                          Total Savings
                        </p>
                        <AnimatedNumber
                          value={financials.totalSavings}
                          className="text-lg font-black text-[#FFD028]"
                        />
                      </div>
                      <div className="border-l border-white/10 pl-3">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                          Liquid Cash
                        </p>
                        <AnimatedNumber
                          value={financials.netLiquidCash}
                          className={`text-lg font-black ${
                            financials.netLiquidCash < 0 ? 'text-[#FF4D3D]' : 'text-[#34D399]'
                          }`}
                        />
                      </div>
                    </div>

                    {/* Quick-fill Savings Chips */}
                    <div className="flex flex-wrap gap-1.5">
                      {SAVINGS_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setWizSavTitle(preset)}
                          className={`px-3 py-1.5 rounded-full text-xs font-bold border zentra-tap cursor-pointer ${
                            wizSavTitle === preset
                              ? 'zentra-grad text-[#1A0804] border-transparent'
                              : 'bg-white/[0.05] border-white/10 text-white/75'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>

                    {/* Add/Edit Savings Form */}
                    <form onSubmit={handleWizAddSavings} className="zentra-card rounded-2xl p-3.5 space-y-3">
                      <input
                        type="text"
                        placeholder="Savings title (e.g., Emergency Fund)"
                        value={wizSavTitle}
                        onChange={(e) => setWizSavTitle(e.target.value)}
                        className="w-full bg-black/50 border border-white/15 focus:border-[#FFD028] rounded-xl px-3.5 py-2.5 text-sm font-semibold text-white placeholder:text-white/35 outline-none"
                      />
                      <div className="flex items-center gap-2">
                        <div className="flex-1 flex items-center bg-black/50 border border-white/15 focus-within:border-[#FFD028] rounded-xl px-3.5 py-2.5">
                          <span className="text-sm font-black text-[#FFD028] mr-2">₱</span>
                          <input
                            type="number"
                            inputMode="decimal"
                            min="0"
                            placeholder="Amount saved"
                            value={wizSavBal}
                            onChange={(e) => setWizSavBal(e.target.value)}
                            className="w-full bg-transparent text-sm font-black tabular-nums text-white outline-none placeholder:text-white/35"
                          />
                        </div>
                        <button
                          type="submit"
                          className="h-11 px-4 rounded-xl zentra-grad text-[#1A0804] font-black text-xs zentra-tap cursor-pointer shrink-0"
                        >
                          {wizSavEditId ? 'Update' : 'Add'}
                        </button>
                      </div>
                    </form>

                    {/* Added Savings Buckets */}
                    {data.savingsBuckets.length > 0 && (
                      <div className="space-y-2">
                        {data.savingsBuckets.map((s) => (
                          <div
                            key={s.id}
                            className="zentra-card rounded-2xl p-3 flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0"
                                style={{ backgroundColor: `${s.color}22`, color: s.color }}
                              >
                                <PiggyBank className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-white truncate">{s.title}</p>
                                <p className="text-xs font-black text-[#FFD028] tabular-nums">
                                  {formatPHP(s.balance)}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setWizSavEditId(s.id);
                                  setWizSavTitle(s.title);
                                  setWizSavBal(String(s.balance));
                                }}
                                className="h-9 w-9 rounded-lg bg-white/[0.06] flex items-center justify-center text-white/70 zentra-tap cursor-pointer"
                                aria-label="Edit bucket"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setData((prev) => ({
                                    ...prev,
                                    savingsBuckets: prev.savingsBuckets.filter((x) => x.id !== s.id),
                                  }))
                                }
                                className="h-9 w-9 rounded-lg bg-[#FF3B1D]/15 flex items-center justify-center text-[#FF6B5B] zentra-tap cursor-pointer"
                                aria-label="Delete bucket"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Wizard Bottom CTA Bar */}
              <div className="px-5 py-4 border-t border-white/[0.07] bg-[#140808] shrink-0 flex items-center gap-2">
                {wizardStep === 4 ? (
                  <>
                    <button
                      type="button"
                      onClick={finishOnboarding}
                      className="px-4 py-3.5 rounded-xl bg-white/[0.07] text-xs font-bold text-white/75 zentra-tap cursor-pointer shrink-0"
                    >
                      Skip for now
                    </button>
                    <button
                      type="button"
                      onClick={finishOnboarding}
                      className="flex-1 py-3.5 rounded-xl zentra-grad zentra-tap zentra-sheen text-[#1A0804] font-black text-sm cursor-pointer"
                    >
                      Finish Setup
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setWizardStep((s) => s + 1)}
                    className="w-full py-3.5 rounded-xl zentra-grad zentra-tap zentra-sheen text-[#1A0804] font-black text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    Continue
                    <ChevronRight className="w-4 h-4 stroke-[3]" />
                  </button>
                )}
              </div>
            </div>
          )
        ) : !showPostSetupStandby ? (
          /* ==================================================================
             BRANCH B: MAIN ZENTRA APP (4 CLEAN TABS + MD3 UX)
             ================================================================== */
          <>
            {/* TOP BAR: NORMAL HEADER OR CONTEXTUAL MULTI-SELECT BAR */}
            {isSelecting ? (
              <header className="px-3 pt-4 pb-3 bg-[#220E0A] border-b border-orange-400/25 flex items-center justify-between shrink-0 z-30 animate-fade">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="h-11 w-11 rounded-xl flex items-center justify-center text-white/80 hover:bg-white/10 zentra-tap cursor-pointer"
                    aria-label="Clear selection"
                  >
                    <X className="w-5 h-5" />
                  </button>
                  <span className="text-sm font-black text-white tabular-nums pl-1">
                    {selectedIds.length} selected
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={toggleSelectAll}
                    className="h-11 px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-bold text-[#FFD028] hover:bg-white/10 zentra-tap cursor-pointer"
                  >
                    {allVisibleSelected ? (
                      <CheckSquare className="w-4 h-4" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                    <span>{allVisibleSelected ? 'Clear' : 'All'}</span>
                  </button>

                  {activeTab === 'bills' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleSetBillsPaidStatus(selectedIds, true)}
                        className="h-11 px-2 rounded-xl flex items-center gap-1 text-xs font-bold text-[#34D399] hover:bg-[#34D399]/15 zentra-tap cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Paid</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetBillsPaidStatus(selectedIds, false)}
                        className="h-11 px-2 rounded-xl flex items-center gap-1 text-xs font-bold text-white/75 hover:bg-white/10 zentra-tap cursor-pointer"
                      >
                        <Circle className="w-4 h-4" />
                        <span>Unpaid</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (activeTab === 'home') handleDeleteExpenses(selectedIds);
                      else if (activeTab === 'bills') handleDeleteBills(selectedIds);
                      else if (activeTab === 'money') {
                        if (moneySubTab === 'wallets') handleDeleteWallets(selectedIds);
                        else handleDeleteSavings(selectedIds);
                      }
                    }}
                    className="h-11 w-11 rounded-xl flex items-center justify-center text-[#FF5B4D] hover:bg-[#FF5B4D]/15 zentra-tap cursor-pointer"
                    aria-label="Delete selected"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </header>
            ) : (
              <header className="px-4 zentra-safe-top pb-2.5 flex items-center justify-between shrink-0 z-20">
                <div className="flex items-center gap-2">
                  <div
                    className={`h-10 w-10 rounded-xl bg-[#210D0A] border flex items-center justify-center overflow-hidden shrink-0 ${
                      financials.health === 'over'
                        ? 'border-[#FF3B1D]/70'
                        : financials.health === 'caution'
                        ? 'border-[#FF9500]/60'
                        : 'border-[#FFD028]/35'
                    }`}
                  >
                    <TigerMascot3D size={38} health={financials.health} />
                  </div>
                  <span className="text-base font-black tracking-wider text-white">ZENTRA</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setStartDateDraft(data.startDate);
                      setShowStartDateSheet(true);
                    }}
                    className="h-10 px-2.5 rounded-full bg-white/[0.06] hover:bg-white/[0.11] border border-orange-200/20 flex items-center gap-1.5 zentra-tap cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5 text-[#FFD028] shrink-0" />
                    <span className="text-[11px] font-extrabold text-white whitespace-nowrap">
                      {financials.isSetupMode
                        ? `Starts ${formatShortDate(financials.startISO)}`
                        : formatWeekRange(financials.activeMonday)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openAddExpense()}
                    className="h-10 w-10 rounded-full zentra-grad flex items-center justify-center text-[#1A0804] zentra-tap cursor-pointer shadow-[0_4px_14px_rgba(255,90,20,0.35)]"
                    aria-label="Quick log expense"
                  >
                    <Plus className="w-5 h-5 stroke-[3]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setConfirmReset(false);
                      setShowSettingsSheet(true);
                    }}
                    className="h-10 w-10 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 flex items-center justify-center text-white/70 zentra-tap cursor-pointer"
                    aria-label="Settings"
                  >
                    <Settings className="w-4 h-4" />
                  </button>
                </div>
              </header>
            )}

            {/* MAIN SCROLLABLE CONTENT */}
            <main className="flex-1 overflow-y-auto no-scrollbar px-4 pb-36 pt-1.5 space-y-4">
              {/* ==============================================================
                  TAB 1: HOME
                 ============================================================== */}
              {activeTab === 'home' && (
                <div className="space-y-4 animate-fade">
                  {financials.isSetupMode && (
                    <button
                      type="button"
                      onClick={() => {
                        setStartDateDraft(data.startDate);
                        setShowStartDateSheet(true);
                      }}
                      className="w-full py-2 px-3.5 rounded-full bg-[#FFD028]/15 border border-[#FFD028]/35 flex items-center justify-center gap-2 text-xs font-extrabold text-[#FFD028] zentra-tap cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Setup Mode · Active {formatWeekdayShortDate(financials.startISO)}
                      </span>
                    </button>
                  )}

                  {/* HERO BUDGET CARD */}
                  <section className="zentra-card rounded-2xl p-4 space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-widest text-white/50">
                          {financials.isDaily ? "Today's Spendable Budget" : "This Week's Spendable"}
                        </p>
                        <AnimatedNumber
                          value={financials.realSpendableBudget}
                          className={`text-4xl font-black tracking-tight mt-0.5 block ${
                            financials.isOverBudget ? 'text-[#FF4D3D]' : 'text-white'
                          }`}
                        />
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-white/[0.07] border border-white/10 text-[10px] font-black uppercase tracking-wider text-[#FFD028]">
                        {financials.isDaily ? 'Daily' : 'Weekly'}
                      </span>
                    </div>

                    {financials.isOverBudget && (
                      <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#FF3B1D]/15 border border-[#FF3B1D]/40 text-xs font-bold text-[#FF8A7A]">
                        <AlertTriangle className="w-4 h-4 shrink-0 text-[#FF3B1D]" />
                        <span>
                          Over budget by {formatPHP(Math.abs(financials.realSpendableBudget))}
                        </span>
                      </div>
                    )}

                    {/* Clamped Progress Bar */}
                    <div className="space-y-1.5">
                      <div className="h-2 w-full rounded-full bg-black/50 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-200 ${
                            financials.isOverBudget ? 'bg-[#FF3B1D]' : 'zentra-grad'
                          }`}
                          style={{ width: `${financials.spentPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-white/50 tabular-nums">
                        <span>Spent: {formatPHP(financials.totalSpent)}</span>
                        <span>Allowance: {formatPHP(financials.totalAllowance)}</span>
                      </div>
                    </div>

                    {/* Smart Bills Reserve & Money/Savings Snapshot Strip */}
                    <div className="pt-2.5 border-t border-white/[0.07] grid grid-cols-3 gap-2 text-center">
                      <div>
                        <p className="text-[10px] text-white/45">Bills Reserve</p>
                        <p className="text-xs font-black text-[#FFB366] tabular-nums">
                          {formatPHP(financials.activeBillReserve)}
                        </p>
                      </div>
                      <div className="border-x border-white/[0.07]">
                        <p className="text-[10px] text-white/45">Total Money</p>
                        <p className="text-xs font-black text-white tabular-nums">
                          {formatPHP(financials.totalCurrentMoney)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-white/45">Savings</p>
                        <p className="text-xs font-black text-[#34D399] tabular-nums">
                          {formatPHP(financials.totalSavings)}
                        </p>
                      </div>
                    </div>
                  </section>

                  {/* CATEGORY ENVELOPES GRID */}
                  <section className="space-y-2.5">
                    <div className="flex items-center justify-between px-0.5">
                      <h2 className="text-xs font-extrabold uppercase tracking-widest text-white/55">
                        {financials.isDaily ? 'Daily Envelopes' : 'Weekly Envelopes'}
                      </h2>
                      <button
                        type="button"
                        onClick={() => switchTab('allowances')}
                        className="text-[11px] font-bold text-[#FFD028] flex items-center gap-1 cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3 h-3" />
                        Edit
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      {financials.categoryStats.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setEnvelopeChoice(cat)}
                          className="zentra-card rounded-xl px-2.5 py-2 text-left space-y-1.5 hover:bg-white/[0.07] zentra-tap cursor-pointer"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <div
                              className="h-6 w-6 rounded-md flex items-center justify-center shrink-0"
                              style={{ backgroundColor: `${cat.color}22`, color: cat.color }}
                            >
                              {renderCatIcon(cat.icon, 'w-3.5 h-3.5')}
                            </div>
                            <p className="text-xs font-bold text-white truncate">{cat.name}</p>
                          </div>
                          <p
                            className={`text-[11px] tabular-nums ${
                              cat.isOver ? 'text-[#FF4D3D] font-bold' : 'text-white/55'
                            }`}
                          >
                            {formatPHP(cat.spent)} / {formatPHP(cat.allowance)}
                          </p>
                          <div className="h-1 w-full rounded-full bg-black/50 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-200"
                              style={{
                                width: `${cat.pct}%`,
                                backgroundColor: cat.isOver ? '#FF3B1D' : cat.color,
                              }}
                            />
                          </div>
                        </button>
                      ))}
                    </div>
                  </section>

                  {/* RECAP & LOAN FREEDOM ENTRY CARD */}
                  <button
                    type="button"
                    onClick={() => setShowRecapModal(true)}
                    className="w-full zentra-card rounded-2xl p-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.07] zentra-tap cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-10 w-10 rounded-xl bg-[#FFD028]/15 border border-[#FFD028]/30 flex items-center justify-center text-[#FFD028] shrink-0">
                        <TrendingUp className="w-5 h-5" />
                      </div>
                      <div className="text-left min-w-0">
                        <p className="text-xs font-black text-white truncate">
                          Daily Recap &amp; Loan Freedom
                        </p>
                        <p className="text-[11px] text-white/50 truncate">
                          Savings graph &amp; debt endurance tracker
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-white/50 shrink-0" />
                  </button>

                  {/* EXPENSE CATEGORY FILTER PILLS */}
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    <button
                      type="button"
                      onClick={() => {
                        setExpenseFilter('all');
                        setSelectedIds([]);
                      }}
                      className={`px-3.5 py-2 rounded-full text-xs font-bold zentra-tap cursor-pointer shrink-0 ${
                        expenseFilter === 'all'
                          ? 'zentra-grad text-[#1A0804]'
                          : 'bg-white/[0.05] text-white/65 border border-white/[0.08]'
                      }`}
                    >
                      All
                    </button>
                    {data.categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setExpenseFilter(cat.id);
                          setSelectedIds([]);
                        }}
                        className={`px-3.5 py-2 rounded-full text-xs font-bold zentra-tap cursor-pointer shrink-0 ${
                          expenseFilter === cat.id
                            ? 'zentra-grad text-[#1A0804]'
                            : 'bg-white/[0.05] text-white/65 border border-white/[0.08]'
                        }`}
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>

                  {/* DATE-GROUPED EXPENSES LIST */}
                  {groupedExpenses.length === 0 ? (
                    <div className="zentra-card rounded-2xl py-9 px-6 text-center space-y-1">
                      <p className="text-sm font-bold text-white/70">No expenses logged yet</p>
                      <p className="text-xs text-white/40">
                        Tap any envelope or the + button to record spending.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {groupedExpenses.map(([dateKey, items]) => (
                        <div key={dateKey} className="space-y-2">
                          <p className="text-[11px] font-bold uppercase tracking-widest text-white/45 px-1">
                            {formatGroupDate(dateKey)}
                          </p>
                          <div className="space-y-2">
                            {items.map((item) => {
                              const selected = selectedIds.includes(item.id);
                              const cat = categoryMap[item.categoryId] || {
                                name: 'Expense',
                                icon: 'Tag',
                                color: '#FF7A00',
                              };
                              const wallet = item.walletId ? walletMap[item.walletId] : null;
                              return (
                                <div
                                  key={item.id}
                                  onClick={() =>
                                    isSelecting ? toggleSelectId(item.id) : openEditExpense(item)
                                  }
                                  className={`zentra-card rounded-2xl p-2.5 flex items-center gap-2.5 zentra-tap cursor-pointer ${
                                    selected
                                      ? '!border-[#FF7A00] !bg-[#FF7A00]/12'
                                      : 'hover:bg-white/[0.07]'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleSelectId(item.id);
                                    }}
                                    className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 zentra-tap cursor-pointer ${
                                      selected ? 'zentra-grad text-[#1A0804]' : ''
                                    }`}
                                    style={
                                      selected
                                        ? undefined
                                        : { backgroundColor: `${cat.color}22`, color: cat.color }
                                    }
                                    aria-label={selected ? 'Deselect expense' : 'Select expense'}
                                  >
                                    {selected ? (
                                      <Check className="w-5 h-5 stroke-[3]" />
                                    ) : (
                                      renderCatIcon(cat.icon, 'w-5 h-5')
                                    )}
                                  </button>

                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-bold text-white truncate">
                                      {item.note || cat.name}
                                    </p>
                                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                      <span className="text-[11px] font-semibold text-[#FFB366] truncate">
                                        {cat.name}
                                        {item.tripMode ? ` · ${item.tripMode}` : ''}
                                      </span>
                                      {wallet && (
                                        <span className="text-[10px] text-white/45 truncate">
                                          · {wallet.title}
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0">
                                    <span className="text-sm font-black tabular-nums text-white pr-1">
                                      -{formatPHP(item.amount)}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setActionTarget({ domain: 'expense', item });
                                      }}
                                      className="h-11 w-11 rounded-xl flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 zentra-tap cursor-pointer"
                                      aria-label="More options"
                                    >
                                      <MoreVertical className="w-5 h-5" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ==============================================================
                  TAB 2: ALLOWANCES (DAILY/WEEKLY ENVELOPES)
                 ============================================================== */}
              {activeTab === 'allowances' && (
                <div className="space-y-4 animate-fade">
                  {/* Cadence Toggle */}
                  <div className="grid grid-cols-2 p-1 rounded-2xl bg-black/50 border border-white/10">
                    {[
                      { id: 'daily', label: 'Daily Mode' },
                      { id: 'weekly', label: 'Weekly Mode' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => requestCadenceChange(opt.id)}
                        className={`py-2.5 rounded-xl text-xs font-black zentra-tap cursor-pointer ${
                          data.cadence === opt.id ? 'zentra-grad text-[#1A0804]' : 'text-white/60'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {/* Summary Card */}
                  <section className="zentra-card rounded-2xl p-4 flex items-center justify-between">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-widest text-white/50">
                        Total {financials.isDaily ? 'Daily' : 'Weekly'} Allowance
                      </p>
                      <AnimatedNumber
                        value={financials.totalAllowance}
                        className="text-3xl font-black text-white mt-0.5 block"
                      />
                    </div>
                    <div className="text-right text-xs text-white/50 tabular-nums">
                      {financials.isDaily
                        ? `≈ ${formatPHP(financials.totalAllowance * 7)}/wk`
                        : `≈ ${formatPHP(Math.round(financials.totalAllowance / 7))}/day`}
                    </div>
                  </section>

                  {/* Category List */}
                  <div className="space-y-2.5">
                    {data.categories.map((cat) => (
                      <div
                        key={cat.id}
                        className="zentra-card rounded-2xl p-3 flex items-center gap-2.5"
                      >
                        <div
                          className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
                          style={{ backgroundColor: `${cat.color}22`, color: cat.color }}
                        >
                          {renderCatIcon(cat.icon, 'w-5 h-5')}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-white truncate">{cat.name}</p>
                          <div className="flex items-center mt-1 bg-black/50 border border-white/10 focus-within:border-[#FFD028] rounded-lg px-2.5 py-1.5">
                            <span className="text-xs font-black text-[#FFD028] mr-1.5">₱</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              min="0"
                              placeholder="0"
                              value={cat.allowance === 0 ? '' : cat.allowance}
                              onChange={(e) =>
                                handleUpdateCategoryAllowance(cat.id, e.target.value)
                              }
                              className="w-full bg-transparent text-xs font-black tabular-nums text-white outline-none"
                            />
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditCategory(cat)}
                            className="h-10 w-10 rounded-xl bg-white/[0.05] hover:bg-white/10 flex items-center justify-center text-white/65 zentra-tap cursor-pointer"
                            aria-label={`Edit ${cat.name}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {!cat.isDefault && (
                            <button
                              type="button"
                              onClick={() => handleDeleteCustomCategory(cat)}
                              className="h-10 w-10 rounded-xl bg-[#FF3B1D]/10 hover:bg-[#FF3B1D]/20 flex items-center justify-center text-[#FF6B5B] zentra-tap cursor-pointer"
                              aria-label={`Delete ${cat.name}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={openAddCustomCategory}
                    className="w-full py-3.5 rounded-2xl zentra-grad zentra-tap zentra-sheen text-[#1A0804] font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-5 h-5 stroke-[3]" />
                    Add Custom Category
                  </button>
                </div>
              )}

              {/* ==============================================================
                  TAB 3: BILLS & LOANS
                 ============================================================== */}
              {activeTab === 'bills' && (
                <div className="space-y-4 animate-fade">
                  <section className="zentra-card rounded-2xl p-4 space-y-3.5">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-widest text-white/50">
                          Monthly Total
                        </p>
                        <AnimatedNumber
                          value={financials.totalMonthlyBills}
                          className="text-2xl font-black text-white mt-0.5 block"
                        />
                      </div>
                      <div className="border-l border-white/[0.08] pl-4">
                        <p className="text-[11px] font-bold uppercase tracking-widest text-white/50">
                          {financials.isDaily ? 'Daily Reserve' : 'Weekly Reserve'}
                        </p>
                        <AnimatedNumber
                          value={financials.activeBillReserve}
                          className="text-2xl font-black text-[#FFD028] mt-0.5 block"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#34D399] font-bold tabular-nums">
                          Paid: {financials.paidCount} ({formatPHP(financials.paidAmount)})
                        </span>
                        <span className="text-white/55 font-semibold tabular-nums">
                          Due this mo: {financials.unpaidCount}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-black/50 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#34D399] transition-all duration-200"
                          style={{ width: `${financials.billsPaidPct}%` }}
                        />
                      </div>
                    </div>
                  </section>

                  <div className="rounded-2xl bg-white/[0.04] border border-orange-200/15 px-3.5 py-2.5 flex items-start gap-2.5">
                    <Info className="w-4 h-4 text-[#FFD028] shrink-0 mt-0.5" />
                    <p className="text-[11px] text-white/65 leading-relaxed">
                      {financials.isStartingPartialMonth ? (
                        <>
                          Starting <strong className="text-white">{formatShortDate(financials.startISO)}</strong>:
                          bills due before day {parseISODate(financials.startISO).getDate()} roll to
                          Next Cycle. Remaining unpaid bills ({formatPHP(financials.remainingUnpaidThisMonth)})
                          auto-divide across {financials.remainingWeeksInMonth} wk left.
                        </>
                      ) : (
                        <>
                          Full-month mode: reserve equals monthly total divided by{' '}
                          {financials.isDaily ? '30 days' : '4 weeks'}.
                        </>
                      )}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={openAddBill}
                    className="w-full py-3.5 rounded-2xl zentra-grad zentra-tap zentra-sheen text-[#1A0804] font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-5 h-5 stroke-[3]" />
                    Add Bill or Loan
                  </button>

                  <div className="grid grid-cols-3 p-1 rounded-xl bg-black/45 border border-white/[0.07]">
                    {[
                      { id: 'all', label: 'All' },
                      { id: 'bill', label: 'Bills' },
                      { id: 'loan', label: 'Loans' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          setBillFilter(f.id);
                          setSelectedIds([]);
                        }}
                        className={`py-2 rounded-lg text-xs font-extrabold zentra-tap cursor-pointer ${
                          billFilter === f.id ? 'zentra-grad text-[#1A0804]' : 'text-white/60'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {filteredBills.length === 0 ? (
                    <div className="zentra-card rounded-2xl py-10 px-6 text-center space-y-1">
                      <p className="text-sm font-bold text-white/70">No bills or loans yet</p>
                      <p className="text-xs text-white/40">
                        Add rent, utilities, or loans to reserve their share automatically.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredBills.map((bill) => {
                        const selected = selectedIds.includes(bill.id);
                        return (
                          <div
                            key={bill.id}
                            onClick={() =>
                              isSelecting ? toggleSelectId(bill.id) : openEditBill(bill)
                            }
                            className={`zentra-card rounded-2xl p-2.5 flex items-center gap-2.5 zentra-tap cursor-pointer ${
                              selected
                                ? '!border-[#FF7A00] !bg-[#FF7A00]/12'
                                : bill.paid || bill.isNextCycle
                                ? 'opacity-75 hover:opacity-100'
                                : 'hover:bg-white/[0.07]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSelectId(bill.id);
                              }}
                              className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 zentra-tap cursor-pointer ${
                                selected
                                  ? 'zentra-grad text-[#1A0804]'
                                  : bill.paid
                                  ? 'bg-[#34D399]/15 text-[#34D399]'
                                  : bill.type === 'loan'
                                  ? 'bg-[#FF3B1D]/15 text-[#FF7A00]'
                                  : 'bg-[#FFD028]/15 text-[#FFD028]'
                              }`}
                              aria-label={selected ? 'Deselect item' : 'Select item'}
                            >
                              {selected ? (
                                <Check className="w-5 h-5 stroke-[3]" />
                              ) : bill.type === 'loan' ? (
                                <CreditCard className="w-5 h-5" />
                              ) : (
                                <Receipt className="w-5 h-5" />
                              )}
                            </button>

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="text-sm font-bold text-white truncate">{bill.name}</p>
                                {bill.paid && (
                                  <span className="px-1.5 py-0.5 rounded-md bg-[#34D399]/20 text-[#34D399] text-[10px] font-black uppercase">
                                    PAID
                                  </span>
                                )}
                                {bill.isNextCycle && !bill.paid && (
                                  <span className="px-1.5 py-0.5 rounded-md bg-white/10 text-white/70 text-[10px] font-bold">
                                    {bill.nextCycleLabel}
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-x-2 mt-0.5">
                                <span className="text-[11px] font-semibold text-white/45 flex items-center gap-1">
                                  <Calendar className="w-3 h-3" />
                                  Due {getOrdinal(bill.dueDay)}
                                </span>
                                {bill.type === 'loan' &&
                                  (bill.monthsLeft || bill.remainingBalance) && (
                                    <span className="text-[11px] text-white/45 tabular-nums">
                                      {bill.monthsLeft ? `${bill.monthsLeft} mos` : ''}
                                      {bill.monthsLeft && bill.remainingBalance ? ' · ' : ''}
                                      {bill.remainingBalance
                                        ? `${formatPHP(bill.remainingBalance)} bal`
                                        : ''}
                                    </span>
                                  )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <span className="text-sm font-black tabular-nums text-white pr-1">
                                {formatPHP(bill.monthlyAmount)}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActionTarget({ domain: 'bill', item: bill });
                                }}
                                className="h-11 w-11 rounded-xl flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 zentra-tap cursor-pointer"
                                aria-label="More options"
                              >
                                <MoreVertical className="w-5 h-5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ==============================================================
                  TAB 4: MONEY & SAVINGS (WALLETS + SAVINGS BUCKETS)
                 ============================================================== */}
              {activeTab === 'money' && (
                <div className="space-y-4 animate-fade">
                  {/* Net Worth / Liquid Breakdown Card */}
                  <section className="zentra-card rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-widest text-white/50">
                          Total Current Money
                        </p>
                        <AnimatedNumber
                          value={financials.totalCurrentMoney}
                          className="text-3xl font-black text-white mt-0.5 block"
                        />
                      </div>
                      <div className="h-11 w-11 rounded-2xl bg-[#FFD028]/15 border border-[#FFD028]/30 flex items-center justify-center text-[#FFD028]">
                        <Coins className="w-5 h-5" />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-white/[0.07]">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-white/45">
                          Actual Savings
                        </p>
                        <p className="text-sm font-black text-[#FFD028] tabular-nums">
                          {formatPHP(financials.totalSavings)}
                        </p>
                      </div>
                      <div className="border-l border-white/[0.07] pl-3">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-white/45">
                          Net Liquid Cash
                        </p>
                        <p
                          className={`text-sm font-black tabular-nums ${
                            financials.netLiquidCash < 0 ? 'text-[#FF4D3D]' : 'text-[#34D399]'
                          }`}
                        >
                          {formatPHP(financials.netLiquidCash)}
                        </p>
                      </div>
                    </div>
                  </section>

                  {/* Segmented Switch: Wallets vs Savings */}
                  <div className="grid grid-cols-2 p-1 rounded-2xl bg-black/50 border border-white/10">
                    {[
                      { id: 'wallets', label: 'Current Money' },
                      { id: 'savings', label: 'Actual Savings' },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setMoneySubTab(t.id);
                          setSelectedIds([]);
                        }}
                        className={`py-2.5 rounded-xl text-xs font-extrabold zentra-tap cursor-pointer ${
                          moneySubTab === t.id ? 'zentra-grad text-[#1A0804]' : 'text-white/60'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {moneySubTab === 'wallets' ? (
                    <>
                      <button
                        type="button"
                        onClick={openAddWallet}
                        className="w-full py-3.5 rounded-2xl zentra-grad zentra-tap zentra-sheen text-[#1A0804] font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Plus className="w-5 h-5 stroke-[3]" />
                        Add Bank / Wallet
                      </button>

                      {data.wallets.length === 0 ? (
                        <div className="zentra-card rounded-2xl py-10 px-6 text-center space-y-1">
                          <p className="text-sm font-bold text-white/70">No accounts added yet</p>
                          <p className="text-xs text-white/40">
                            Add your banks, e-wallets, or cash on hand.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {data.wallets.map((w) => {
                            const selected = selectedIds.includes(w.id);
                            return (
                              <div
                                key={w.id}
                                onClick={() =>
                                  isSelecting ? toggleSelectId(w.id) : openEditWallet(w)
                                }
                                className={`zentra-card rounded-2xl p-2.5 flex items-center gap-2.5 zentra-tap cursor-pointer ${
                                  selected
                                    ? '!border-[#FF7A00] !bg-[#FF7A00]/12'
                                    : 'hover:bg-white/[0.07]'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleSelectId(w.id);
                                  }}
                                  className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 zentra-tap cursor-pointer ${
                                    selected ? 'zentra-grad text-[#1A0804]' : ''
                                  }`}
                                  style={
                                    selected
                                      ? undefined
                                      : { backgroundColor: `${w.color}22`, color: w.color }
                                  }
                                  aria-label={selected ? 'Deselect wallet' : 'Select wallet'}
                                >
                                  {selected ? (
                                    <Check className="w-5 h-5 stroke-[3]" />
                                  ) : (
                                    <Wallet className="w-5 h-5" />
                                  )}
                                </button>

                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-bold text-white truncate">{w.title}</p>
                                  <p className="text-[11px] text-white/45">Active Account</p>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <span className="text-sm font-black tabular-nums text-white pr-1">
                                    {formatPHP(w.balance)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActionTarget({ domain: 'wallet', item: w });
                                    }}
                                    className="h-11 w-11 rounded-xl flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 zentra-tap cursor-pointer"
                                    aria-label="More options"
                                  >
                                    <MoreVertical className="w-5 h-5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={openAddSavings}
                        className="w-full py-3.5 rounded-2xl zentra-grad zentra-tap zentra-sheen text-[#1A0804] font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Plus className="w-5 h-5 stroke-[3]" />
                        Add Savings Bucket
                      </button>

                      <p className="text-[11px] text-white/45 text-center">
                        Leftover weekly allowance auto-sweeps here every Monday.
                      </p>

                      {data.savingsBuckets.length === 0 ? (
                        <div className="zentra-card rounded-2xl py-10 px-6 text-center space-y-1">
                          <p className="text-sm font-bold text-white/70">No savings buckets yet</p>
                          <p className="text-xs text-white/40">
                            Create custom savings goals like Emergency Fund or Travel.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {data.savingsBuckets.map((s) => {
                            const selected = selectedIds.includes(s.id);
                            return (
                              <div
                                key={s.id}
                                onClick={() =>
                                  isSelecting ? toggleSelectId(s.id) : openEditSavings(s)
                                }
                                className={`zentra-card rounded-2xl p-2.5 flex items-center gap-2.5 zentra-tap cursor-pointer ${
                                  selected
                                    ? '!border-[#FF7A00] !bg-[#FF7A00]/12'
                                    : 'hover:bg-white/[0.07]'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleSelectId(s.id);
                                  }}
                                  className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 zentra-tap cursor-pointer ${
                                    selected ? 'zentra-grad text-[#1A0804]' : ''
                                  }`}
                                  style={
                                    selected
                                      ? undefined
                                      : { backgroundColor: `${s.color}22`, color: s.color }
                                  }
                                  aria-label={selected ? 'Deselect bucket' : 'Select bucket'}
                                >
                                  {selected ? (
                                    <Check className="w-5 h-5 stroke-[3]" />
                                  ) : (
                                    <PiggyBank className="w-5 h-5" />
                                  )}
                                </button>

                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-bold text-white truncate">{s.title}</p>
                                  <p className="text-[11px] text-white/45">Savings Bucket</p>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <span className="text-sm font-black tabular-nums text-[#FFD028] pr-1">
                                    {formatPHP(s.balance)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActionTarget({ domain: 'savings', item: s });
                                    }}
                                    className="h-11 w-11 rounded-xl flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 zentra-tap cursor-pointer"
                                    aria-label="More options"
                                  >
                                    <MoreVertical className="w-5 h-5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </main>

            {/* 4-TAB BOTTOM NAVIGATION BAR */}
            <nav className="absolute zentra-safe-bottom left-3 right-3 z-30">
              <div className="zentra-card rounded-2xl p-1.5 grid grid-cols-4 gap-1 bg-[#140909]/95 backdrop-blur-xl">
                {[
                  { id: 'home', label: 'Home', icon: Home },
                  { id: 'allowances', label: 'Allowances', icon: Layers },
                  { id: 'bills', label: 'Bills', icon: Receipt },
                  { id: 'money', label: 'Money', icon: Wallet },
                ].map(({ id, label, icon: Icon }) => {
                  const active = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => switchTab(id)}
                      className={`h-12 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-extrabold zentra-tap cursor-pointer ${
                        active ? 'zentra-grad text-[#1A0804]' : 'text-white/55 hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4 stroke-[2.5] shrink-0" />
                      <span className="truncate">{label}</span>
                    </button>
                  );
                })}
              </div>
            </nav>
          </>
        ) : null}

        {/* ====================================================================
            IPHONE ASSISTIVETOUCH-STYLE FLOATING CALCULATOR ICON
           ==================================================================== */}
        <FloatingCalcButton
          containerRef={phoneFrameRef}
          isCalcOpen={showCalc}
          onOpenCalc={() => setShowCalc(true)}
        />

        {/* GLOBAL FLOATING CALCULATOR OVERLAY (z-[60]) */}
        <CalculatorOverlay
          open={showCalc}
          onClose={() => setShowCalc(false)}
          onUseInExpense={handleUseCalcInExpense}
          onCopy={(valStr) => triggerSnackbar(`Copied ${valStr} to clipboard`)}
        />

        {/* ENVELOPE ACTION CHOICE */}
        {envelopeChoice && (
          <div
            className="absolute inset-0 z-[72] bg-black/80 backdrop-blur-md flex items-center justify-center p-5 animate-fade"
            onClick={() => setEnvelopeChoice(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[340px] bg-[#170A0A] border border-[#FFD028]/40 rounded-[24px] p-5 space-y-3"
            >
              <h3 className="text-base font-black text-white">{envelopeChoice.name}</h3>
              <p className="text-xs text-white/60">What would you like to do?</p>
              <button
                type="button"
                onClick={() => {
                  const id = envelopeChoice.id;
                  setEnvelopeChoice(null);
                  openAddExpense(id);
                }}
                className="w-full py-3 rounded-xl zentra-grad text-[#1A0804] font-black text-sm cursor-pointer"
              >
                Add expense
              </button>
              <button
                type="button"
                onClick={() => {
                  const c = data.categories.find((x) => x.id === envelopeChoice.id);
                  setEnvelopeChoice(null);
                  if (c) openEditCategory(c);
                }}
                className="w-full py-3 rounded-xl bg-white/[0.08] text-white font-bold text-sm cursor-pointer"
              >
                Edit envelope
              </button>
              <button
                type="button"
                onClick={() => setEnvelopeChoice(null)}
                className="w-full py-2 text-xs font-bold text-white/50 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* CADENCE SWITCH CONFIRM */}
        {pendingCadence && (
          <div
            className="absolute inset-0 z-[72] bg-black/80 backdrop-blur-md flex items-center justify-center p-5 animate-fade"
            onClick={() => setPendingCadence(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[340px] bg-[#170A0A] border border-[#FFD028]/40 rounded-[24px] p-5 space-y-3"
            >
              <h3 className="text-base font-black text-white">
                Switch to {pendingCadence === 'daily' ? 'Daily' : 'Weekly'} mode?
              </h3>
              <p className="text-xs text-white/60">
                Your allowance amounts will be interpreted per {pendingCadence === 'daily' ? 'day' : 'week'}.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPendingCadence(null)}
                  className="py-3 rounded-xl bg-white/[0.08] text-white font-bold text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = pendingCadence;
                    setPendingCadence(null);
                    setData((prev) => ({ ...prev, cadence: next }));
                  }}
                  className="py-3 rounded-xl zentra-grad text-[#1A0804] font-black text-sm cursor-pointer"
                >
                  Switch
                </button>
              </div>
            </div>
          </div>
        )}

        {/* DAILY RECAP, SAVINGS GRAPH & LOAN ENDURANCE MODAL */}
        <DailyRecapModal
          open={showRecapModal}
          onClose={() => setShowRecapModal(false)}
          yesterdayISO={financials.yesterdayISO}
          dailyAllowance={financials.dailyAllowanceEquiv}
          yesterdaySpent={financials.yesterdaySpent}
          tracked={financials.yesterdayISO >= financials.startISO}
          chartData={financials.chartData}
          loans={financials.activeLoans}
          loanFilterId={loanFilterId}
          setLoanFilterId={setLoanFilterId}
          onAddLoan={() => {
            setActiveTab('bills');
            openAddBill();
            setBillType('loan');
          }}
        />

        {/* ====================================================================
            5-SECOND UNDO SNACKBAR
           ==================================================================== */}
        {snackbar && (
          <div className="absolute bottom-[144px] left-4 right-4 z-[65] animate-fade">
            <div className="rounded-2xl bg-[#24120E]/95 border border-orange-200/20 px-4 py-3 shadow-2xl flex items-center justify-between gap-3">
              <span className="text-xs font-bold text-white truncate">{snackbar.message}</span>
              {snackbar.onUndo && (
                <button
                  type="button"
                  onClick={handleUndoClick}
                  className="px-3 py-1.5 rounded-lg bg-[#FFD028]/15 text-[#FFD028] text-xs font-black tracking-wider uppercase zentra-tap shrink-0 cursor-pointer"
                >
                  UNDO
                </button>
              )}
            </div>
          </div>
        )}

        {/* ====================================================================
            3-DOT OVERFLOW ACTION BOTTOM SHEET
           ==================================================================== */}
        <BottomSheet
          open={Boolean(actionTarget)}
          onClose={() => setActionTarget(null)}
          title={
            actionTarget?.domain === 'expense'
              ? actionTarget.item.note ||
                categoryMap[actionTarget.item.categoryId]?.name ||
                'Expense'
              : actionTarget?.domain === 'bill'
              ? actionTarget.item.name
              : actionTarget?.item.title || 'Item'
          }
          subtitle={
            actionTarget
              ? formatPHP(
                  actionTarget.domain === 'bill'
                    ? actionTarget.item.monthlyAmount
                    : actionTarget.domain === 'expense'
                    ? actionTarget.item.amount
                    : actionTarget.item.balance
                )
              : ''
          }
        >
          <div className="space-y-1.5 pb-2">
            {actionTarget?.domain === 'bill' && (
              <button
                type="button"
                onClick={() => {
                  handleSetBillsPaidStatus([actionTarget.item.id], !actionTarget.item.paid);
                  setActionTarget(null);
                }}
                className="w-full h-12 px-4 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] flex items-center gap-3 text-sm font-bold text-[#34D399] zentra-tap cursor-pointer"
              >
                {actionTarget.item.paid ? (
                  <Circle className="w-5 h-5" />
                ) : (
                  <CheckCircle2 className="w-5 h-5" />
                )}
                {actionTarget.item.paid ? 'Mark as Unpaid' : 'Mark as Paid'}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                const { domain, item } = actionTarget;
                setActionTarget(null);
                if (domain === 'expense') openEditExpense(item);
                else if (domain === 'bill') openEditBill(item);
                else if (domain === 'wallet') openEditWallet(item);
                else if (domain === 'savings') openEditSavings(item);
              }}
              className="w-full h-12 px-4 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] flex items-center gap-3 text-sm font-bold text-white zentra-tap cursor-pointer"
            >
              <Pencil className="w-5 h-5 text-[#FFD028]" />
              Edit
            </button>

            <button
              type="button"
              onClick={() => {
                const { domain, item } = actionTarget;
                setActionTarget(null);
                if (domain === 'expense') handleDuplicateExpense(item);
                else if (domain === 'bill') handleDuplicateBill(item);
                else if (domain === 'wallet') handleDuplicateWallet(item);
                else if (domain === 'savings') handleDuplicateSavings(item);
              }}
              className="w-full h-12 px-4 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] flex items-center gap-3 text-sm font-bold text-white zentra-tap cursor-pointer"
            >
              <Copy className="w-5 h-5 text-white/70" />
              Duplicate
            </button>

            <button
              type="button"
              onClick={() => {
                const { domain, item } = actionTarget;
                setActionTarget(null);
                if (domain === 'expense') handleDeleteExpenses([item.id]);
                else if (domain === 'bill') handleDeleteBills([item.id]);
                else if (domain === 'wallet') handleDeleteWallets([item.id]);
                else if (domain === 'savings') handleDeleteSavings([item.id]);
              }}
              className="w-full h-12 px-4 rounded-xl bg-[#FF3B1D]/10 hover:bg-[#FF3B1D]/20 flex items-center gap-3 text-sm font-bold text-[#FF6B5B] zentra-tap cursor-pointer"
            >
              <Trash2 className="w-5 h-5" />
              Delete
            </button>
          </div>
        </BottomSheet>

        {/* ====================================================================
            MODAL: ADD / EDIT CUSTOM CATEGORY
           ==================================================================== */}
        <BottomSheet
          open={showCustomCatModal}
          onClose={() => setShowCustomCatModal(false)}
          title={editingCatId ? 'Edit Category' : 'New Custom Category'}
          footer={
            <button
              type="button"
              onClick={handleSaveCustomCategory}
              className="w-full py-3.5 rounded-xl zentra-grad zentra-tap zentra-sheen text-[#1A0804] font-black text-sm cursor-pointer"
            >
              {editingCatId ? 'Save Category' : 'Create Category'}
            </button>
          }
        >
          <form onSubmit={handleSaveCustomCategory} className="space-y-4">
            <input
              type="text"
              placeholder="Category title (e.g., Coffee, Gym, Load)"
              value={catNameDraft}
              onChange={(e) => {
                setCatNameDraft(e.target.value);
                setCatFormError('');
              }}
              className="w-full bg-black/50 border border-white/15 focus:border-[#FFD028] rounded-xl px-4 py-3 text-sm font-semibold text-white placeholder:text-white/35 outline-none"
            />
            <div className="flex items-center bg-black/50 border border-white/15 focus-within:border-[#FFD028] rounded-xl px-4 py-3">
              <span className="text-base font-black text-[#FFD028] mr-2">₱</span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                placeholder={`${data.cadence === 'daily' ? 'Daily' : 'Weekly'} allowance`}
                value={catLimitDraft}
                onChange={(e) => setCatLimitDraft(e.target.value)}
                className="w-full bg-transparent text-base font-black tabular-nums text-white outline-none placeholder:text-white/35"
              />
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/50">Icon</p>
              <div className="grid grid-cols-7 gap-1.5">
                {ICON_OPTIONS.map((iconName) => (
                  <button
                    key={iconName}
                    type="button"
                    onClick={() => setCatIconDraft(iconName)}
                    className={`h-10 rounded-xl flex items-center justify-center zentra-tap cursor-pointer ${
                      catIconDraft === iconName
                        ? 'zentra-grad text-[#1A0804]'
                        : 'bg-white/[0.05] text-white/65 border border-white/[0.08]'
                    }`}
                  >
                    {renderCatIcon(iconName, 'w-4 h-4')}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/50">Color</p>
              <div className="flex items-center gap-2 flex-wrap">
                {COLOR_OPTIONS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setCatColorDraft(hex)}
                    className={`h-8 w-8 rounded-full zentra-tap cursor-pointer ${
                      catColorDraft === hex
                        ? 'ring-2 ring-white ring-offset-2 ring-offset-[#170A0A]'
                        : ''
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            {catFormError && <p className="text-xs font-bold text-[#FF6B5B]">{catFormError}</p>}
          </form>
        </BottomSheet>

        {/* ====================================================================
            MODAL: ADD / EDIT EXPENSE (WITH YESTERDAY CHECK-IN MODE)
           ==================================================================== */}
        <BottomSheet
          open={showExpenseSheet}
          onClose={() => {
            setShowExpenseSheet(false);
            setYesterdayCheckInMode(false);
          }}
          title={
            yesterdayCheckInMode
              ? "Yesterday's Expenses"
              : editingExpenseId
              ? 'Edit Expense'
              : 'Log Expense'
          }
          subtitle={
            yesterdayCheckInMode ? `Logging for ${formatWeekdayShortDate(expDate)}` : undefined
          }
          footer={
            yesterdayCheckInMode ? (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleSaveExpense}
                  className="w-full py-3 rounded-xl bg-white/[0.09] hover:bg-white/15 border border-white/15 text-white font-black text-xs zentra-tap cursor-pointer"
                >
                  + Save &amp; Add Another
                  {computedExpTotal > 0 ? ` (${formatPHP(computedExpTotal)})` : ''}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowExpenseSheet(false);
                    setYesterdayCheckInMode(false);
                    setShowRecapModal(true);
                  }}
                  className="w-full py-3.5 rounded-xl zentra-grad zentra-tap zentra-sheen text-[#1A0804] font-black text-sm cursor-pointer"
                >
                  Finish Logging Yesterday → See Recap
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSaveExpense}
                className="w-full py-3.5 rounded-xl zentra-grad zentra-tap zentra-sheen text-[#1A0804] font-black text-sm cursor-pointer"
              >
                {editingExpenseId ? 'Save Changes' : 'Save Expense'}
                {computedExpTotal > 0 ? ` · ${formatPHP(computedExpTotal)}` : ''}
              </button>
            )
          }
        >
          <form onSubmit={handleSaveExpense} className="space-y-4">
            {yesterdayCheckInMode && (
              <div className="rounded-xl bg-[#FFD028]/12 border border-[#FFD028]/35 px-3.5 py-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-[#FFD028]">
                  <span>Morning Check-In</span>
                  <span className="tabular-nums">
                    Logged so far: {formatPHP(financials.yesterdaySpent)}
                  </span>
                </div>
                <p className="text-[11px] text-white/65">
                  Add everything you spent yesterday, then tap Finish to view your savings &amp;
                  loan freedom recap.
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              {data.categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setExpCategoryId(cat.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border zentra-tap cursor-pointer ${
                    expCategoryId === cat.id
                      ? 'zentra-grad text-[#1A0804] border-transparent'
                      : 'bg-black/40 border-white/10 text-white/70'
                  }`}
                >
                  {renderCatIcon(cat.icon, 'w-3.5 h-3.5')}
                  <span>{cat.name}</span>
                </button>
              ))}
            </div>

            {isTransportSelected && (
              <div className="grid grid-cols-3 gap-2">
                {['Going', 'Returning', 'Back & Forth ×2'].map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setExpTripMode(mode)}
                    className={`py-2.5 px-2 rounded-xl text-xs font-bold border zentra-tap cursor-pointer ${
                      expTripMode === mode
                        ? 'bg-white/15 border-[#FFD028]/60 text-white'
                        : 'bg-black/35 border-white/[0.07] text-white/55'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center bg-black/50 border border-white/15 focus-within:border-[#FFD028] rounded-xl px-4 py-3">
                <span className="text-2xl font-black text-[#FFD028] mr-2.5">₱</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  placeholder="0"
                  value={expAmount}
                  onChange={(e) => {
                    setExpAmount(e.target.value);
                    setExpError('');
                  }}
                  className="w-full bg-transparent text-3xl font-black tabular-nums text-white outline-none placeholder:text-white/25"
                />
              </div>

              {isBackAndForth && parsedExpUnit > 0 && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFD028]/15 border border-[#FFD028]/30 text-xs font-bold text-[#FFD028] tabular-nums">
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  {formatPHP(parsedExpUnit)} × 2 = {formatPHP(computedExpTotal)}
                </div>
              )}

              {expError && <p className="text-xs font-bold text-[#FF6B5B]">{expError}</p>}

              <div className="grid grid-cols-6 gap-1.5 pt-1">
                {[15, 20, 50, 100, 150, 200].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      setExpAmount(String(val));
                      setExpError('');
                    }}
                    className="py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-[11px] font-bold tabular-nums text-white/80 zentra-tap cursor-pointer"
                  >
                    ₱{val}
                  </button>
                ))}
              </div>
            </div>

            {data.wallets.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-white/50">
                  Deduct from Account (Optional)
                </label>
                <select
                  value={expWalletId}
                  onChange={(e) => setExpWalletId(e.target.value)}
                  className="w-full bg-black/50 border border-white/15 rounded-xl px-3.5 py-2.5 text-xs font-bold text-white outline-none"
                >
                  <option value="">None (Budget only)</option>
                  {data.wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.title} ({formatPHP(w.balance)})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder="Note (optional)"
                value={expNote}
                onChange={(e) => setExpNote(e.target.value)}
                className="w-full bg-black/45 border border-white/12 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 outline-none"
              />
              <input
                type="date"
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className="w-full bg-black/45 border border-white/12 rounded-xl px-3 py-2.5 text-xs text-white outline-none [color-scheme:dark]"
              />
            </div>
          </form>
        </BottomSheet>

        {/* ====================================================================
            MODAL: ADD / EDIT BILL OR LOAN
           ==================================================================== */}
        <BottomSheet
          open={showBillSheet}
          onClose={() => setShowBillSheet(false)}
          title={editingBillId ? 'Edit Bill / Loan' : 'Add Bill or Loan'}
          footer={
            <button
              type="button"
              onClick={handleSaveBill}
              className="w-full py-3.5 rounded-xl zentra-grad zentra-tap zentra-sheen text-[#1A0804] font-black text-sm cursor-pointer"
            >
              {editingBillId ? 'Save Changes' : `Save ${billType === 'loan' ? 'Loan' : 'Bill'}`}
            </button>
          }
        >
          <form onSubmit={handleSaveBill} className="space-y-4">
            <div className="grid grid-cols-2 p-1 rounded-xl bg-black/50 border border-white/[0.07]">
              {[
                { id: 'bill', label: 'Monthly Bill' },
                { id: 'loan', label: 'Loan' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setBillType(t.id)}
                  className={`py-2.5 rounded-lg text-xs font-extrabold zentra-tap cursor-pointer ${
                    billType === t.id ? 'zentra-grad text-[#1A0804]' : 'text-white/60'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              placeholder="Name (e.g., Internet, Rent, Phone Loan)"
              value={billName}
              onChange={(e) => {
                setBillName(e.target.value);
                setBillError('');
              }}
              className="w-full bg-black/50 border border-white/15 rounded-xl px-4 py-3 text-sm font-semibold text-white placeholder:text-white/35 outline-none"
            />

            <div className="grid grid-cols-2 gap-3">
              <div className="flex items-center bg-black/50 border border-white/15 rounded-xl px-3.5 py-3">
                <span className="text-sm font-black text-[#FFD028] mr-2">₱</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  placeholder="Monthly"
                  value={billAmount}
                  onChange={(e) => {
                    setBillAmount(e.target.value);
                    setBillError('');
                  }}
                  className="w-full bg-transparent text-sm font-bold tabular-nums text-white outline-none"
                />
              </div>
              <input
                type="number"
                min="1"
                max="31"
                placeholder="Due Day (1–31)"
                value={billDueDay}
                onChange={(e) => setBillDueDay(e.target.value)}
                className="w-full bg-black/50 border border-white/15 rounded-xl px-3.5 py-3 text-sm font-bold tabular-nums text-white outline-none"
              />
            </div>

            {billType === 'loan' && (
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  min="1"
                  placeholder="Months Left"
                  value={billMonthsLeft}
                  onChange={(e) => setBillMonthsLeft(e.target.value)}
                  className="w-full bg-black/50 border border-white/15 rounded-xl px-3.5 py-3 text-sm text-white outline-none"
                />
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  placeholder="Rem. Bal. ₱"
                  value={billRemainingBal}
                  onChange={(e) => setBillRemainingBal(e.target.value)}
                  className="w-full bg-black/50 border border-white/15 rounded-xl px-3.5 py-3 text-sm text-white outline-none"
                />
              </div>
            )}

            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/[0.07]">
              <span className="text-xs font-bold text-white/75">Payment Status</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setBillPaid(false)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                    !billPaid ? 'bg-white/15 text-white' : 'text-white/45'
                  }`}
                >
                  Unpaid
                </button>
                <button
                  type="button"
                  onClick={() => setBillPaid(true)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                    billPaid ? 'bg-[#34D399]/20 text-[#34D399]' : 'text-white/45'
                  }`}
                >
                  Paid
                </button>
              </div>
            </div>

            {billError && <p className="text-xs font-bold text-[#FF6B5B]">{billError}</p>}
          </form>
        </BottomSheet>

        {/* ====================================================================
            MODAL: ADD / EDIT WALLET
           ==================================================================== */}
        <BottomSheet
          open={showWalletSheet}
          onClose={() => setShowWalletSheet(false)}
          title={editingWalletId ? 'Edit Account' : 'Add Bank / Wallet'}
          footer={
            <button
              type="button"
              onClick={handleSaveWallet}
              className="w-full py-3.5 rounded-xl zentra-grad zentra-tap zentra-sheen text-[#1A0804] font-black text-sm cursor-pointer"
            >
              {editingWalletId ? 'Save Changes' : 'Add Account'}
            </button>
          }
        >
          <form onSubmit={handleSaveWallet} className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {WALLET_PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setWalletTitle(p)}
                  className="px-3 py-1.5 rounded-full bg-white/[0.06] text-xs font-bold text-white/75 zentra-tap cursor-pointer"
                >
                  {p}
                </button>
              ))}
            </div>
            <input
              type="text"
              placeholder="Account title"
              value={walletTitle}
              onChange={(e) => {
                setWalletTitle(e.target.value);
                setWalletError('');
              }}
              className="w-full bg-black/50 border border-white/15 rounded-xl px-4 py-3 text-sm font-semibold text-white outline-none"
            />
            <div className="flex items-center bg-black/50 border border-white/15 rounded-xl px-4 py-3">
              <span className="text-xl font-black text-[#FFD028] mr-2">₱</span>
              <input
                type="number"
                inputMode="decimal"
                placeholder="0"
                value={walletBalance}
                onChange={(e) => {
                  setWalletBalance(e.target.value);
                  setWalletError('');
                }}
                className="w-full bg-transparent text-2xl font-black tabular-nums text-white outline-none"
              />
            </div>
            {walletError && <p className="text-xs font-bold text-[#FF6B5B]">{walletError}</p>}
          </form>
        </BottomSheet>

        {/* ====================================================================
            MODAL: ADD / EDIT SAVINGS BUCKET
           ==================================================================== */}
        <BottomSheet
          open={showSavingsSheet}
          onClose={() => setShowSavingsSheet(false)}
          title={editingSavingsId ? 'Edit Savings Bucket' : 'Add Savings Bucket'}
          footer={
            <button
              type="button"
              onClick={handleSaveSavings}
              className="w-full py-3.5 rounded-xl zentra-grad zentra-tap zentra-sheen text-[#1A0804] font-black text-sm cursor-pointer"
            >
              {editingSavingsId ? 'Save Changes' : 'Add Savings Bucket'}
            </button>
          }
        >
          <form onSubmit={handleSaveSavings} className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {SAVINGS_PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setSavingsTitle(p)}
                  className="px-3 py-1.5 rounded-full bg-white/[0.06] text-xs font-bold text-white/75 zentra-tap cursor-pointer"
                >
                  {p}
                </button>
              ))}
            </div>
            <input
              type="text"
              placeholder="Savings title (e.g., Emergency Fund)"
              value={savingsTitle}
              onChange={(e) => {
                setSavingsTitle(e.target.value);
                setSavingsError('');
              }}
              className="w-full bg-black/50 border border-white/15 rounded-xl px-4 py-3 text-sm font-semibold text-white outline-none"
            />
            <div className="flex items-center bg-black/50 border border-white/15 rounded-xl px-4 py-3">
              <span className="text-xl font-black text-[#FFD028] mr-2">₱</span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                placeholder="0"
                value={savingsBalance}
                onChange={(e) => {
                  setSavingsBalance(e.target.value);
                  setSavingsError('');
                }}
                className="w-full bg-transparent text-2xl font-black tabular-nums text-white outline-none"
              />
            </div>
            {savingsError && <p className="text-xs font-bold text-[#FF6B5B]">{savingsError}</p>}
          </form>
        </BottomSheet>

        {/* ====================================================================
            MODAL: START DATE PICKER
           ==================================================================== */}
        <BottomSheet
          open={showStartDateSheet}
          zClass="z-[57]"
          onClose={() => setShowStartDateSheet(false)}
          title="Tracking Start Date"
          footer={
            <button
              type="button"
              onClick={() => handleSaveStartDate(startDateDraft)}
              className="w-full py-3.5 rounded-xl zentra-grad zentra-tap zentra-sheen text-[#1A0804] font-black text-sm cursor-pointer"
            >
              Confirm Start Date
            </button>
          }
        >
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setStartDateDraft(getTodayISO())}
                className={`py-2.5 rounded-xl text-xs font-bold border cursor-pointer ${
                  startDateDraft === getTodayISO()
                    ? 'zentra-grad text-[#1A0804] border-transparent'
                    : 'bg-white/[0.05] border-white/10 text-white/75'
                }`}
              >
                Today ({formatShortDate(getTodayISO())})
              </button>
              <button
                type="button"
                onClick={() => setStartDateDraft(getNextMondayISO())}
                className={`py-2.5 rounded-xl text-xs font-bold border cursor-pointer ${
                  startDateDraft === getNextMondayISO()
                    ? 'zentra-grad text-[#1A0804] border-transparent'
                    : 'bg-white/[0.05] border-white/10 text-white/75'
                }`}
              >
                Next Mon ({formatShortDate(getNextMondayISO())})
              </button>
            </div>
            <input
              type="date"
              value={startDateDraft}
              onChange={(e) => setStartDateDraft(e.target.value)}
              className="w-full bg-black/50 border border-white/15 rounded-xl px-4 py-3 text-sm font-bold text-white outline-none [color-scheme:dark]"
            />
          </div>
        </BottomSheet>

        {/* ====================================================================
            MODAL: SETTINGS (WITH NEXT-DAY SIMULATION ENGINE)
           ==================================================================== */}
        <BottomSheet
          open={showSettingsSheet}
          onClose={() => setShowSettingsSheet(false)}
          title="Settings"
        >
          <div className="space-y-3 pb-2">
            {/* FEEDBACK TOGGLES */}
            {[
              { key: 'haptics', label: 'Vibration', icon: Zap },
              { key: 'sfx', label: 'Sound effects', icon: BellRing },
            ].map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => updateUiPref(key, !uiPrefsState[key])}
                className="w-full h-12 px-4 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] flex items-center justify-between text-sm font-bold text-white zentra-tap cursor-pointer"
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 text-[#FFD028]" />
                  {label}
                </span>
                <span
                  className={`h-6 w-11 rounded-full p-0.5 transition-colors ${
                    uiPrefsState[key] ? 'bg-[#FF7A00]' : 'bg-white/15'
                  }`}
                >
                  <span
                    className={`block h-5 w-5 rounded-full bg-white transition-transform ${
                      uiPrefsState[key] ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>
            ))}

            <button
              type="button"
              onClick={() => setShowSimulateModal(true)}
              className="w-full h-12 px-4 rounded-xl bg-[#FF7A00]/15 border border-[#FFD028]/35 hover:bg-[#FF7A00]/25 flex items-center justify-between text-sm font-bold text-white zentra-tap cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <Play className="w-4 h-4 text-[#FFD028]" />
                Simulate
              </span>
              <span className="text-xs font-bold text-[#FFD028]">
                {formatShortDate(financials.todayISO)}
              </span>
            </button>

            <button
              type="button"
              onClick={async () => {
                const capNotif =
                  typeof window !== 'undefined'
                    ? window.Capacitor?.Plugins?.LocalNotifications
                    : null;
                if (capNotif?.requestPermissions) {
                  try {
                    const perm = await capNotif.requestPermissions();
                    triggerSnackbar(
                      perm?.display === 'granted'
                        ? 'Android notifications enabled!'
                        : 'Please allow notifications in Android Settings'
                    );
                    return;
                  } catch {
                    // Fall back to web check
                  }
                }
                if (typeof window !== 'undefined' && 'Notification' in window) {
                  Notification.requestPermission().then((perm) => {
                    triggerSnackbar(
                      perm === 'granted'
                        ? 'OS Notifications enabled!'
                        : 'Notifications blocked by browser'
                    );
                  });
                } else {
                  triggerSnackbar('Notifications not supported on this device');
                }
              }}
              className="w-full h-12 px-4 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] flex items-center gap-3 text-sm font-bold text-white zentra-tap cursor-pointer"
            >
              <BellRing className="w-4 h-4 text-[#FFD028]" />
              Enable OS Push Notifications
            </button>

            <button
              type="button"
              onClick={() => {
                setStartDateDraft(data.startDate);
                setShowStartDateSheet(true);
              }}
              className="w-full h-12 px-4 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] flex items-center justify-between text-sm font-bold text-white zentra-tap cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <Calendar className="w-4 h-4 text-[#FFD028]" />
                Change Start Date
              </span>
              <span className="text-xs text-white/50">{formatShortDate(data.startDate)}</span>
            </button>

            <button
              type="button"
              onClick={() => requestCadenceChange(data.cadence === 'daily' ? 'weekly' : 'daily')}
              className="w-full h-12 px-4 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] flex items-center justify-between text-sm font-bold text-white zentra-tap cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <Layers className="w-4 h-4 text-[#FFB366]" />
                Allowance Mode
              </span>
              <span className="text-xs font-black uppercase text-[#FFD028]">{data.cadence}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowBackupSheet(true)}
              className="w-full h-12 px-4 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] flex items-center justify-between text-sm font-bold text-white zentra-tap cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <Download className="w-4 h-4 text-[#34D399]" />
                Backup &amp; Restore
              </span>
              <ChevronRight className="w-4 h-4 text-white/50" />
            </button>

            <SupporterCard supporter={supporter} onMessage={triggerSnackbar} />

            {/* APP VERSION */}
            <div className="rounded-2xl bg-white/[0.045] border border-white/12 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 text-[#38BDF8]" />
                  <span className="text-xs font-black uppercase tracking-wider text-white">
                    App Version
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-black text-[#FFD028] tabular-nums">
                  v{APP_VERSION}
                </span>
              </div>
              <button
                type="button"
                onClick={() => checkForUpdates(false)}
                disabled={updateStatus === 'checking'}
                className="w-full py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/15 text-xs font-black text-white flex items-center justify-center gap-1.5 zentra-tap cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${updateStatus === 'checking' ? 'animate-spin' : ''}`}
                />
                {updateStatus === 'checking' ? 'Checking…' : 'Check for updates'}
              </button>
            </div>
          </div>
        </BottomSheet>

        {/* BACKUP & RESTORE MODAL */}
        <BottomSheet
          open={showBackupSheet}
          onClose={() => {
            setShowBackupSheet(false);
            setConfirmReset(false);
          }}
          title="Backup & Restore"
          zClass="z-[56]"
        >
          <div className="space-y-3 pb-2">
            <button
              type="button"
              onClick={handleExportJSON}
              className="w-full h-12 px-4 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] flex items-center gap-3 text-sm font-bold text-white zentra-tap cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#34D399]" />
              Export JSON Backup
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full h-12 px-4 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] flex items-center gap-3 text-sm font-bold text-white zentra-tap cursor-pointer"
            >
              <Upload className="w-4 h-4 text-[#38BDF8]" />
              Import JSON Backup
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json,text/plain,*/*"
              onChange={handleImportJSON}
              className="hidden"
            />

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="w-full h-12 px-4 rounded-xl bg-[#FF3B1D]/10 hover:bg-[#FF3B1D]/20 flex items-center gap-3 text-sm font-bold text-[#FF6B5B] zentra-tap cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Reset All Data
              </button>
            ) : (
              <div className="rounded-2xl bg-[#FF3B1D]/12 border border-[#FF3B1D]/35 p-4 space-y-3 animate-fade">
                <p className="text-xs font-bold text-[#FF8A7A]">
                  Are you sure? This permanently clears all wallets, allowances, expenses, bills,
                  and savings.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="py-2.5 rounded-xl bg-white/10 text-xs font-bold text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleResetAllData}
                    className="py-2.5 rounded-xl bg-[#FF3B1D] text-xs font-black text-white cursor-pointer"
                  >
                    Yes, Reset All
                  </button>
                </div>
              </div>
            )}
          </div>
        </BottomSheet>

        {/* ====================================================================
            SIMULATE NEXT DAYS POPUP MODAL
           ==================================================================== */}
        {showSimulateModal && (
          <div
            className="absolute inset-0 z-[72] bg-black/80 backdrop-blur-md flex items-center justify-center p-5 animate-fade"
            onClick={() => setShowSimulateModal(false)}
            role="dialog"
            aria-modal="true"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[360px] bg-[#170A0A] border border-[#FFD028]/40 rounded-[28px] p-5 space-y-4 shadow-[0_20px_60px_rgba(0,0,0,0.75)]"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="h-10 w-10 rounded-xl bg-[#FF7A00]/20 border border-[#FFD028]/35 flex items-center justify-center text-[#FFD028]">
                    <Play className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-white">Simulate Next Days</h3>
                    <p className="text-[11px] font-bold text-[#FFD028]">
                      Today: {formatShortDate(financials.todayISO)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSimulateModal(false)}
                  className="h-9 w-9 rounded-full bg-white/[0.06] flex items-center justify-center text-white/70 zentra-tap cursor-pointer"
                  aria-label="Close simulation modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-white/65 leading-relaxed">
                Closes ZENTRA and sends a real Android morning notification after the delay. Tap
                the notification to jump into yesterday&apos;s expense check-in.
              </p>

              <div className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-white/45">
                  Advance Date By
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {[1, 2, 3, 7].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setSimDaysJump(d)}
                      className={`py-2.5 rounded-xl text-xs font-black zentra-tap cursor-pointer ${
                        simDaysJump === d
                          ? 'zentra-grad text-[#1A0804]'
                          : 'bg-black/45 border border-white/10 text-white/75'
                      }`}
                    >
                      +{d}d
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="bg-black/45 border border-white/10 rounded-xl px-3 py-2.5 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-white/60">Delay</span>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min="1"
                      max="60"
                      value={simDelaySec}
                      onChange={(e) =>
                        setSimDelaySec(Math.max(1, Math.min(60, Number(e.target.value) || 3)))
                      }
                      className="w-10 bg-transparent text-right text-xs font-black text-[#FFD028] outline-none tabular-nums"
                    />
                    <span className="text-[11px] text-white/50">sec</span>
                  </div>
                </div>
                <div className="bg-black/45 border border-white/10 rounded-xl px-3 py-2.5 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-white/60">Alert</span>
                  <input
                    type="time"
                    value={data.morningNotifTime || '08:00'}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        morningNotifTime: e.target.value || '08:00',
                      }))
                    }
                    className="bg-transparent text-xs font-black text-[#FFD028] outline-none [color-scheme:dark]"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => startNextDaySimulation(simDaysJump, simDelaySec)}
                className="w-full py-3.5 rounded-xl zentra-grad zentra-tap zentra-sheen text-[#1A0804] font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Power className="w-4 h-4 stroke-[2.5]" />
                Start Simulation (Close App)
              </button>
            </div>
          </div>
        )}

        {/* ====================================================================
            OTA APK UPDATE AVAILABLE MODAL (CHECKS ON APP OPEN)
           ==================================================================== */}
        {updateInfo && (
          <div
            className="absolute inset-0 z-[75] bg-black/80 backdrop-blur-md flex items-center justify-center p-5 animate-fade"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-[360px] bg-[#170A0A] border border-[#FFD028]/40 rounded-[28px] p-5 space-y-4 shadow-[0_20px_60px_rgba(0,0,0,0.75)]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-2xl bg-[#240D09] border border-[#FFD028]/40 flex items-center justify-center shrink-0">
                    <TigerMascot3D size={42} health="healthy" showCoin />
                  </div>
                  <div>
                    <span className="inline-block px-2 py-0.5 rounded-full bg-[#FFD028]/15 text-[#FFD028] text-[10px] font-black uppercase tracking-wider">
                      Update Available
                    </span>
                    <h3 className="text-base font-black text-white mt-0.5">
                      ZENTRA v{updateInfo.version}
                    </h3>
                  </div>
                </div>
                {updateStatus !== 'downloading' && (
                  <button
                    type="button"
                    onClick={() => setUpdateInfo(null)}
                    className="h-9 w-9 rounded-full bg-white/[0.06] flex items-center justify-center text-white/65 zentra-tap cursor-pointer"
                    aria-label="Dismiss update"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-black/45 border border-white/[0.08] text-xs font-bold tabular-nums">
                <span className="text-white/55">Current: v{APP_VERSION}</span>
                <span className="text-[#FFD028]">Latest: v{updateInfo.version}</span>
              </div>

              <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] p-3 max-h-28 overflow-y-auto no-scrollbar">
                <p className="text-[11px] font-bold uppercase tracking-wider text-white/45 mb-1">
                  What&apos;s New
                </p>
                <p className="text-xs text-white/80 whitespace-pre-line leading-relaxed">
                  {updateInfo.notes}
                </p>
              </div>

              {(updateStatus === 'downloading' || updateStatus === 'ready') && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-[#FFD028]">
                      {updateStatus === 'ready'
                        ? 'Download complete — launching installer…'
                        : 'Downloading latest APK…'}
                    </span>
                    <span className="text-white tabular-nums">{updateProgress}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-black/60 overflow-hidden">
                    <div
                      className="h-full zentra-grad rounded-full transition-all duration-200"
                      style={{ width: `${updateProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {updateError && (
                <p className="text-xs font-bold text-[#FF6B5B]">{updateError}</p>
              )}

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={handleDownloadAndInstallUpdate}
                  disabled={updateStatus === 'downloading'}
                  className="w-full py-3.5 rounded-xl zentra-grad zentra-tap zentra-sheen text-[#1A0804] font-black text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Download className="w-4 h-4 stroke-[2.8]" />
                  {updateStatus === 'downloading'
                    ? 'Downloading APK…'
                    : updateStatus === 'ready'
                    ? 'Install Update Again'
                    : 'Download & Update Now'}
                </button>

                {updateStatus !== 'downloading' && (
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setUpdateInfo(null)}
                      className="flex-1 py-2.5 rounded-xl bg-white/[0.06] text-xs font-bold text-white/70 hover:text-white zentra-tap cursor-pointer"
                    >
                      Later
                    </button>
                    {!updateInfo.isSimulated && (
                      <a
                        href={updateInfo.apkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2.5 rounded-xl bg-white/[0.06] text-xs font-bold text-[#FFD028] flex items-center gap-1 zentra-tap"
                      >
                        Direct Link
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}