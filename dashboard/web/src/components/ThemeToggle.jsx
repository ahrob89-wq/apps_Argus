import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Moon, Sun, Sunset } from 'lucide-react';

const STORAGE_KEY = 'argus-dashboard-theme';
const THEMES = ['light', 'sunset', 'dark'];

let sharedAudioCtx = null;

function playThemeChime(theme) {
  if (typeof window === 'undefined') return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;

  try {
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }

    const ctx = sharedAudioCtx;
    const now = ctx.currentTime;

    const notes = theme === 'light'
      ? [{ freq: 523.25, delay: 0, dur: 0.14 }, { freq: 783.99, delay: 0.05, dur: 0.18 }]
      : theme === 'sunset'
        ? [{ freq: 392.0, delay: 0, dur: 0.18 }, { freq: 493.88, delay: 0.05, dur: 0.22 }]
        : [{ freq: 440.0, delay: 0, dur: 0.15 }, { freq: 293.66, delay: 0.06, dur: 0.22 }];

    for (const { freq, delay, dur } of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + delay);

      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.055, now + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    }
  } catch {
    // Audio playback is best-effort and never blocks theme switching.
  }
}

function updateThemeColor(theme) {
  const color = theme === 'dark' ? '#101115' : theme === 'sunset' ? '#0f141d' : '#f4f5f7';
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.content = color;
  });
}

function readTheme() {
  try {
    const savedTheme = window.localStorage.getItem(STORAGE_KEY);
    if (THEMES.includes(savedTheme)) return savedTheme;
  } catch {
    // Use the system appearance when browser storage is unavailable.
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(theme, useSystem = false) {
  const root = document.documentElement;
  updateThemeColor(theme);
  if (useSystem) {
    delete root.dataset.theme;
    root.style.removeProperty('color-scheme');
    return;
  }
  root.dataset.theme = theme;
  root.style.colorScheme = theme === 'light' ? 'light' : 'dark';
}

export default function ThemeToggle({ language }) {
  const [theme, setTheme] = useState(readTheme);
  const buttonRefs = useRef([]);
  const isArabic = language === 'ar';

  const themeLabels = {
    ar: { group: 'مظهر الموقع', light: 'الوضع النهاري', sunset: 'وضع الغروب', dark: 'الوضع الليلي' },
    en: { group: 'Site theme', light: 'Light mode', sunset: 'Sunset mode', dark: 'Dark mode' },
    fr: { group: 'Thème du site', light: 'Mode clair', sunset: 'Mode crépuscule', dark: 'Mode sombre' },
    es: { group: 'Tema del sitio', light: 'Modo claro', sunset: 'Modo atardecer', dark: 'Modo oscuro' },
    de: { group: 'Seitenthema', light: 'Heller Modus', sunset: 'Sonnenuntergang', dark: 'Dunkler Modus' },
    tr: { group: 'Site teması', light: 'Açık mod', sunset: 'Gün batımı', dark: 'Koyu mod' }
  }[language] || { group: 'Site theme', light: 'Light mode', sunset: 'Sunset mode', dark: 'Dark mode' };

  const options = [
    { id: 'light', Icon: Sun, label: themeLabels.light },
    { id: 'sunset', Icon: Sunset, label: themeLabels.sunset },
    { id: 'dark', Icon: Moon, label: themeLabels.dark }
  ];

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const followSystem = (event) => {
      try {
        const savedTheme = window.localStorage.getItem(STORAGE_KEY);
        if (THEMES.includes(savedTheme)) return;
      } catch {
        return;
      }
      const next = event.matches ? 'dark' : 'light';
      setTheme(next);
      applyTheme(next, true);
    };
    media.addEventListener('change', followSystem);
    return () => media.removeEventListener('change', followSystem);
  }, []);

  const selectTheme = (nextTheme) => {
    if (!THEMES.includes(nextTheme) || nextTheme === theme) return;
    playThemeChime(nextTheme);

    try {
      window.localStorage.setItem(STORAGE_KEY, nextTheme);
    } catch {
      // The selected appearance remains active for this session.
    }

    const applySwitch = () => {
      setTheme(nextTheme);
      applyTheme(nextTheme);
    };

    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReducedMotion && typeof document.startViewTransition === 'function') {
      document.documentElement.classList.add('theme-curtain-transition');
      const beam = document.createElement('div');
      beam.className = 'theme-curtain-beam';
      document.body.appendChild(beam);

      const transition = document.startViewTransition(() => {
        flushSync(applySwitch);
      });
      transition.finished.finally(() => {
        document.documentElement.classList.remove('theme-curtain-transition');
        beam.remove();
      });
    } else {
      applySwitch();
    }
  };

  const handleKeyDown = (event, index) => {
    let targetIdx = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') targetIdx = (index + 1) % options.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') targetIdx = (index - 1 + options.length) % options.length;
    else if (event.key === 'Home') targetIdx = 0;
    else if (event.key === 'End') targetIdx = options.length - 1;

    if (targetIdx !== null) {
      event.preventDefault();
      selectTheme(options[targetIdx].id);
      buttonRefs.current[targetIdx]?.focus();
    }
  };

  const activeIndex = Math.max(0, THEMES.indexOf(theme));

  return (
    <div
      className={`theme-toggle-pill is-${theme}`}
      dir="ltr"
      role="radiogroup"
      aria-label={themeLabels.group}
      data-active-index={activeIndex}
    >
      <span className="theme-toggle-thumb" aria-hidden="true" />
      {options.map(({ id, Icon, label }, index) => {
        const active = theme === id;
        return (
          <button
            key={id}
            ref={(el) => { buttonRefs.current[index] = el; }}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            className={`theme-toggle-option${active ? ' is-active' : ''}`}
            onClick={() => selectTheme(id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            <Icon size={14} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
