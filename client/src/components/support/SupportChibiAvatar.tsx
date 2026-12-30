import React from 'react';

/**
 * Positioned behind SupportImpactCard (z-[5]) so torso and head peek organically from
 * behind the top border, allowing gentle head nods, happy eye squint/blinks, and
 * excitement stroke scaling while hands stay locked to the card border.
 * Anchor formula: card top border maps cleanly to SVG y = 112 in viewBox(0..160 x 0..132)
 * via bottom-full + translateY(15.1515%).
 */
export const SupportChibiBack: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute right-4 sm:right-7 z-[5] w-[96px] sm:w-[112px] lg:w-[116px] aspect-[160/132] bottom-full translate-y-[15.1515%] select-none"
    >
      <svg
        viewBox="0 0 160 132"
        className="h-full w-full overflow-visible support-svg-anim"
        fill="none"
      >
        <defs>
          <radialGradient id="chibiSkinGrad" cx="46%" cy="38%" r="62%">
            <stop offset="0%" stopColor="#F5C3A2" />
            <stop offset="68%" stopColor="#E6A983" />
            <stop offset="100%" stopColor="#D18E67" />
          </radialGradient>
          <linearGradient id="chibiHairGrad" x1="25%" y1="0%" x2="75%" y2="100%">
            <stop offset="0%" stopColor="#262930" />
            <stop offset="55%" stopColor="#16181C" />
            <stop offset="100%" stopColor="#0E1013" />
          </linearGradient>
          <linearGradient id="chibiPoloGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#1C1F24" />
            <stop offset="100%" stopColor="#101215" />
          </linearGradient>
          <radialGradient id="chibiBlush" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FF7C8A" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#FF7C8A" stopOpacity="0" />
          </radialGradient>
          <filter id="chibiSoftShadow" x="-15%" y="-15%" width="130%" height="130%">
            <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#000000" floodOpacity="0.32" />
          </filter>
        </defs>

        <g className="support-chibi-peek" filter="url(#chibiSoftShadow)">
          {/* Shoulders & Black Polo Shirt extending below y=112 cleanly behind card */}
          <path
            d="M42 132 L46 109 C48 100 57 96 67 96 L93 96 C103 96 112 100 114 109 L118 132 Z"
            fill="url(#chibiPoloGrad)"
            stroke="#0A0B0D"
            strokeWidth="1.5"
          />

          {/* Polo Collar + Subtle Emerald Accent Trim */}
          <path
            d="M66 96 L79 113 L92 96"
            fill="#14171A"
            stroke="var(--support-emerald)"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M62 97 L72 109 L78 103 L69 94 Z"
            fill="#20242A"
            stroke="#0F1114"
            strokeWidth="1"
          />
          <path
            d="M98 97 L88 109 L82 103 L91 94 Z"
            fill="#20242A"
            stroke="#0F1114"
            strokeWidth="1"
          />

          {/* Neck + Soft Chin Shadow */}
          <rect x="70" y="84" width="20" height="16" rx="7" fill="#D5956F" />
          <path d="M71 86 Q80 93 89 86" fill="#BA7B57" opacity="0.65" />

          {/* Independent Head Pivot so torso/hands stay anchored on card */}
          <g className="support-chibi-head-pivot">
            {/* Three Emerald Excitement Strokes */}
            <g className="support-chibi-strokes">
              <path
                d="M121 30 L130 20"
                stroke="var(--support-emerald)"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M126 40 L139 36"
                stroke="var(--support-emerald)"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M125 50 L135 51"
                stroke="var(--support-emerald)"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            </g>

            {/* Ears */}
            <circle cx="43" cy="61" r="7.5" fill="#E3A57E" stroke="#C5845E" strokeWidth="1.2" />
            <path d="M41.5 59.5 Q43.5 61 42 63.5" stroke="#B67652" strokeWidth="1.3" strokeLinecap="round" />
            <circle cx="117" cy="61" r="7.5" fill="#E3A57E" stroke="#C5845E" strokeWidth="1.2" />
            <path d="M118.5 59.5 Q116.5 61 118 63.5" stroke="#B67652" strokeWidth="1.3" strokeLinecap="round" />

            {/* Face Base */}
            <path
              d="M44 55 C44 33 60 24 80 24 C100 24 116 33 116 55 C116 77 101 91 80 91 C59 91 44 77 44 55 Z"
              fill="url(#chibiSkinGrad)"
              stroke="#C5845E"
              strokeWidth="1.1"
            />

            {/* Light Trimmed Beard & Jaw Contour */}
            <path
              d="M45.5 59 C46.5 78 60.5 90.5 80 90.5 C99.5 90.5 113.5 78 114.5 59 L112.5 58 C110 72 99 80 80 80 C61 80 50 72 47.5 58 Z"
              fill="#23252A"
              opacity="0.88"
            />
            {/* Soft Beard Texture Shading */}
            <path
              d="M65 84.5 Q80 89 95 84.5"
              stroke="#141619"
              strokeWidth="1.4"
              strokeLinecap="round"
              opacity="0.45"
            />

            {/* Rosy Cheeks */}
            <ellipse cx="56" cy="66" rx="8.5" ry="5" fill="url(#chibiBlush)" />
            <ellipse cx="104" cy="66" rx="8.5" ry="5" fill="url(#chibiBlush)" />

            {/* Eyebrows */}
            <path
              d="M52 46 Q59.5 41.5 67 45"
              stroke="#17191D"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M93 45 Q100.5 41.5 108 46"
              stroke="#17191D"
              strokeWidth="2.8"
              strokeLinecap="round"
            />

            {/* Cheerful Closed Crescent Eyes (with micro squint-blink) */}
            <g className="support-chibi-eyes">
              <path
                d="M53.5 57.5 Q60 49.5 66.5 57.5"
                stroke="#181A1F"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M93.5 57.5 Q100 49.5 106.5 57.5"
                stroke="#181A1F"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
            </g>

            {/* Cute Small Nose */}
            <path
              d="M78 60 Q80 63.2 82.2 61"
              stroke="#BA7C58"
              strokeWidth="1.8"
              strokeLinecap="round"
            />

            {/* Mustache Framing Smile */}
            <path
              d="M66.5 67.5 Q73.5 63.5 80 66 Q86.5 63.5 93.5 67.5"
              stroke="#23252A"
              strokeWidth="2.5"
              strokeLinecap="round"
              opacity="0.9"
            />

            {/* Wide Happy Open Smile */}
            <path
              d="M67 69.5 Q80 68 93 69.5 C92.5 80 86.5 84.5 80 84.5 C73.5 84.5 67.5 80 67 69.5 Z"
              fill="#7A2226"
              stroke="#5C191C"
              strokeWidth="1"
            />
            {/* Upper Teeth Arc */}
            <path
              d="M69 70 Q80 68.8 91 70 L90 73.2 Q80 74.2 70 73.2 Z"
              fill="#FFFFFF"
            />
            {/* Warm Tongue */}
            <path
              d="M72.5 80.5 Q80 75 87.5 80.5 C85 83.4 82.5 84 80 84 C77.5 84 75 83.4 72.5 80.5 Z"
              fill="#F27986"
            />

            {/* Short Styled Black Hair with Swept Top Volume */}
            <path
              d="M42 54 C40 35 50 18 76 15 C84 14 96 16 105 21 C111 19 116 23 114 29 C120 35 120 46 117 55 C115 51 113 43 108 38 C100 32 91 34 83 32 C76 30 68 35 59 35 C51 35 46 44 45 55 Z"
              fill="url(#chibiHairGrad)"
            />
            {/* Subtle Hair Texture Sweeps */}
            <path
              d="M56 26 C67 20 82 20 96 24"
              stroke="#3A3F4B"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.6"
            />
            <path
              d="M72 28 C82 24 94 25 103 29"
              stroke="#3A3F4B"
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity="0.45"
            />
          </g>
        </g>
      </svg>
    </div>
  );
};

