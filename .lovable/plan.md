

# Add Breadcrumb Navigation to Agent Details

Replace the current "Back to Dashboard" button with a proper breadcrumb navigation that provides clear context and easier navigation from the agent details page.

---

## Overview

The current Agent Header has a simple "Back to Dashboard" button. This enhancement replaces it with a breadcrumb navigation that:
1. Shows the full navigation path: **Dashboard > Agents > [Agent Name]**
2. Uses the existing shadcn/ui Breadcrumb components
3. Provides clickable links for each level
4. Maintains the animated entrance effect

---

## Current vs New Design

```text
CURRENT:
+------------------------------------------+
|  < Back to Dashboard                     |
|                                          |
|  🤖  Agent Name                          |
+------------------------------------------+

NEW:
+------------------------------------------+
|  Dashboard  /  Agents  /  Agent Name     |
|                                          |
|  🤖  Agent Name                          |
+------------------------------------------+
```

---

## Implementation Details

### Update AgentHeader Component

Replace the Button with Breadcrumb components:

```text
Changes to AgentHeader.tsx:

1. Import breadcrumb components:
   - Breadcrumb, BreadcrumbList, BreadcrumbItem
   - BreadcrumbLink, BreadcrumbPage, BreadcrumbSeparator

2. Import Link from react-router-dom (for client-side navigation)

3. Replace the Button with:
   <Breadcrumb>
     <BreadcrumbList>
       <BreadcrumbItem>
         <BreadcrumbLink asChild>
           <Link to="/">Dashboard</Link>
         </BreadcrumbLink>
       </BreadcrumbItem>
       <BreadcrumbSeparator />
       <BreadcrumbItem>
         <BreadcrumbLink asChild>
           <Link to="/">Agents</Link>
         </BreadcrumbLink>
       </BreadcrumbItem>
       <BreadcrumbSeparator />
       <BreadcrumbItem>
         <BreadcrumbPage>{agent.identity.name}</BreadcrumbPage>
       </BreadcrumbItem>
     </BreadcrumbList>
   </Breadcrumb>

4. Keep the motion wrapper for animation
```

### Breadcrumb Structure

| Level | Text | Link | Notes |
|-------|------|------|-------|
| 1 | Dashboard | `/` | Links to main dashboard |
| 2 | Agents | `/` | Links to dashboard (agents sidebar) |
| 3 | Agent Name | None | Current page (non-clickable) |

---

## Visual Design

- Uses existing breadcrumb styling from shadcn/ui
- ChevronRight separators between items
- Muted text color for links, foreground color for current page
- Hover effect on clickable items
- Wrapped in motion.div for consistent animations

---

## File Changes

### Modified Files

| File | Changes |
|------|---------|
| `src/components/agent/AgentHeader.tsx` | Replace back button with breadcrumb navigation |

---

## Accessibility

- Proper `aria-label="breadcrumb"` on nav element
- `aria-current="page"` on current page item
- Semantic list structure (ol/li)
- Keyboard navigable links

---

## Implementation Steps

1. Add imports for Breadcrumb components and Link from react-router-dom
2. Remove the current Button-based back navigation
3. Add Breadcrumb with three items: Dashboard, Agents, and Agent Name
4. Use `asChild` pattern with Link for proper client-side navigation
5. Keep motion wrapper for entrance animation

