/** Load PDF.js and its same-origin worker only for tools that render pages. */
let pending: Promise<typeof import('pdfjs-dist')> | undefined;
export function loadPdfJS() {
  if (!pending) {
    pending = Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
      .then(([library, worker]) => {
        library.GlobalWorkerOptions.workerSrc = worker.default;
        return library;
      }).catch(error => {
        pending = undefined;
        throw error;
      });
  }
  return pending;
}