/**
 * Anchored in front of SupportImpactCard (z-20) along y = 112 so both hands stay firmly
 * curled over the upper card border regardless of head tilt or hover celebration.
 */
export const SupportChibiHands: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute right-4 sm:right-7 z-20 w-[96px] sm:w-[112px] lg:w-[116px] aspect-[160/132] bottom-full translate-y-[15.1515%] select-none"
    >
      <svg
        viewBox="0 0 160 132"
        className="h-full w-full overflow-visible"
        fill="none"
      >
        <defs>
          <linearGradient id="chibiHandSkin" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#F5C3A2" />
            <stop offset="100%" stopColor="#DC9D77" />
          </linearGradient>
          <filter id="chibiHandShadow" x="-20%" y="-20%" width="140%" height="150%">
            <feDropShadow dx="0" dy="2" stdDeviation="1.8" floodColor="#000000" floodOpacity="0.38" />
          </filter>
        </defs>

        <g filter="url(#chibiHandShadow)">
          {/* Left Cuff + Curled Gripping Fingers */}
          <path
            d="M36 112 C36 105 42 103 48 103 C53 103 57 106 57 112 Z"
            fill="#191C21"
            stroke="var(--support-emerald)"
            strokeWidth="1.2"
            strokeOpacity="0.55"
          />
          <rect
            x="38"
            y="108.5"
            width="18.5"
            height="10.5"
            rx="5.2"
            fill="url(#chibiHandSkin)"
            stroke="#BA7C58"
            strokeWidth="1.1"
          />
          <line x1="43.5" y1="112" x2="43.5" y2="117.5" stroke="#BA7C58" strokeWidth="1" strokeLinecap="round" />
          <line x1="48" y1="112" x2="48" y2="117.5" stroke="#BA7C58" strokeWidth="1" strokeLinecap="round" />
          <line x1="52.2" y1="112" x2="52.2" y2="117" stroke="#BA7C58" strokeWidth="1" strokeLinecap="round" />

          {/* Right Cuff + Curled Gripping Fingers */}
          <path
            d="M103 112 C103 106 107 103 112 103 C118 103 124 105 124 112 Z"
            fill="#191C21"
            stroke="var(--support-emerald)"
            strokeWidth="1.2"
            strokeOpacity="0.55"
          />
          <rect
            x="103.5"
            y="108.5"
            width="18.5"
            height="10.5"
            rx="5.2"
            fill="url(#chibiHandSkin)"
            stroke="#BA7C58"
            strokeWidth="1.1"
          />
          <line x1="108" y1="112" x2="108" y2="117" stroke="#BA7C58" strokeWidth="1" strokeLinecap="round" />
          <line x1="112.2" y1="112" x2="112.2" y2="117.5" stroke="#BA7C58" strokeWidth="1" strokeLinecap="round" />
          <line x1="116.6" y1="112" x2="116.6" y2="117.5" stroke="#BA7C58" strokeWidth="1" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  );
};
