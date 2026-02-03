
# Fix Build Errors in OpenClaw Gateway Integration

This plan addresses 5 TypeScript build errors across 4 files that arose from recent changes to the WebSocket connection and settings management system.

---

## Error Summary

| File | Line | Error | Cause |
|------|------|-------|-------|
| `useGatewayConnection.ts` | 27 | Missing properties in ConnectionInfo | New fields added to interface but not to initial state |
| `useOpenClawClient.ts` | 322, 351 | useEffect cleanup returns boolean | `Set.delete()` returns boolean, not void |
| `client.ts` | 209 | ConnectParams not assignable to Record | TypeScript interfaces lack implicit index signatures |
| `store.ts` | 61 | Expression not callable (never type) | Double-invocation of function causes type narrowing to never |

---

## Fix 1: useGatewayConnection.ts - Missing ConnectionInfo Properties

**Problem**: The `ConnectionInfo` interface now includes `devicePaired` and `policyTickIntervalMs`, but the initial state doesn't include them.

**Solution**: Add the missing properties to the initial state object.

```typescript
// Line 27-34: Add missing properties
const [connectionInfo, setConnectionInfo] = useState<ConnectionInfo>({
  status: 'disconnected',
  reconnectAttempts: 0,
  lastConnected: null,
  messagesReceived: 0,
  lastError: null,
  isDemoMode: true,
  devicePaired: false,           // Add this
  policyTickIntervalMs: null,    // Add this
});
```

---

## Fix 2: useOpenClawClient.ts - useEffect Cleanup Return Type

**Problem**: The `OpenClawStore.subscribe()` returns `() => boolean` (because `Set.delete()` returns boolean), but React's `useEffect` cleanup must return `void | Destructor` (where Destructor returns void).

**Solution**: Wrap the unsubscribe call to prevent returning the boolean.

```typescript
// Lines 322-348: Wrap cleanup to return void
useEffect(() => {
  let lastStatus = OpenClawStore.getState().connectionInfo.status;
  const unsubscribe = OpenClawStore.subscribe(() => {
    // ... existing logic
  });
  return () => {
    unsubscribe();  // Call but don't return the boolean
  };
}, [refreshAll, scheduleReconnect]);

// Lines 351-362: Same fix
useEffect(() => {
  let lastStatus = OpenClawStore.getState().connectionInfo.status;
  const unsubscribe = OpenClawStore.subscribe(() => {
    // ... existing logic
  });
  return () => {
    unsubscribe();
  };
}, [settings.deviceToken]);
```

---

## Fix 3: client.ts - ConnectParams Type Compatibility

**Problem**: TypeScript interfaces don't have implicit index signatures, so `ConnectParams` (an interface) cannot be assigned to `Record<string, unknown>`.

**Solution**: Spread the params object to convert it to a plain object with an implicit index signature.

```typescript
// Line 209: Spread to create Record-compatible object
await this.call('connect', { ...params });
```

**Alternative approach** (if preferred): Change `ConnectParams` from `interface` to `type` in protocol.ts:

```typescript
// In protocol.ts - change interface to type
export type ConnectParams = {
  role: 'operator' | 'agent' | 'node';
  scopes?: string[];
  // ... rest of properties
};
```

---

## Fix 4: store.ts - StateUpdater Function Logic

**Problem**: The `setState` method has a logic error where `nextPartial` could be a function, but then line 61 tries to call it again conditionally, causing TypeScript to narrow the type to `never`.

**Current problematic code**:
```typescript
setState = (updater: StateUpdater) => {
  const nextPartial = typeof updater === 'function' ? updater(this.state) : updater;
  const nextState = {
    ...this.state,
    ...(typeof nextPartial === 'function' ? nextPartial(this.state) : nextPartial),
  } as OpenClawState;
  // ...
};
```

**Issue**: After line 58, `nextPartial` is already evaluated (it's never a function anymore). But line 61 checks `typeof nextPartial === 'function'` again, which TypeScript knows is impossible, resulting in `never`.

**Solution**: Remove the redundant function check since `nextPartial` is already resolved.

```typescript
setState = (updater: StateUpdater) => {
  const nextPartial = typeof updater === 'function' ? updater(this.state) : updater;
  const nextState = {
    ...this.state,
    ...nextPartial,
  } as OpenClawState;
  this.state = nextState;
  this.listeners.forEach((listener) => listener());
};
```

---

## Files to Modify

| File | Changes |
|------|---------|
| `src/hooks/useGatewayConnection.ts` | Add `devicePaired` and `policyTickIntervalMs` to initial state |
| `src/hooks/useOpenClawClient.ts` | Wrap subscribe cleanup functions to return void |
| `src/openclaw/client.ts` | Spread params object for Record compatibility |
| `src/openclaw/store.ts` | Remove redundant function check in setState |

---

## Technical Details

### TypeScript Interface vs Type Alias

TypeScript interfaces are "open" (can be extended) and don't have implicit index signatures. Type aliases are "closed" and do have implicit index signatures when they only contain known properties.

```typescript
// Interface - NO implicit index signature
interface Foo { bar: string }
const foo: Foo = { bar: 'baz' };
// foo is NOT assignable to Record<string, unknown>

// Type alias - HAS implicit index signature  
type Foo = { bar: string }
const foo: Foo = { bar: 'baz' };
// foo IS assignable to Record<string, unknown>
```

This is why spreading `{ ...params }` works - it creates a new plain object with an implicit index signature.

### React useEffect Cleanup

React's useEffect expects cleanup functions to return `void`, not a boolean or any other value:

```typescript
// Wrong - returns boolean
useEffect(() => {
  return someSet.delete(item); // Returns boolean!
}, []);

// Correct - returns void
useEffect(() => {
  return () => {
    someSet.delete(item); // Called, but not returned
  };
}, []);
```

---

## Implementation Order

1. Fix `store.ts` first (most fundamental, affects other files)
2. Fix `useGatewayConnection.ts` (add missing properties)
3. Fix `client.ts` (spread params for type compatibility)
4. Fix `useOpenClawClient.ts` (cleanup return types)

All fixes are independent and can be applied in parallel.
