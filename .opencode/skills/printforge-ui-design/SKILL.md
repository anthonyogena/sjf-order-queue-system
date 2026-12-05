---
name: printforge-ui-design
description: Enforce PrintForge visual identity, brand asset usage, routing, industrial studio color tokens, and responsive kiosk/staff console layout standards.
---

# PrintForge UI Design & Brand Standards

## 1. Brand Identity & Logo Usage
- Always refer to the application as **PrintForge** (Print, 3D Printing & CNC Fabrication Queue). Never use legacy names such as `Campus Print, 3D & CNC Lab`.
- Render the brand logo using `<PrintForgeBrand variant="mark" | "lockup" />`.
- `<PrintForgeBrand />` loads `/printforge-mark.svg` (when `variant="mark"`) or `/printforge-logo.svg` (when `variant="lockup"`) from `frontend/public/` and falls back on `onError` to the inline geometric extruder-nozzle-over-anvil SVG + two-tone **PrintForge** wordmark (`#0F172A` deep slate + `#D97706` warm amber).
- Never replace the brand mark with generic icons (such as `Wrench`, `Hammer`, or `Cog`).
- Keep `frontend/public/favicon.svg` aligned with the extruder-nozzle-over-anvil mark and `<title>` branded to **PrintForge**.

## 2. Industrial Studio Palette & Typography
- **Canvas & Surfaces:** Crisp off-white canvas `#F8FAFC`, elevated white panels `#FFFFFF`, deep slate `#0F172A` for primary text/actions, warm amber `#D97706` for brand accents.
- **Category Color Coding:**
  - **Document Print:** Cobalt Blue (`#2563EB`)
  - **Photo Batch:** Violet (`#7C3AED`)
  - **3D Print:** Amber (`#D97706`)
  - **CNC Milling:** Emerald (`#059669`)
- **Technical Monospace:** Apply `JetBrains Mono` (`font-mono tabular-nums`) for all Ticket IDs, Batch Codes, durations, timers, PHP (`₱`) prices, and OS scheduling metrics (`AT`, `BT`, `WT`, `TAT`).

## 3. Navigation & Content Purity
- **No inline explanatory clutter on `/`:**
  - Clicking **"How Queue Order Works"** in the header navigates to `/how-it-works` (`HowItWorksPage.tsx`) with a prominent **`← Back to PrintForge Kiosk`** button.
  - Never render collapsible inline queue explanations on `/`, and never render `"Pure SJF: shortest estimated duration runs first; ties break by arrival time"` on the Live Lab Queue & Pickup Board.
- **No `240 min` cap labels:** Never show `"240 min cap"` or `"0 / 240 min"` anywhere in the Customer Self-Service Kiosk.
- **Staff Route:** Replace open technician links with **`Staff Sign In`** routing to `/staff` (`/operator` must redirect/resolve to `/staff`). Show `Staff ID` + **`Sign Out`** in the header when authenticated.

## 4. Kiosk & Staff Console Layout Architecture
- **Kiosk Checkout (`/`):** Preset cards open a Configuration Drawer/Modal (`Configure & Add`); items in the Checkout Cart are clickable to re-open and inspect/edit specs before submission.
- **3-Column Staff Console (`/staff`):** Keep the workspace clean with `grid-cols-1 lg:grid-cols-3` (`Queued Jobs`, `In Progress`, `Ready for Pickup`), moving Walk-In Intake and Pickup Archive into header slide-over drawers/modals.
- **Responsive Integrity:** Verify zero horizontal overflow and ≥44px touch targets across `390px` (mobile), `768px` (tablet), and `1440px` (desktop).
