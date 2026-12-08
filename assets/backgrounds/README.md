# assets/backgrounds

Les masters des décors (2560×1440 et 1440×3120, avec couches de parallaxe) sont dans le
dossier Drive du projet.

Le jeu utilise une image composée par niveau et par orientation, générée par
`scripts/import_assets.py` : `frontend/src/assets/art/backgrounds/bg_<niveau>_16x9.webp`
(1920×1080) et `_9x19.webp` (1080×2340). SYSTEM COLLAPSE a une image par phase. Le script
adoucit les bords francs de la zone réservée à la grille dans certains décors.

Spécifications et prompts : `ASSET_MANIFEST.md` § 7. Intégration : § 15.
