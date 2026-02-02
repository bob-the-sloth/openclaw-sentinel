

# Click on Agent Skill to View Details or Filter

Add interactive skill items in the Agent Overview that allow users to click on a skill to either view its full details in a modal or navigate to the main Skills panel filtered by that skill's category.

---

## Overview

When viewing an agent's skills in the Overview tab, clicking on a skill will:
1. Open a **detail dialog** showing the skill's full information (description, requirements, version, author)
2. Provide a **"View in Skills Panel"** button that navigates to the main dashboard Skills tab filtered by that skill's category

This provides two interaction paths:
- **Quick view**: See all details without leaving the page
- **Deep dive**: Jump to the full Skills management panel pre-filtered

---

## Technical Approach

### Strategy: Dialog + URL Navigation

1. **Skill Detail Dialog**: Use the existing shadcn Dialog component to show full skill information when clicked
2. **Filter Navigation**: Use URL query parameters to navigate to the Skills tab with a category filter pre-applied

```text
URL format: /?tab=skills&category=llm
```

---

## Implementation Details

### 1. Create SkillDetailDialog Component

A reusable dialog component to display full skill details:

```text
src/components/agent/SkillDetailDialog.tsx

Props:
- skill: Skill | null
- open: boolean
- onOpenChange: (open: boolean) => void
- onViewInPanel?: (skill: Skill) => void

Content:
- Skill icon and name (header)
- Full description
- Category badge
- Version and author info
- Requirements list with status indicators
- Enabled/disabled status
- "View in Skills Panel" button
```

### 2. Update AgentSkills Component

Add click handlers and dialog state:

```text
Changes to AgentSkills.tsx:
1. Add state for selected skill and dialog open
2. Make skill items clickable (cursor-pointer)
3. Open dialog on click with selected skill
4. Add navigation handler for "View in Panel" button
5. Render SkillDetailDialog with selected skill
```

Key logic:
```text
const [selectedSkill, setSelectedSkill] = useState<Skill | null>(null);
const navigate = useNavigate();

const handleSkillClick = (skill: Skill) => {
  setSelectedSkill(skill);
};

const handleViewInPanel = (skill: Skill) => {
  navigate(`/?tab=skills&category=${skill.category}`);
};
```

### 3. Update Dashboard to Handle URL Parameters

Read tab and category from URL:

```text
Changes to Dashboard.tsx:
1. Read 'tab' param to set initial mainTab
2. Read 'category' param to pass to SkillsPanel
3. Pass initialCategory prop to SkillsPanel
```

### 4. Update SkillsPanel to Accept Initial Category

Pre-select category filter from URL:

```text
Changes to SkillsPanel.tsx:
1. Accept initialCategory prop
2. Use initialCategory as initial state for selectedCategory
3. Clear URL param after applying filter (optional)
```

---

## Component: SkillDetailDialog

```text
Layout:

+----------------------------------------+
|  [X]                                   |
|                                        |
|  🍌  Nano Banana Pro                   |
|  ──────────────────────────────────    |
|                                        |
|  High-performance LLM skill powered    |
|  by Claude 3.5 Sonnet for complex      |
|  reasoning tasks.                      |
|                                        |
|  Category:  [LLM]                      |
|  Status:    ● Enabled                  |
|  Version:   2.1.0                      |
|  Author:    OpenClaw                   |
|                                        |
|  Requirements                          |
|  ✓ ANTHROPIC_API_KEY (api_key)         |
|                                        |
|  [View in Skills Panel]                |
+----------------------------------------+
```

---

## File Changes

### New Files

| File | Description |
|------|-------------|
| `src/components/agent/SkillDetailDialog.tsx` | Modal dialog showing full skill details |

### Modified Files

| File | Changes |
|------|---------|
| `src/components/agent/AgentSkills.tsx` | Add click handlers, dialog state, render SkillDetailDialog |
| `src/components/dashboard/Dashboard.tsx` | Read tab/category URL params, pass initialCategory to SkillsPanel |
| `src/components/dashboard/SkillsPanel.tsx` | Accept initialCategory prop for pre-filtering |

---

## User Experience

### Flow A: View Skill Details
1. User is on Agent Detail page → Overview tab → Skills panel
2. User clicks on a skill (e.g., "Nano Banana Pro")
3. Dialog opens with full skill information
4. User can read details and close dialog

### Flow B: Navigate to Skills Panel
1. User is on Agent Detail page → Overview tab → Skills panel
2. User clicks on a skill
3. Dialog opens with skill details
4. User clicks "View in Skills Panel" button
5. Browser navigates to `/?tab=skills&category=llm`
6. Dashboard loads with Skills tab active and "LLM" category pre-selected
7. User sees all LLM skills filtered

---

## Visual Design

### Skill Item Hover State
- Add subtle scale effect on hover
- Cursor changes to pointer
- Slight brightness increase

### Dialog Styling
- Use existing Dialog components from shadcn
- Icon prominently displayed at top
- Clear section separation
- Green checkmark / red X for requirement status
- Primary button for navigation action

---

## Implementation Steps

1. Create `SkillDetailDialog.tsx` component with full skill display
2. Update `AgentSkills.tsx` to add click handler and dialog state
3. Update `Dashboard.tsx` to read `tab` and `category` URL params
4. Update `SkillsPanel.tsx` to accept and use `initialCategory` prop
5. Add hover effects and cursor styling to skill items
6. Test dialog opens with correct skill data
7. Test navigation filters Skills panel correctly

