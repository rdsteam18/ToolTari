# ToolTari

Browser-first PDF, image, audio/video, text and utility tools. This is the React/Vite project deployed separately from the static Netlify version. Keep existing original files; compare outputs before replacing important documents.

## Run
Use Node 24. `npm ci`; `npm run dev` (prepares local OCR data); `npm run build`; `npm test`. For real browser integration checks, install Playwright Chromium and FFmpeg, run dev on port 4178, then `TEST_OCR=1 npm run test:browser`. The CI workflow repeats the build, Node, browser, generated search pages and Firebase backend simulation tests.

## Architecture and responsible processing
- Typed registry plus tool-specific instructions, limitations, and crawler-readable generated HTML.
- Shared validate → preprocess → processor → output check → filename pipeline. Default downloads are original basename plus _ToolTari, actual extension; multi-file image operations use bounded local batches.
- File formats are checked with signatures, size limits, and supported extensions. Browser file inputs are not retained in permanent history; the homepage passes an ephemeral File in memory to the selected tool.
- Local PDF.js, Tesseract and single-thread FFmpeg load on demand. No automatic cloud OCR cleanup. PDF Protect requires AES-256 password encryption. Unlock and Instagram download are unavailable rather than falsely advertised. PDF to Word extracts text; PDF to PowerPoint renders pages as images. Basic DOCX to PDF supports Latin text only, not exact layout. Search PDF/outline writing are local helpers, not generative AI.
- New Firebase backend is separate and not production-configured. See `workers/tooltari-firebase/README.md`. Logging preserves aggregates, not file contents. Payments remain disabled until real verification and explicit setup. Browser processing cannot be securely metered without a trusted server or other controlled execution. Admin settings and account panels require actual authentication configuration.
- Executable third-party advertising is not loaded into this file-processing SPA by default; the ads.txt verification record is retained. Reintroduce ads only with an isolated information-page architecture that does not expose file input to third-party scripts.
- Domain migration checklist: `docs/DOMAIN_MIGRATION.md`. Build-time `VITE_SITE_URL` accepts the validated current or new ToolTari origin.

## Tests
Synthetic fixtures only, no actual customer files or protected music/media. Node tests verify PDF counts, ZIP duplicate names, file signatures, password protection, Base64, QR, filename branding and input validation. Chromium tests verify actual PDF/image/FFmpeg/OCR processors, mobile downloads, homepage handoff, layout, contact, and account safety. Public YouTube lookup uses a synthetic mocked response in tests, not a downloaded third-party media file.
