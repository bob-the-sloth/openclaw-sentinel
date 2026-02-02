

# Dark Mode Toggle Implementation

Add a beautiful, animated dark mode toggle to the MetricsHeader with smooth theme transitions across the entire application.

---

## Overview

Implement a theme toggle button in the header that smoothly transitions between light and dark modes. The toggle will feature Motion animations for the icon swap and leverage the existing CSS variable system for seamless color transitions.

---

## Current State

The project already has:
- Complete light/dark CSS variable definitions in `index.css`
- Tailwind configured with `darkMode: ["class"]`
- `next-themes` package installed
- Global smooth transitions for theme changes in `App.css`

Missing:
- `ThemeProvider` wrapping the application
- Theme toggle component
- Integration in the header

---

## Implementation Steps

### Step 1: Add ThemeProvider to App.tsx

Wrap the application with `next-themes` ThemeProvider:

```text
import { ThemeProvider } from 'next-themes'

<ThemeProvider attribute="class" defaultTheme="system" enableSystem>
  {/* existing app content */}
</ThemeProvider>
```

### Step 2: Create ThemeToggle Component

Build a reusable, animated toggle button:

```text
src/components/ThemeToggle.tsx

Features:
- Sun/Moon icons with smooth rotation/scale animations
- Uses framer-motion for icon transitions
- Tooltip showing current theme
- Accessible button with aria-label
```

Animation details:
- Sun icon rotates 180deg and scales down when switching to dark
- Moon icon rotates in from opposite direction
- AnimatePresence for smooth enter/exit
- Spring physics for natural feel

### Step 3: Integrate into MetricsHeader

Add the toggle to the right side of the header, between the time display and the online/offline status:

```text
Current: Time | Divider | Online Status
Updated: Time | Divider | ThemeToggle | Divider | Online Status
```

---

## Component Design

### ThemeToggle Visual States

Light mode (sun visible):
- Sun icon with rays
- Warm yellow/amber tint on hover
- Rotates slightly on hover

Dark mode (moon visible):
- Moon icon with stars accent
- Cool blue/purple tint on hover
- Gentle glow effect

### Animation Sequence

```text
Click toggle:
1. Current icon scales down (0.5) and rotates (180deg)
2. Current icon fades out
3. New icon fades in from rotated position
4. New icon scales up (1) and rotates to upright
5. Background colors smoothly transition (200ms)
```

---

## Files to Modify

1. **src/App.tsx** - Add ThemeProvider wrapper
2. **src/components/ThemeToggle.tsx** - New animated toggle component
3. **src/components/dashboard/MetricsHeader.tsx** - Integrate toggle button
4. **src/App.css** - Enhance theme transition smoothness (optional tweaks)

---

## Technical Details

### ThemeProvider Configuration

```text
attribute="class"      - Apply theme via class on html element
defaultTheme="system"  - Respect OS preference initially
enableSystem={true}    - Enable system theme detection
disableTransitionOnChange={false} - Allow smooth transitions
```

### Icon Animation Props

```text
Sun:
- initial: { rotate: 90, scale: 0 }
- animate: { rotate: 0, scale: 1 }
- exit: { rotate: -90, scale: 0 }

Moon:
- initial: { rotate: -90, scale: 0 }
- animate: { rotate: 0, scale: 1 }
- exit: { rotate: 90, scale: 0 }
```

---

## Accessibility

- Button has `aria-label` describing action ("Switch to dark mode" / "Switch to light mode")
- Keyboard accessible (Enter/Space to toggle)
- Focus ring matches accent color
- Icons are decorative (aria-hidden)

---

## Result

After implementation:
- Users can toggle between light/dark themes
- System preference is respected by default
- Smooth 200ms transitions for all colors
- Satisfying icon animation on toggle
- Theme persists across page refreshes (localStorage)

