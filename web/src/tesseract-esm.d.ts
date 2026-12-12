// SPEC-020 SCAN-081 (H-1229, ADR-0014): Tesseract.js v5's ES module build, imported lazily by the scan reader only
// (`shared/scan/scan-reader.ts` types the parts it uses).
declare module 'tesseract.js/dist/tesseract.esm.min.js' {
  const tesseract: unknown;
  export default tesseract;
}
