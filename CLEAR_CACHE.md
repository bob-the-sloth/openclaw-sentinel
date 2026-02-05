# Clear Browser Cache and localStorage

## Manual Steps Required

The browser is caching old JavaScript code and localStorage has old settings. Follow these steps:

1. **Open Browser DevTools** (F12 or Cmd+Option+I)

2. **Open Console tab**

3. **Clear localStorage** - Copy and paste this command:

   ```javascript
   localStorage.clear();
   console.log("✅ localStorage cleared");
   ```

4. **Clear all cache** - Right-click the refresh button (while DevTools is open) and select:
   - **"Empty Cache and Hard Reload"** (Chrome/Cursor)
   - OR manually: DevTools > Application tab > Storage > "Clear site data"

5. **Close and reopen the browser tab**

6. **Navigate to** (paste in address bar):

   ```
   http://localhost:8080/?gatewayUrl=wss%3A%2F%2Fminimac.tail7248b9.ts.net&token=540737c58554b691ff63197499a2f9ba4fd5e194d7c560ae
   ```

7. **Check the DevTools Console** - you should see debug logs appearing

8. Wait for connection attempt and tell me the result
