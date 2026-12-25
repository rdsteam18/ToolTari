type PageText = { page: number; text: string };
const stop = new Set(['a','an','the','to','of','for','in','me','it','is','and','what','how',
  'where','when','this','that','show','find','pdf','document','tell','about','क्या','कहाँ',
  'का','की','के','में','है','बताओ','बारे','मुझे']);

function terms(text: string): string[] {
  return text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
}

/** Search extracted text without sending document content over the network. */
export function findPdfExcerpts(pages: PageText[], question: string): string {
  const query = [...new Set(terms(question).filter(word => !stop.has(word)))].slice(0, 24);
  if (!query.length) return 'Enter a specific word or phrase to look for in the PDF.';
  const ranked = pages.flatMap(({page, text}) => {
    const parts = text.match(/.{1,260}(?:[\s।.!?]|$)|.{1,260}/gu) ?? [];
    const best = parts.map(passage => {
      const words = new Set(terms(passage));
      return { passage: passage.trim(), score: query.filter(term => words.has(term)).length };
    }).sort((a,b) => b.score - a.score)[0];
    return best?.score ? [{page, ...best}] : [];
  }).sort((a,b) => b.score - a.score || a.page - b.page).slice(0, 5);
  if (!ranked.length) return 'No matching text was found on the pages searched. Try an exact keyword.';
  return 'Matching excerpts from the PDF (not a generated answer):\n\n' +
    ranked.map(({page, passage}) => 'Page ' + page + ': ' + passage).join('\n\n');
}

/** Build a structured writing outline; no remote model is used. */
export function createDraftOutline(prompt: string): string {
  const brief = prompt.replace(/\s+/g, ' ').trim();
  if (!brief) throw new Error('Enter a topic or writing brief.');
  return ['Local writing outline', '', 'Brief: ' + brief, '',
    '1. Opening: state your purpose and why it matters to the reader.',
    '2. Main points: give the most useful details, with one example or verified fact.',
    '3. Closing: say what you want the reader to know or do next.'].join('\n');
}
