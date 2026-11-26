# Skills

Found with `npx skills find` on 2026-11-25. The core set is installed at project level (D7) in `.claude/skills/`, with versions pinned in `skills-lock.json` at the project root. Both live outside `toolbox/` because Claude Code and the skills CLI only look there. Install anything else only after user approval.

Install command (project level, run from project root): `npx skills add <package> -y -a claude-code`. Restore from lock file: `npx skills install`.

Before installing a third-party skill, read its SKILL.md on skills.sh. Skills are instructions the agent follows, so treat them like code you run.

## Core set (installed)

| Package | Covers | Step | Installs | Repo stars | Status |
|---------|--------|------|----------|-----------|--------|
| `gamedev-skills/awesome-gamedev-agent-skills@roguelike` | Run structure, meta-progression, procedural content | 2, 5, 6 | 14.7K | 11K | Installed 2026-11-25, SKILL.md reviewed |
| `gamedev-skills/awesome-gamedev-agent-skills@game-feel` | Juice, feedback, handling feel | 4, 7 | 21.5K | 11K | Installed 2026-11-25, SKILL.md reviewed |
| `gamedev-skills/awesome-gamedev-agent-skills@level-design` | Stage layout, pacing, difficulty curves | 5 | 17.9K | 11K | Installed 2026-11-25, SKILL.md reviewed |
| `gamedev-skills/awesome-gamedev-agent-skills@game-ui-ux` | HUD, menus, mobile UI | 7 | 21.4K | 11K | Installed 2026-11-25, SKILL.md reviewed |
| `gamedev-skills/awesome-gamedev-agent-skills@audio-design` | Engine sound, SFX, music direction | 7 | 17.3K | 11K | Installed 2026-11-25, SKILL.md reviewed |
| `gamedev-skills/awesome-gamedev-agent-skills@performance-optimization` | Frame budget, mobile perf | 3, 8 | 17.4K | 11K | Installed 2026-11-25, SKILL.md reviewed |
| `cloudai-x/threejs-skills@threejs-fundamentals` | Three.js scene, renderer, loop | 3 | 27K | 4.4K | Installed 2026-11-25, SKILL.md reviewed |
| `cloudai-x/threejs-skills@threejs-shaders` | Custom shaders for the PS1 look | 3, 7 | 24.8K | 4.4K | Installed 2026-11-25, SKILL.md reviewed |
| `mengto/skills@build-mobile-threejs-games` | Mobile Three.js games, touch input | 3, 4, 8 | 2K | 8.3K | Installed 2026-11-25, SKILL.md reviewed |
| `gamedev-skills/awesome-gamedev-agent-skills@create-game-assets` | Art direction, asset families, licence/provenance records, tiling and contact-sheet QA | Graphics pass, 7 | 17.1K | 11K | Installed 2026-11-25, SKILL.md reviewed (its QA scripts need Pillow, not installed; ImageMagick does the same checks) |

## Optional

| Package | Covers | Step | Installs | Repo stars | Note |
|---------|--------|------|----------|-----------|------|
| `gamedev-skills/awesome-gamedev-agent-skills@game-ai` | Rival/ghost AI | 6 | 17.1K | 11K | Not needed: no cars on the road, no ghosts (D31, D39) |
| `cloudai-x/threejs-skills@threejs-materials` | Materials, textures | 3 | 24K | 4.4K | Overlaps with shaders |
| `cloudai-x/threejs-skills@threejs-interaction` | Input handling | 4 | 22.6K | 4.4K | Overlaps with mobile skill |
| `majidmanzarpour/threejs-game-skills@threejs-game-ui-designer` | In-game UI on Three.js | 7 | 4.5K | 2.9K | Alternative to game-ui-ux |
| `arjun988/blender-skills@visual-console-eras` | Console-era visual styles (PS1 reference) | 2 | 701 | 4.9K | Blender-oriented; useful for the art bible only |

## Already available locally (no install)

| Skill | Use |
|-------|-----|
| `grilling` | Step 0 question queue |
| `creative-writing-muse` | Step 2 scenario, setting, co-driver lines |
| `idea-sparring` | Stress-test design choices |
| `lean-build` | Steps 3–7 feature builds |

## Searched, nothing good found

- Vehicle physics / racing: best hits have under 400 installs or target Godot/Unreal. Plan: custom arcade physics, no skill.
- Game narrative: all hits under 200 installs. Plan: `creative-writing-muse`.
- PS1 / retro shader: no dedicated skill with real usage. Plan: `threejs-shaders` + art bible in step 2.
- Fun stage / track design (searched 2026-11-25, step 5): `gamedev-skills/awesome-gamedev-agent-skills@procedural-gen` (16.6K installs, same repo as the core set) covers seeded RNG, dungeons, noise and seed sweeps, not what makes a road fun; `thedivergentai/game-dev-agentic-skills@godot-genre-racing` (336) is Godot laps/checkpoints; `jammyfu/open-game-skills@racing-design` (7) is race rules only. Plan: installed `level-design` (pacing) + web research.
