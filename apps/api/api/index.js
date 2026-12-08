// Thin Vercel Serverless Function wrapper delegating to the tsc-compiled NestJS bundle.
// Keeping NestJS compiled via `nest build` preserves TypeScript decorator metadata
// required for Nest dependency injection (which esbuild strips on raw .ts files).
const handler = require('../dist/serverless').default;

module.exports = handler;
