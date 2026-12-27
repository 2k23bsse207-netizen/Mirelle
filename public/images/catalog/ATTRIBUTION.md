# Mirelle Catalog Photography Attribution

Every catalog entry across Face Shapes (6), Hairstyles (15), Eyewear (12), and Beards (5) is served from local, optimized image files stored inside `/public/` (no external hotlinks).

## 1. Real CC0 Photography (Nappy — Creative Commons Zero)
Licensed under [Nappy License / CC0](https://nappy.co/license) (free for personal and commercial use, downloaded locally and optimized).

| Catalog ID | Local File | Original Source | License |
| --- | --- | --- | --- |
| `defined-coily-taper` (Hairstyle) | `/images/catalog/hairstyles/defined-coily-taper.jpg` | `https://nappy.co/photo/woman-in-studio-portrait+ISQvgi7hK3gA8DfQJQc-U` (`images.nappy.co/photo/ISQvgi7hK3gA8DfQJQc-U.jpg`) | CC0 / Nappy License |
| `fuller-lower-jaw` (Beard) | `/images/catalog/beards/fuller-lower-jaw.jpg` | `https://nappy.co/photo/male-portrait+yqe9a0XhPuEbR1jJH3GHa` (`images.nappy.co/photo/yqe9a0XhPuEbR1jJH3GHa.jpg`) | CC0 / Nappy License |
| `structured-rectangle` (Eyewear) | `/images/catalog/eyewear/structured-rectangle.jpg` | `https://nappy.co/photo/male-portrait+MAa023BNp212G1miDe2OL` (`images.nappy.co/photo/MAa023BNp212G1miDe2OL.jpg`) | CC0 / Nappy License |

## 2. Existing Mirelle Repository Editorial Assets
Already bundled inside the original imported repository (`/public/images/` and `/public/editorial/`). Reused cleanly across distinct catalog entries with zero duplicates.

| Catalog ID | Local File |
| --- | --- |
| `collarbone-layered-lob` (Hairstyle) | `/images/hairstyle_editorial_bob_1797877638087.jpg` |
| `curtain-bangs-waves` (Hairstyle) | `/images/hairstyle_editorial_waves_1797877640358.jpg` |
| `french-chin-bob` (Hairstyle) | `/images/campaign_hair_french_bob_1797878911336.jpg` |
| `shoulder-blunt-wave` (Hairstyle) | `/images/campaign_hair_curls_editorial_1797878912495.jpg` |
| `low-tucked-chignon` (Hairstyle) | `/images/hero_editorial_portrait_1797877636778.jpg` |
| `layered-wolf-shag` (Hairstyle) | `/editorial/style_hair_atelier_43_1798110776267.jpg` |
| `slim-round-wire` (Eyewear) | `/images/eyewear_bronze_frames_1797877639685.jpg` |
| `soft-oval` (Eyewear) | `/images/eyewear_acetate_tortoise_1797877638955.jpg` |
| `classic-square` (Eyewear) | `/editorial/mirelle_optical_frame_still_1797882345348.jpg` |
| `short-boxed-stubble` (Beard) | `/editorial/style_grooming_atelier_43_1798110777521.jpg` |
| `side-balanced-trim` (Beard) | `/images/campaign_mens_grooming_1797878915243.jpg` |

## 3. Custom Mirelle Studio Editorial Plates (Generated Locally)
Because third-party stock search APIs (Openverse, Wikimedia Commons, StockSnap, Unsplash, Pexels) were rate-limited or blocked from the build container, the remaining 24 exact silhouette/shape entries were generated locally via AI Studio's image generation tool to maintain Mirelle's warm travertine/ivory studio lighting, accurate silhouette matching, and zero broken hotlinks or mismatched stock photos.

- **Face Shapes (6)**: `oval`, `round`, `square`, `heart`, `diamond`, `oblong` → `/images/catalog/shapes/<id>.jpg`
- **Hairstyles (8)**: `long-internal-layers`, `textured-side-crop`, `swept-pixie-taper`, `french-textured-crop`, `classic-taper-cut`, `modern-quiff-part`, `swept-flow-medium`, `soft-butterfly-layers` → `/images/catalog/hairstyles/<id>.jpg`
- **Eyewear (8)**: `soft-cat-eye`, `classic-browline`, `tailored-aviator`, `hex-geometric`, `sculpted-butterfly`, `crystal-transparent`, `oversized-frame`, `rimless-minimalist` → `/images/catalog/eyewear/<id>.jpg`
- **Beards (2)**: `angular-tailored-beard`, `rounded-chin-taper` → `/images/catalog/beards/<id>.jpg`
