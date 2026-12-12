# Rules for AI assistants working in this repository

**This is the live Newman Plastic Surgery site. Nothing here may break.**

## Hard rules (set by the project owner)

1. **Do not write, edit, generate or delete code or site content** (anything under `redesign-v1/`, `server/`, `original/`, `redesign*/`, `index.html`, `render.yaml`, `package.json`) **unless the owner has given specific permission in the current chat.** Discussing, planning, reading and reviewing are always fine.
2. **Do not commit, push, open pull requests, or merge** anything to this repository (any branch, `main` especially) without the owner's explicit, specific permission for that action. Permission for one step is not permission for the next.
3. **Never push to `main` or trigger a deploy.** Changes to `main` go live. If code is ever approved, develop it on a separate branch, keep it undeployed, and let the owner review before anything is merged.
4. If a request is ambiguous about whether to change code, **ask first**. When in doubt, do nothing and ask.
5. Do not run scripts that modify files, the server, or the deployment (builds, generators such as `redesign-v1/tools/*`, `git` writes) without permission.

## What is always allowed

- Reading files and answering questions.
- Proposing designs, specs and plans in chat.
- Editing **this file** only when the owner asks.

## Recently completed

- **Case import** (Admin > Import Case) is built, tested and live. It imports before/after cases and photos from a folder (`cases.json` plus photos). Format, rules and the AI prompt are in `docs/CASE-IMPORT.md`. Changes to it still need the owner's permission like everything else.

## Open work awaiting approval

- None at the moment.
