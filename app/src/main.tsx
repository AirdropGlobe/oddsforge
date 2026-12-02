import "./polyfills";
// Dynamic import so polyfills land before any Solana code loads (ESM hoisting).
import("./App").then(({ mount }) => mount());
