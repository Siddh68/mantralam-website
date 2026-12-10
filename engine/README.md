# Mantra Lam Drive engine

Google Drive → AI cataloguing → live website, with no republishing.

```
Drive (approved folders only)
   │  every minute: "anything new or changed?"        (Cloudflare Worker cron, free plan)
   ▼
Live API  engine/worker  ── starts ──►  GitHub Actions job  engine/job/run.mjs
   ▲                                        │ scan Drive, apply drive-mapping.json rules
   │                                        │ AI check of every new photo (FreeLLMAPI, 2 models)
   │                                        │ PDFs → designs (PyMuPDF + Tesseract OCR)
   │                                        │ AI descriptions, fact-checked by a 2nd model
   └──────────── publish (checked) ─────────┘ shrink guard, review list, rollback copy
   │
Website reads /v1/media-manifest, /v1/catalogue-products, /v1/product-media at page load
(falls back to the copy bundled in the site if the API is unreachable)
```

## Accuracy rules (enforced in code, not left to the AI)
- Design codes come only from file names, PDF text/OCR, or a code that **both** AI models read
  on the image **and** that already exists in the catalogue for that range.
- Descriptions may not contain any number, size, finish or performance claim (scratch, water,
  fire, warranty…) that is not in the printed facts; a second model from a different family
  must confirm every description. Failing descriptions fall back to the plain catalogue text.
- Dealer/price media (`excludeNames` in `scripts/drive-mapping.json`) is never sent to AI and
  never published; the AI also rejects images showing prices or dealer posters.
- New folders are published only if both models agree it is a product range in an existing
  category; otherwise they wait in `engine/state/review.md`.
- Nothing is deleted automatically. A design missing from its PDF stays and is reported.
- A run that would shrink the catalogue (collections −10 %, media −8 %, designs −5 %) is not
  published.
- Every publish keeps the previous snapshot: `POST /v1/engine/rollback` restores it.

## One-time setup
1. **Cloudflare** (free): `cd engine/worker && npx wrangler login`, then
   `npx wrangler d1 create mantralam-catalogue` → put the id in `wrangler.toml`,
   `npx wrangler d1 execute mantralam-catalogue --remote --file schema.sql`,
   `npx wrangler secret put GOOGLE_API_KEY` / `GITHUB_TOKEN` / `ENGINE_TOKEN`,
   `npx wrangler deploy`.
2. **GitHub** (private repo): secrets `GOOGLE_API_KEY`, `ENGINE_TOKEN`, `FREEAPI_CONFIG_JSON`
   (`{"keys":[{"platform":"groq","key":"…"},…]}` — the provider keys from the FreeLLMAPI app);
   variable `CATALOGUE_API` = the Worker URL.
3. First run: Actions → Drive engine → Run workflow → mode `baseline` (accepts today's catalogue
   without AI calls). After that every Drive change is handled automatically; descriptions are
   back-filled ~60 per run.
4. Website: `VITE_CATALOGUE_API=<Worker URL>` in `.env.production`, build, upload once.
