STALLION NEXUS 2.0 — ROOT-LAYOUT GITHUB FIX

This package is arranged to match a GitHub repository where files are uploaded directly to the repository root.

Upload/replace the files in this ZIP at the root of your repository (same level as index.html).
Keep these files together:
- index.html and the other .html pages
- styles.css
- main.js
- truck.svg

The HTML files now reference styles.css, main.js and truck.svg at the root.
Do not put these three files into an assets folder unless you also change the paths in every HTML page.

After upload, confirm GitHub Pages is publishing the main branch from /(root), then hard-refresh the site (Ctrl+F5).

Before replacing the live site, keep a backup of the previous repository state.
The onboarding form still requires configuration of its form endpoint/access key, as described in the original README/publishing notes.
