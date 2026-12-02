# Changelog — figma-screens-audit

- 0.2.0 (2026-12-02): a selection scopes the walk (`covered`, `selected`, `run(exempt, only)`); screens off the walk are named as dropped; `scripts/session.mjs` runs the stage from a session through `figma_execute`.
- 0.1.1 (2026-12-02): each defect row carries every layer's node id (`nodes`), beyond the eight its text names, so Audit lite's Fixing rows reaches them all.
- 0.1.0 (2026-12-02): first version, the Screens stage of figma-project-audit: per-screen defects, and each component's use against its description's Usage and Don't lines. Cases S1–S3.
