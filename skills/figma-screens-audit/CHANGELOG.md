# Changelog — figma-screens-audit

- 0.2.0 (2026-12-02): a selection scopes the walk: `covered` (a selected screen, the screen a selected layer is in, every screen in a selected section), `selected` (of those, the ones the walk reaches, the rest named as dropped; none in a library), `run(exempt, only)` naming the screens it walked.
- 0.1.1 (2026-12-02): each defect row carries every layer's node id (`nodes`), beyond the eight its text names, so Audit lite's Fixing rows reaches them all.
- 0.1.0 (2026-12-02): first version, the Screens stage of figma-project-audit: per-screen defects, and each component's use against its description's Usage and Don't lines. Cases S1–S3.
