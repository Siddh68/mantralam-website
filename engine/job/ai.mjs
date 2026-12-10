// AI cataloguing with cross-checks. Facts (codes, sizes, finishes) are never invented:
//  - a code is accepted only if it is in the file name, or BOTH models read the same code on
//    the image AND that code already exists in the catalogue for that range;
//  - descriptions may only mention numbers/codes present in the facts given to the model,
//    are checked by code, and then judged by a second, different model;
//  - anything showing prices, offers or dealer info is never published;
//  - anything the two models disagree on goes to the review list instead of the site.
import { chat, driveImageDataUrl, image, text } from './llm.mjs';

const PRICE_WORDS = /(₹|\brs\.?\s*\d|\binr\b|\bmrp\b|\bprice|\boffer|\bdiscount|\bscheme|\bdealer|\bper\s*sq)/i;
const DESC_PRICE = /(₹|\brs\.?\s*\d|\binr\b|\bmrp\b|\bprice|\bdiscount|\bdealer|\bper\s*sq|\bin stock|\bstock\b)/i;
// performance / compliance claims are never made unless the facts say so
const CLAIMS = /(scratch|durab|waterproof|water[- ]?resist|moisture|fire[- ]?(?:resist|retard|proof|rated)|flame|termite|antibacterial|anti[- ]?microbial|stain[- ]?(?:resist|proof)|\buv\b|warrant|certif|guarantee|eco[- ]?friendly|non[- ]?toxic|lifetime|resistan)/i;
const FINISHES = /\b(gloss|glossy|high[- ]gloss|matt|matte|suede|satin|textured|metallic)\b/i;
const numbersIn = (s) => (String(s).match(/\d+(?:\.\d+)?/g) || []).map((n) => n.replace(/^0+(?=\d)/, ''));
const norm = (c) => String(c || '').toUpperCase().replace(/[\s_–]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
const digits = (c) => String(c || '').replace(/\D/g, '');

/** Is an image product media, and which existing code (if any) does it show? */
export async function checkImage(file, ctx) {
  const url = await driveImageDataUrl(file.id);
  const candidates = ctx.candidates.slice(0, 60);
  const facts = `File name: ${file.name}\nDrive folder: ${file.path.join(' / ')}\nRange: ${ctx.rangeName || 'unknown (new folder)'}\nKnown design codes in this range: ${candidates.join(', ') || 'none'}`;
  const writer = await chat({
    messages: [
      { role: 'system', content: 'You catalogue photos for a laminate and decorative-surface brand website. Answer only with JSON. Never guess a code: report only characters you can actually read in the image.' },
      {
        role: 'user',
        content: [
          text(`${facts}\n\nReturn JSON: {"is_product_media": boolean (a material swatch, sheet, panel, installation or product photo), "shows_prices_or_dealer_info": boolean (any price, rupee amount, offer, scheme, dealer or contact poster), "codes_printed_on_image": [strings exactly as printed], "material": short phrase, "colour": short phrase or "", "look": short phrase (e.g. wood grain, marble, solid, fluted, cane) }`),
          image(url),
        ],
      },
    ],
  });
  const checker = await chat({
    avoid: [writer.model],
    messages: [
      { role: 'system', content: 'You are a strict second reviewer. Answer only with JSON. Report only what is clearly visible.' },
      {
        role: 'user',
        content: [
          text(`${facts}\n\nReturn JSON: {"is_product_media": boolean, "shows_prices_or_dealer_info": boolean, "codes_printed_on_image": [strings exactly as printed]}`),
          image(url),
        ],
      },
    ],
  });
  const a = writer.data, b = checker.data;
  const known = new Map(candidates.map((c) => [digits(c), c]));
  const readA = new Set((a.codes_printed_on_image || []).map(digits).filter(Boolean));
  const readB = new Set((b.codes_printed_on_image || []).map(digits).filter(Boolean));
  const agreed = [...readA].filter((d) => readB.has(d) && known.has(d));
  const fromName = ctx.codeFromName && known.has(digits(ctx.codeFromName)) ? known.get(digits(ctx.codeFromName)) : null;

  const blocked = a.shows_prices_or_dealer_info || b.shows_prices_or_dealer_info || PRICE_WORDS.test(file.name);
  const product = a.is_product_media && b.is_product_media;
  const decision = {
    id: file.id,
    models: [writer.model, checker.model],
    publish: !blocked && product,
    review: null,
    code: fromName || (agreed.length === 1 ? known.get(agreed[0]) : null),
    colour: a.colour || '',
    look: a.look || '',
    material: a.material || '',
  };
  if (blocked) decision.review = 'Shows prices, offers or dealer information — kept off the website';
  else if (a.is_product_media !== b.is_product_media) decision.review = 'The two AI reviewers disagree on whether this is product media';
  else if (!product) decision.review = 'Not a product photo — kept off the website';
  else if (agreed.length > 1) decision.review = `Several known codes visible (${agreed.join(', ')}); attached to the range only`;
  else if (readA.size && !decision.code) decision.review = `Code read on image (${[...readA].join(', ')}) is not in the catalogue for this range; attached to the range only`;
  return decision;
}

/** A new Drive folder: is it a product range we may publish? */
export async function checkFolder(folderPath, samples, existingCategories) {
  const imgs = [];
  for (const f of samples.slice(0, 3)) {
    try { imgs.push(image(await driveImageDataUrl(f.id, 768))); } catch { /* not viewable */ }
  }
  if (!imgs.length) return { publish: false, review: 'No viewable images in the new folder yet' };
  const prompt = `New Drive folder: ${folderPath.join(' / ')}\nFile names: ${samples.slice(0, 12).map((f) => f.name).join(', ')}\nExisting website categories: ${existingCategories.join(', ')}\n\nReturn JSON: {"is_product_range": boolean, "shows_prices_or_dealer_info": boolean, "category": one of the existing categories or "", "range_name": the range name as written in the folder or file names, or ""}`;
  const a = await chat({ messages: [{ role: 'system', content: 'You classify product folders for a decorative-surface brand website. JSON only. Never invent a name: use the words in the folder or file names.' }, { role: 'user', content: [text(prompt), ...imgs] }] });
  const b = await chat({ avoid: [a.model], messages: [{ role: 'system', content: 'Strict second reviewer. JSON only.' }, { role: 'user', content: [text(prompt), ...imgs] }] });
  const ok = a.data.is_product_range && b.data.is_product_range && !a.data.shows_prices_or_dealer_info && !b.data.shows_prices_or_dealer_info;
  const sameCategory = a.data.category && a.data.category === b.data.category && existingCategories.includes(a.data.category);
  const folderWords = folderPath.join(' ').toLowerCase();
  const nameOk = a.data.range_name && a.data.range_name.toLowerCase().split(/\s+/).every((w) => folderWords.includes(w) || samples.some((f) => f.name.toLowerCase().includes(w)));
  return {
    publish: Boolean(ok && sameCategory),
    category: sameCategory ? a.data.category : null,
    name: nameOk ? a.data.range_name : folderPath[folderPath.length - 1].replace(/[_-]+/g, ' ').trim(),
    models: [a.model, b.model],
    review: ok && sameCategory ? null : 'New folder not auto-published: the two AI reviewers did not both confirm a product range in an existing category without prices',
  };
}

/** A short description written only from printed facts, then checked twice. */
export async function describe(facts, imageUrl) {
  // without a picture or a printed colour there is nothing true to describe: keep the catalogue text
  if (!imageUrl && !facts.Colour) return { skipped: true };
  const factLines = Object.entries(facts).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n');
  const allowed = new Set(numbersIn(Object.values(facts).join(' ')));
  const content = [text(`Facts (the only facts you may state):\n${factLines}\n\nWrite a 2–3 sentence product description (35–70 words) for a premium interior-surfaces showroom website. Describe the look and where it suits (furniture, wardrobes, kitchens, wall panelling, etc.). You may describe what is visible in the image. Write only about appearance (colour and pattern; a finish such as gloss or matte only if it is in the facts or clearly visible in the image) and typical interior uses. Do NOT claim durability, scratch, water, fire, stain or UV resistance, certifications, eco claims or any performance property. Do NOT state any size, thickness, price, stock, warranty or number that is not in the facts. Return JSON: {"description": string}`)];
  if (imageUrl) content.push(image(imageUrl));
  for (let attempt = 0; attempt < 3; attempt++) {
    const w = await chat({ messages: [{ role: 'system', content: 'You write accurate, understated product copy. JSON only.' }, { role: 'user', content }] });
    const d = String(w.data.description || '').trim();
    const words = d.split(/\s+/).length;
    const extraNumbers = numbersIn(d).filter((n) => !allowed.has(n));
    const factText = Object.values(facts).join(' ');
    if (!d || words < 20 || words > 90 || extraNumbers.length || DESC_PRICE.test(d) || (CLAIMS.test(d) && !CLAIMS.test(factText)) || (!imageUrl && FINISHES.test(d) && !FINISHES.test(factText))) {
      if (process.env.ENGINE_DEBUG) console.log('  rejected by rules:', d);
      continue;
    }
    const j = await chat({
      avoid: [w.model],
      messages: [
        { role: 'system', content: 'You are a strict fact checker. JSON only.' },
        { role: 'user', content: [text(`Facts:\n${factLines}\n\nDescription:\n${d}\n\nDoes the description claim anything that is not supported by the facts${imageUrl ? ' or clearly visible in the image' : ''} (colours, patterns or finishes not in the facts and not visible, sizes, numbers, materials, certifications, brands, performance properties)? General suggestions of interior uses such as furniture, wardrobes, kitchens or wall panelling are allowed. Return JSON: {"supported": boolean, "problem": string}`), ...(imageUrl ? [image(imageUrl)] : [])] },
      ],
    });
    if (j.data.supported === true) return { description: d, models: [w.model, j.model] };
    if (process.env.ENGINE_DEBUG) console.log('  rejected by checker:', j.data.problem, '|', d);
  }
  return null;
}

export { norm, digits };
