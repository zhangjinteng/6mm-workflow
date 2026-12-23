# Pet Action Packs Implementation Plan

**Goal:** Add AFK-RPG's authorized character to `/pets` with idle, move, attack, combat stance and hurt feedback while retaining single-image pets.

**Architecture:** A validated `pet.json` manifest maps action names to raster frames. Built-in assets and imported ZIP packages share the same loader and PixiJS AnimatedSprite renderer. An independent action state machine owns attack completion, combat mode and hurt feedback; the existing movement state machine retains position and jumping. Imported archives are stored in the existing IndexedDB profile.

**Tech Stack:** PixiJS 8, existing JSZip/Zod, Next.js client components, node:test, Playwright.

## Scope and Decisions

- The user confirmed on 2026-11-23 that authorization was obtained for the original artwork. Record provenance and preserve the upstream rights notice. This does not relicense the assets or grant downstream redistribution rights.
- Import only the original PNG assets, not the Godot gameplay code. Preserve full-frame canvases and consistent anchors; never independently trim animation frames.
- Keep the current kitten as the default to avoid replacing saved user content. Add an explicit AFK hero selector.
- Manifest requires idle/move/attack/combat clips. Hurt is a timed red tint, optionally combined with a hurt clip. Attack and hurt do not loop; movement/idle/combat do.
- Scene click triggers attack for action-pack pets, jump for single images. Space remains jump; J attacks, H triggers hurt, C toggles combat; form fields and shortcuts remain excluded.
- Imported ZIP packages contain `pet.json` at the root plus PNG/JPEG/WebP frames only. Reject unsafe paths, remote URLs, missing files, excessive file counts, decompression output, pixel budgets and unequal frame dimensions.
- Original frame quality is preserved: duplicate frames, pose differences and outfit differences already present upstream must not be represented as newly generated smooth animation.

## Tasks

1. Add manifest validation, bounded archive extraction, source provenance and action-state tests.
2. Add PixiJS action clips with atomic texture swaps, manual ticker updates, pause, interruption, mirroring and cleanup.
3. Add hero selection, ZIP import/export, action controls and persisted profiles without breaking single-image upload.
4. Verify unit tests, browser pixels/actions/persistence/import failures, responsive layouts, lint, typecheck and build.

## Verification Results

- `pnpm test`: 158 tests passed, including eight action/manifest/archive/asset consistency checks.
- `pnpm test:pets`: all 14 existing single-image browser checks passed.
- `pnpm test:pet-actions`: 12 action browser checks passed, including real frame progression, one-shot completion, combat restoration, hurt interruption, pause, ZIP persistence, invalid imports, optional hurt clips, mobile layout and switching back to a single image.
- Inspected desktop and 390/320-pixel mobile screenshots. The original artwork renders without importing any Godot runtime. Browser tests reported no page errors.
- Lint, typecheck, production build and `git diff --check` passed.
- Kept the existing service on port 16080 running. No Git commit or push was performed.
