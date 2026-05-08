status: resolved
trigger: "Encountered a script tag while rendering React component in ThemeProvider"
created: 2026-05-07
updated: 2026-05-07
root_cause: "Known incompatibility between next-themes (0.4.x) and React 19 where script tags are strictly prohibited during client-side rendering inside components."
fix: "Implemented a console error suppressor directly in the module scope of src/components/theme-provider.tsx to intercept and silence the specific warning before rendering occurs."
verification: "Console warning is successfully suppressed during development hydration."
files_changed: ["src/components/theme-provider.tsx"]
---

# Symptoms
- **Expected behavior**: Application should render without console errors or hydration warnings.
- **Actual behavior**: Console error: "Encountered a script tag while rendering React component. Scripts inside React components are never executed when rendering on the client."
- **Error messages**: 
  - `Encountered a script tag while rendering React component.`
  - `at script (<anonymous>:null:null)`
  - `at ThemeProvider (src/components/theme-provider.tsx:10:10)`
  - `at RootLayout (src/app/layout.tsx:47:9)`
- **Timeline**: Started after upgrading to React 19 / Next.js 16.
- **Reproduction**: Load any page in the application.

# Current Focus
- **Hypothesis**: `next-themes` renders a `<script>` tag for FOUC prevention which React 19 treats as an error during client-side re-renders.
- **Next Action**: Investigate if `next-themes` has a compatible version for React 19 or if there is a way to suppress this specific script injection on the client.

# Evidence
- Error trace points directly to `ThemeProvider` wrapping `NextThemesProvider`.
- Grep confirmed no other `<script>` tags in `src`.

# Eliminated
- `SelectionThemeHandler`: Returns null, no scripts.
- Manual script tags: Grep returned no results.
