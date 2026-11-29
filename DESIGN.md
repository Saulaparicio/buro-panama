# Buró Panamá — Editorial Architecture Design System (DESIGN.md)

## 1. Atmosphere & Philosophy
- **Density:** 5 (Daily App Balanced) — Generous white space, clear architectural hierarchy.
- **Variance:** 7 (Offset Asymmetric) — Intentional editorial composition, balanced asymmetry.
- **Motion:** 6 (Fluid CSS & Weighted Springs) — Refined micro-interactions with spring physics (`stiffness: 100, damping: 20`).
- **Brand Essence:** Quiet luxury workspace, atelier and executive club in Panama City.

## 2. Color Palette
- **Deep Charcoal / Off-Black (Primary Foundation):** `#11171D`
- **Buró Yellow (Singular High-Contrast Accent):** `#FDE910`
- **Soft Paper Canvas (Background Base):** `#FBFBFA`
- **Surface Pure (Card Interiors):** `#FFFFFF`
- **Stone Border (Hairline Dividers):** `#E2E8F0` / `#E7E5E4`
- **Muted Caption (Tertiary Text):** `#78716C`
- **Status Emerald:** `#10B981` (Confirmed / Active)
- **Status Amber:** `#F59E0B` (Pending)
- **Status Rose:** `#EF4444` (Cancelled)
- *Banned:* Neon purple gradients, generic blues, pure `#000000` text.

## 3. Typography Architecture
- **Headline Font:** Manrope / Plus Jakarta Sans (Bold, 800, tracking -0.02em, uppercase architectural labels).
- **Body Font:** Plus Jakarta Sans (Regular 400 & Medium 500, relaxed leading 1.6).
- **Label / Monospace:** Plus Jakarta Sans uppercase tracking 0.25em, JetBrains Mono for reference codes (`RES-XXXXXX`).

## 4. Components & Elevation
- **Cards:** Crisp rounded corners (`rounded-2xl`), subtle border (`border border-stone-200/80`), soft ambient shadow (`shadow-sm`), zero harsh drop-shadows.
- **Buttons:** Solid `#11171D` with `#FDE910` or `#FFFFFF` typography. Subtle scale on hover (`scale-[1.02]`) and active feedback.
- **Badges:** Pill badges (`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider`).
- **Empty States:** Composed editorial layouts with architectural icons, subdued typography, and direct CTA actions.

## 5. Layout & Navigation
- Max-width content constraint (`max-w-7xl mx-auto`).
- Floating bottom executive dock with glassmorphism (`backdrop-blur-xl bg-[#11171D]/95`).
- Multi-column layouts cleanly collapse to single-column on mobile viewports (< 768px).
