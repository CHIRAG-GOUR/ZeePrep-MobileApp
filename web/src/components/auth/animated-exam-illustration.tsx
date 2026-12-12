"use client";

import { motion } from "framer-motion";
import { C as TK, motion as M } from "@/lib/design-tokens";

// Same bob as the app character (design/tokens.json motion spec).
const idleBob = { y: [0, -M.distance.bobIdle, 0], transition: { duration: (M.duration.idleLoop * 2) / 1000, repeat: Infinity, ease: "easeInOut" as const } };
const activeBob = { y: [0, -M.distance.bobActive, 0], transition: { duration: (M.duration.activeLoop * 2) / 1000, repeat: Infinity, ease: "easeInOut" as const } };


interface AnimatedExamIllustrationProps {
  isHoveringForm?: boolean;
}

export function AnimatedExamIllustration({ isHoveringForm = false }: AnimatedExamIllustrationProps) {
  return (
    <div className="w-full max-w-xl aspect-[4/3] relative flex items-center justify-center p-4 select-none">
      <svg
        viewBox="0 0 800 600"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-xl overflow-visible"
      >
        <defs>
          {/* Gradients */}
          <linearGradient id="sandGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fdb813" />
            <stop offset="100%" stopColor="#ffc83b" />
          </linearGradient>
          <linearGradient id="clipboardGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={TK.white} />
            <stop offset="100%" stopColor={TK.canvas} />
          </linearGradient>
          <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* ================= 1. ROTATING GEARS IN BACKGROUND ================= */}
        {/* Large Gear Top Center */}
        <motion.g
          animate={{ rotate: 360 }}
          transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
          style={{ transformOrigin: "340px 110px" }}
        >
          <path
            d="M340 70 L346 82 A40 40 0 0 1 358 87 L371 84 L377 95 L366 104 A40 40 0 0 1 368 118 L380 123 L377 136 L363 134 A40 40 0 0 1 354 143 L358 156 L345 160 L338 148 A40 40 0 0 1 324 146 L313 154 L305 143 L315 132 A40 40 0 0 1 312 118 L299 115 L301 101 L314 102 A40 40 0 0 1 323 92 L317 79 L329 73 L338 83 A40 40 0 0 1 340 70 Z"
            fill={TK.slate200}
          />
          <circle cx="340" cy="110" r="18" fill={TK.slate200} />
          <circle cx="340" cy="110" r="10" fill={TK.canvas} />
        </motion.g>

        {/* Medium Gear Left Center */}
        <motion.g
          animate={{ rotate: -360 }}
          transition={{ duration: 18, repeat: Infinity, ease: "linear" }}
          style={{ transformOrigin: "90px 320px" }}
        >
          <path
            d="M90 290 L94 299 A30 30 0 0 1 103 303 L113 300 L117 309 L109 316 A30 30 0 0 1 110 327 L119 331 L116 340 L105 338 A30 30 0 0 1 98 345 L101 355 L91 358 L86 349 A30 30 0 0 1 76 347 L67 353 L61 344 L69 336 A30 30 0 0 1 67 325 L57 323 L59 312 L69 313 A30 30 0 0 1 76 305 L71 295 L80 291 L87 299 A30 30 0 0 1 90 290 Z"
            fill={TK.slate200}
          />
          <circle cx="90" cy="320" r="12" fill={TK.canvas} />
        </motion.g>

        {/* Small Gear Right Top */}
        <motion.g
          animate={{ rotate: 360 }}
          transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
          style={{ transformOrigin: "640px 170px" }}
        >
          <circle cx="640" cy="170" r="22" stroke={TK.slate300} strokeWidth="6" strokeDasharray="6 4" fill="none" />
          <circle cx="640" cy="170" r="8" fill={TK.slate200} />
        </motion.g>

        {/* ================= 2. SPARKLES / STARS ================= */}
        {/* Green Star Top Left */}
        <motion.path
          d="M60 180 Q60 195 45 195 Q60 195 60 210 Q60 195 75 195 Q60 195 60 180 Z"
          fill={TK.green500}
          animate={{ scale: [0.8, 1.25, 0.8], opacity: [0.6, 1, 0.6] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "60px 195px" }}
        />

        {/* Indigo Star Top Middle */}
        <motion.path
          d="M260 100 Q260 110 250 110 Q260 110 260 120 Q260 110 270 110 Q260 110 260 100 Z"
          fill={TK.primary}
          animate={{ scale: [1, 0.7, 1], rotate: [0, 90, 0] }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "260px 110px" }}
        />

        {/* Orange Star Right Side */}
        <motion.path
          d="M710 270 Q710 282 698 282 Q710 282 710 294 Q710 282 722 282 Q710 282 710 270 Z"
          fill="#f96d41"
          animate={{ scale: [0.7, 1.3, 0.7], opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
          style={{ transformOrigin: "710px 282px" }}
        />

        {/* ================= 3. CLIPBOARD / TEST SHEET ================= */}
        <g id="clipboard">
          <rect x="315" y="75" width="260" height="425" rx="16" fill={TK.slate300} opacity="0.4" />
          <rect x="310" y="70" width="260" height="420" rx="16" fill="url(#clipboardGrad)" stroke={TK.slate200} strokeWidth="4" />

          {/* Orange Top Header Band */}
          <rect x="310" y="70" width="260" height="36" rx="12" fill="#f96d41" />
          {/* Dark Clip Handle */}
          <rect x="380" y="60" width="120" height="22" rx="6" fill="#22242a" />
          <rect x="390" y="66" width="100" height="10" rx="3" fill="#f96d41" />

          <circle cx="340" cy="130" r="10" fill={TK.slate200} />
          <rect x="360" y="126" width="90" height="8" rx="4" fill={TK.slate300} />

          {/* Checkboxes Row 1 */}
          <motion.g
            whileHover={{ scale: 1.05 }}
            animate={{ scale: [1, 1.03, 1] }}
            transition={{ duration: 4, repeat: Infinity }}
            style={{ transformOrigin: "360px 180px" }}
          >
            <rect x="340" y="160" width="40" height="40" rx="8" fill="#ffc83b" />
            <path d="M350 180 L357 187 L371 171" stroke={TK.white} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          </motion.g>
          <rect x="395" y="172" width="130" height="8" rx="4" fill={TK.slate300} />
          <rect x="395" y="186" width="85" height="6" rx="3" fill={TK.slate200} />

          <motion.g
            whileHover={{ scale: 1.05 }}
            animate={{ scale: [1, 1.03, 1] }}
            transition={{ duration: 4, repeat: Infinity, delay: 1 }}
            style={{ transformOrigin: "490px 180px" }}
          >
            <rect x="470" y="160" width="40" height="40" rx="8" fill="#00b887" />
            <path d="M480 180 L487 187 L501 171" stroke={TK.white} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          </motion.g>

          <line x1="335" y1="225" x2="545" y2="225" stroke={TK.slate100} strokeWidth="3" strokeLinecap="round" />

          {/* Animated Growth Bar Chart Section */}
          <g id="chart">
            <rect x="340" y="300" width="22" height="60" rx="4" fill={TK.slate200} />
            <motion.rect
              x="372" y="270" width="22" height="90" rx="4" fill={TK.slate300}
              initial={{ height: 90, y: 270 }}
              animate={{ height: [80, 95, 80], y: [280, 265, 280] }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            />
            <rect x="404" y="310" width="22" height="50" rx="4" fill={TK.slate200} />
            <motion.rect
              x="436" y="250" width="22" height="110" rx="4" fill="#00b887" opacity="0.85"
              initial={{ height: 110, y: 250 }}
              animate={{ height: [100, 115, 100], y: [260, 245, 260] }}
              transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut", delay: 0.3 }}
            />
            <rect x="468" y="290" width="22" height="70" rx="4" fill={TK.slate300} />

            <motion.g
              animate={{ y: [-4, 4, -4], scale: [0.98, 1.03, 0.98] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
              style={{ transformOrigin: "450px 240px" }}
            >
              <path
                d="M400 270 L450 230 L475 242 L510 200"
                stroke="#ffc83b" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round"
              />
              <path d="M490 200 L510 200 L510 220" stroke="#ffc83b" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
            </motion.g>
          </g>
        </g>

        {/* ================= 4. GREEN CHECKMARK SPEECH BADGE (TOP RIGHT) ================= */}
        <motion.g
          animate={{ y: [-8, 6, -8], rotate: [-2, 3, -2] }}
          transition={{ duration: 3.5, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "640px 120px" }}
        >
          <circle cx="635" cy="115" r="40" fill="#00b887" />
          <path d="M600 135 L585 155 L615 145 Z" fill="#00b887" />
          <circle cx="635" cy="115" r="33" stroke={TK.white} strokeWidth="3" fill="none" opacity="0.4" />
          <path
            d="M617 115 L629 127 L653 103"
            stroke={TK.white} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round"
          />
        </motion.g>

        {/* ================= 5. ANIMATED HOURGLASS (RIGHT SIDE) ================= */}
        <g id="hourglass">
          <rect x="525" y="240" width="135" height="18" rx="6" fill="#f96d41" />
          <rect x="525" y="440" width="135" height="18" rx="6" fill="#f96d41" />

          <rect x="537" y="258" width="8" height="182" rx="3" fill="#22242a" />
          <rect x="642" y="258" width="8" height="182" rx="3" fill="#22242a" />

          <path
            d="M545 258 C545 310 580 340 592 349 C605 340 640 310 640 258 Z"
            fill={TK.white} opacity="0.6" stroke="#22242a" strokeWidth="4"
          />
          <path
            d="M545 440 C545 388 580 358 592 349 C605 358 640 388 640 440 Z"
            fill={TK.white} opacity="0.6" stroke="#22242a" strokeWidth="4"
          />

          <motion.path
            d="M552 270 C552 310 580 335 592 345 C605 335 632 310 632 270 Z"
            fill="url(#sandGradient)"
            animate={{ scaleY: [1, 0.25, 1], y: [0, 20, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "592px 345px" }}
          />

          <motion.line
            x1="592" y1="345" x2="592" y2="425"
            stroke="#ffc83b" strokeWidth="4" strokeLinecap="round" strokeDasharray="6 4"
            animate={{ strokeDashoffset: [20, 0] }}
            transition={{ duration: 0.5, repeat: Infinity, ease: "linear" }}
          />

          <motion.path
            d="M555 435 C565 405 585 395 592 395 C600 395 620 405 630 435 Z"
            fill="url(#sandGradient)"
            animate={{ scaleY: [0.4, 1.1, 0.4] }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "592px 435px" }}
          />
        </g>

        {/* ================= 6. GREEN BINDER BLOCK (ON FLOOR) ================= */}
        <g id="binder">
          <rect x="250" y="490" width="240" height="50" rx="8" fill="#00b887" />
          <rect x="330" y="502" width="40" height="10" rx="2" fill={TK.white} />
          <rect x="330" y="518" width="40" height="10" rx="2" fill={TK.white} />
        </g>

        {/* ================= 7. STANDING LESSONFORGE AVATAR (EXCITED ON HOVER / SAD WHEN NOT HOVERED) ================= */}
        <motion.g
          id="standing-character"
          animate={isHoveringForm ? activeBob : idleBob}
        >
          {/* --- STANDING LEGS (INDIGO #4F46E5) --- */}
          {/* Left Leg */}
          <path d="M 125 350 L 105 530" stroke={TK.primary} strokeWidth="32" strokeLinecap="round" />
          <path d="M 120 350 L 100 530" stroke={TK.white} strokeWidth="2" strokeDasharray="5 5" opacity="0.8" />
          
          {/* Right Leg */}
          <path d="M 175 350 L 175 530" stroke={TK.primary} strokeWidth="32" strokeLinecap="round" />
          <path d="M 170 350 L 170 530" stroke={TK.white} strokeWidth="2" strokeDasharray="5 5" opacity="0.8" />

          {/* --- SHOES (DARK SLATE #1E293B FLAT ON FLOOR) --- */}
          <path d="M 75 530 L 125 530 L 130 550 L 65 550 Z" fill={TK.slate800} />
          <rect x="65" y="546" width="65" height="8" rx="2" fill={TK.white} />

          <path d="M 150 530 L 200 530 L 205 550 L 140 550 Z" fill={TK.slate800} />
          <rect x="140" y="546" width="65" height="8" rx="2" fill={TK.white} />

          {/* --- TORSO (BRIGHT GREEN SHIRT #4ADE80) --- */}
          <path d="M 110 200 L 190 200 L 185 360 L 105 360 Z" fill={TK.green400} />
          <path d="M 125 200 L 135 290" stroke={TK.green500} strokeWidth="2.5" />
          <path d="M 175 200 L 165 300" stroke={TK.green500} strokeWidth="2.5" />

          {/* --- LAPTOP HELD IN HANDS (DISPLAY FACING HIM - LEFT/UP TOWARDS HIS EYES!) --- */}
          {/* Left Arm holding Laptop Base */}
          <path d="M 115 220 L 85 290 L 155 310" stroke={TK.green400} strokeWidth="20" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M 155 310 L 170 310" stroke={TK.orange300} strokeWidth="12" strokeLinecap="round" />

          {/* Right Arm: Reaching towards form when hovered, or typing on laptop when not hovered */}
          {isHoveringForm ? (
            <motion.g animate={{ rotate: [-5, 15, -5] }} transition={{ duration: 0.4, repeat: Infinity }}>
              <path d="M 185 210 L 255 190" stroke={TK.green400} strokeWidth="22" strokeLinecap="round" />
              <path d="M 255 190 L 275 185" stroke={TK.orange300} strokeWidth="10" strokeLinecap="round" />
            </motion.g>
          ) : (
            <g>
              <path d="M 185 220 L 225 285 L 185 310" stroke={TK.green400} strokeWidth="20" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M 185 310 L 195 315" stroke={TK.orange300} strokeWidth="12" strokeLinecap="round" />
            </g>
          )}

          {/* LAPTOP: Base horizontal at y=300. Lid hinges at right (x=240) and opens UP & LEFT (x=175) so GLOWING BLUE SCREEN FACES HIM (LEFT)! */}
          <motion.g
            animate={{ rotate: [-1, 1, -1] }}
            transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "170px 300px" }}
          >
            {/* Dark Back Lid Outer Casing (Facing Right/Out) */}
            <path d="M 240 305 L 180 240 L 188 234 L 248 299 Z" fill="#22242a" />
            
            {/* Glowing Blue Screen Display Surface (FACING LEFT DIRECTLY AT HIS FACE!) */}
            <path d="M 235 303 L 182 244 L 176 250 L 229 307 Z" fill={TK.sky400} />
            <path d="M 225 298 L 186 252 L 182 256 L 221 302 Z" fill="#7dd3fc" />

            {/* Glowing light beam radiating from screen face directly towards his face (left/up) */}
            <path d="M 180 248 L 230 300 L 155 210 Z" fill={TK.sky400} opacity="0.2" />

            {/* Laptop Keyboard Base */}
            <rect x="145" y="300" width="95" height="12" rx="4" fill="#22242a" />
          </motion.g>

          {/* --- STANDING HEAD, FACE & INDIGO HAIR (#4F46E5) --- */}
          <motion.g
            animate={isHoveringForm ? { rotate: [-10, 15, -10] } : { rotate: [-2, 2, -2], y: [0, 2, 0] }}
            transition={isHoveringForm ? { duration: 0.4, repeat: Infinity } : { duration: 3, repeat: Infinity }}
            style={{ transformOrigin: "150px 150px" }}
          >
            {/* Neck (Skin #FDBA74) */}
            <rect x="140" y="165" width="22" height="38" fill={TK.orange300} />

            {/* Head (Skin #FDBA74) */}
            <circle cx="150" cy="140" r="28" fill={TK.orange300} />
            
            {/* Ears */}
            <circle cx="122" cy="140" r="6" fill={TK.orange300} />
            <circle cx="178" cy="140" r="6" fill={TK.orange300} />

            {/* Nose pointing right towards screen */}
            <path d="M 152 138 L 158 143 L 152 145" stroke={TK.slate800} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />

            {/* DYNAMIC FACE EXPRESSION: SAD vs. EXCITED */}
            {isHoveringForm ? (
              /* EXCITED MODE (Wide happy smile & excited eyes!) */
              <g>
                {/* Excited Open Smile */}
                <path d="M 142 150 C 142 165 164 165 164 150 Z" fill={TK.red500} stroke={TK.slate800} strokeWidth="1.5" />
                {/* Excited > < eyes */}
                <path d="M 136 136 L 142 130 L 136 124" stroke={TK.slate800} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                <path d="M 164 136 L 158 130 L 164 124" stroke={TK.slate800} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              </g>
            ) : (
              /* SAD MODE (Downward sad mouth & droopy sad eyes!) */
              <g>
                {/* Sad Downward Curved Mouth */}
                <path d="M 142 158 Q 153 148 164 158" stroke={TK.slate800} strokeWidth="2.5" strokeLinecap="round" fill="none" />
                {/* Sad Droopy Eyebrows / Eyes */}
                <path d="M 136 130 Q 142 136 148 132" stroke={TK.slate800} strokeWidth="2" strokeLinecap="round" fill="none" />
                <circle cx="142" cy="136" r="3" fill={TK.slate800} />
                
                <path d="M 158 132 Q 164 136 170 130" stroke={TK.slate800} strokeWidth="2" strokeLinecap="round" fill="none" />
                <circle cx="164" cy="136" r="3" fill={TK.slate800} />

                {/* Cute Sad Teardrop on cheek */}
                <circle cx="168" cy="146" r="2.5" fill={TK.sky400} />
              </g>
            )}

            {/* LessonForge Style Indigo Hair (#4F46E5) */}
            <path
              d="M 120 125 C 120 85 180 85 175 125 C 185 130 165 142 155 136 Z"
              fill={TK.primary}
            />
          </motion.g>
        </motion.g>

        {/* ================= 8. "EXAM" SPEECH BUBBLE (ABOVE LAPTOP & CHARACTER) ================= */}
        <motion.g
          animate={{
            y: [-7, 5, -7],
            scale: [0.97, 1.03, 0.97]
          }}
          transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "210px 100px" }}
        >
          <rect x="155" y="80" width="115" height="58" rx="16" fill="#00b887" filter="url(#glow)" opacity="0.15" />
          <rect x="155" y="80" width="115" height="58" rx="16" fill="#00b887" />
          <path d="M 205 138 L 215 155 L 225 138 Z" fill="#00b887" />
          <text
            x="212" y="118"
            fill={TK.white}
            fontSize="22"
            fontWeight="900"
            fontFamily="system-ui, -apple-system, sans-serif"
            textAnchor="middle"
            letterSpacing="0.5"
          >
            Exam
          </text>
        </motion.g>

        {/* Floor Line Accent */}
        <line x1="40" y1="550" x2="760" y2="550" stroke={TK.slate800} strokeWidth="4" strokeLinecap="round" />
        <line x1="120" y1="570" x2="240" y2="570" stroke={TK.slate300} strokeWidth="4" strokeLinecap="round" />
        <line x1="480" y1="570" x2="620" y2="570" stroke={TK.slate300} strokeWidth="4" strokeLinecap="round" />
      </svg>
    </div>
  );
}
