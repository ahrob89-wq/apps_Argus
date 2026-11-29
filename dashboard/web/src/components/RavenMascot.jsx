export default function RavenMascot({ size = 80, className = '', animated = true }) {
  return (
    <div
      className={`raven-mascot-container ${animated ? 'animated' : ''} ${className}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label="Argus Raven Mascot"
    >
      <svg
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="raven-mascot-svg"
      >
        <defs>
          {/* Obsidian feather gradients */}
          <linearGradient id="raven-base" x1="20" y1="10" x2="100" y2="110" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1e1f29" />
            <stop offset="50%" stopColor="#111218" />
            <stop offset="100%" stopColor="#08090d" />
          </linearGradient>

          <linearGradient id="raven-sheen" x1="30" y1="20" x2="90" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3d4052" />
            <stop offset="40%" stopColor="#252733" />
            <stop offset="100%" stopColor="#12131a" />
          </linearGradient>

          <linearGradient id="raven-rim" x1="10" y1="10" x2="60" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#e8bd67" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#e8bd67" stopOpacity="0" />
          </linearGradient>

          {/* Golden Eye Gradient */}
          <radialGradient id="eye-radiance" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fff3d1" />
            <stop offset="40%" stopColor="#f5d78f" />
            <stop offset="75%" stopColor="#d49a24" />
            <stop offset="100%" stopColor="#684103" />
          </radialGradient>

          {/* Mystic Glow filter */}
          <filter id="raven-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <filter id="eye-bloom" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="2.5" result="glow" />
            <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 2 0" />
            <feMerge>
              <feMergeNode in="glow" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Outer Moonlight Aura Ring */}
        <circle cx="60" cy="60" r="54" className="raven-aura-ring" />

        {/* Back feather crest / Crown plumage */}
        <path
          d="M62 14 L75 25 L88 20 L82 35 L96 36 L86 48 L98 55 L82 62 L94 75 L74 76 L68 96 L58 84 L46 98 L48 80 L32 86 L38 70 L22 72 L32 58 L14 56 L30 46 L18 36 L34 35 L26 22 L44 26 Z"
          fill="#0c0d12"
          stroke="#262836"
          strokeWidth="1.2"
        />

        {/* Secondary Feather Facets */}
        <path
          d="M60 22 L72 32 L65 42 L80 44 L70 56 L82 64 L68 70 L76 82 L60 82 L54 72 L42 78 L46 64 L34 68 L38 56 L26 56 L36 46 L28 38 L40 40 L38 28 L50 32 Z"
          fill="url(#raven-base)"
          stroke="#353849"
          strokeWidth="0.8"
        />

        {/* Head Contour & Neck Muscles */}
        <path
          d="M52 28 C64 26 78 34 82 46 C86 58 78 72 68 80 C60 86 52 88 44 86 C50 78 54 70 52 60 C50 50 44 42 46 34 C48 30 50 28 52 28 Z"
          fill="url(#raven-sheen)"
        />

        {/* Razor Curved Beak - Upper & Lower Mandible */}
        {/* Upper Beak */}
        <path
          d="M74 44 C84 46 98 52 110 60 C100 65 88 67 76 66 C73 58 72 50 74 44 Z"
          fill="url(#raven-base)"
          stroke="#55586d"
          strokeWidth="1"
        />
        {/* Beak Highlight Ridge */}
        <path
          d="M75 46 C86 48 97 53 107 59 C98 60 88 58 78 54 Z"
          fill="#6b6f87"
          opacity="0.6"
        />
        {/* Lower Beak */}
        <path
          d="M76 66 C85 66 94 64 100 61 C92 68 82 71 72 71 C73 69 75 67 76 66 Z"
          fill="#12131a"
          stroke="#3d4052"
          strokeWidth="0.8"
        />

        {/* Cheek Plumes & Brow */}
        <path
          d="M60 38 C68 36 74 40 76 46 C74 54 68 58 60 56 C56 50 58 42 60 38 Z"
          fill="#1c1e28"
          stroke="#41455a"
          strokeWidth="0.8"
        />

        {/* Brow Ridge (Intimidating / Focused Look) */}
        <path
          d="M58 44 C64 42 70 43 74 47 C70 48 64 47 58 44 Z"
          fill="#303344"
        />

        {/* The Eye of Argus - Glowing Cyber-Gothic Iris */}
        <g className="raven-eye-group">
          {/* Sclera & Eye socket shadow */}
          <ellipse cx="66" cy="48" rx="7" ry="5.5" fill="#08090d" />
          
          {/* Glowing Iris */}
          <circle cx="66" cy="48" r="4.2" fill="url(#eye-radiance)" filter="url(#eye-bloom)" className="raven-iris-glow" />
          
          {/* Slit / Intelligent Pupil */}
          <ellipse cx="66.2" cy="48" rx="1.6" ry="3.6" fill="#06070a" className="raven-pupil" />
          
          {/* Catchlight (Life / Reflection) */}
          <circle cx="64.8" cy="46.5" r="1.1" fill="#ffffff" />
          <circle cx="67.5" cy="49.5" r="0.6" fill="#ffffff" opacity="0.8" />
        </g>

        {/* Golden Rim Accent along the nape */}
        <path
          d="M48 26 C58 24 70 30 74 38"
          stroke="url(#raven-rim)"
          strokeWidth="2"
          strokeLinecap="round"
          filter="url(#raven-glow)"
        />

        {/* Cybernetic Argus Markings (Subtle geometric tech runes on feathers) */}
        <path
          d="M42 52 L48 58 L44 66"
          stroke="#e8bd67"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeDasharray="2 3"
          opacity="0.65"
          className="raven-tech-rune"
        />
        <path
          d="M34 62 L40 66 L36 74"
          stroke="#e8bd67"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeDasharray="2 3"
          opacity="0.45"
          className="raven-tech-rune"
        />
      </svg>
    </div>
  );
}
