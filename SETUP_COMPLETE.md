# Codespace & VS Code Setup Complete ✅

The **time-management-calculator** repository is now fully configured for development.

## What Was Set Up

### 📦 Dependencies
- ✅ Installed/updated all npm packages
- ✅ Fixed critical security vulnerability in Vite (upgraded from 8.3.6 → 8.4.5)
- ✅ All tests passing (43 tests across 4 files)
- ✅ Build verified (TypeScript + Vite production bundle)

### ⚙️ VS Code Configuration
Created `.vscode/` with:
- **settings.json** — TypeScript, linter, and editor preferences
- **extensions.json** — Recommended extensions for the project
- **tasks.json** — 5 npm scripts as VS Code tasks (dev, build, test, test:watch, lint)
- **launch.json** — Chrome debugger configuration
- **README.md** — Quick start guide

### 🐳 Codespace Configuration
Created `.devcontainer/` with:
- **devcontainer.json** — Container image (Node.js 22), extensions, port forwarding (5173, 4173)
- Auto-runs `npm install` on first creation
- GitHub CLI included for gh commands

## Quick Start

### 1️⃣ Start Development
```bash
# Option A: Use VS Code task (Ctrl+Shift+P → "npm: dev")
# Option B: Terminal
npm run dev
```
👉 Opens http://localhost:5173

### 2️⃣ Watch Tests
```bash
npm run test:watch
```
Or use: `Ctrl+Shift+P` → "npm: test watch"

### 3️⃣ Build for Production
```bash
npm run build
```
Output: `dist/` folder (deployed to GitHub Pages via `.github/workflows/deploy.yml`)

### 4️⃣ Lint Code
```bash
npm run lint
```
Uses **oxlint** (fast, built into VS Code settings)

## Key Project Files to Know

| File | Purpose |
|------|---------|
| `docs/reference/spreadsheet-spec.md` | 📖 Source of truth for all formulas & behavior |
| `src/lib/calc.ts` | 🧮 Pure calculation functions (no React) |
| `src/lib/calc.test.ts` | ✅ Tests that verify spreadsheet logic |
| `src/components/` | ⚛️ React components (PlanCard, StatusCard, etc.) |
| `src/lib/plan.ts` | 📋 Data normalization & localStorage migration |
| `vite.config.ts` | ⚡ Vite config (base: './', SPA, no router) |

## Development Tips

### 🔍 TypeScript IntelliSense
- Workspace TypeScript: ✅ Configured (uses local `node_modules/typescript`)
- If IntelliSense stalls: `Ctrl+Shift+P` → "TypeScript: Restart TS Server"

### 🎯 Data Persistence
- localStorage keys: `tmc.plan.v2`, `tmc.status.v1`, `tmc.ui.v1`
- Automatic migration from `v1` to `v2` for plan data

### 🎨 Styling
- Bootstrap 5 (via npm)
- CSS modules not used (global styles in components)

### 🚀 Codespace
Ports 5173 (dev) and 4173 (preview) auto-forward with notifications

## Verification Checklist

- [x] Dependencies installed, no vulnerabilities
- [x] TypeScript compilation clean (tsc --noEmit)
- [x] All 43 tests passing
- [x] Build succeeds (Vite + minified output ~370KB gzip)
- [x] Linter runs clean (oxlint)
- [x] VS Code workspace configured
- [x] Codespace dev container configured
- [x] Ready for development!

## Next Steps

1. Open `.vscode/README.md` for keyboard shortcuts
2. Run `npm run dev` to start coding
3. Changes hot-reload automatically
4. Run tests in watch mode while developing
5. Push changes → GitHub Actions runs CI + deploys to Pages

Happy coding! 🎉
