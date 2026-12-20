import { z } from 'zod';

// The live site forbids eval in its security headers (vercel.json). Zod's speed-up compiles
// functions with it and even checks first, which the browser reports as a blocked request:
// switch it off before any schema is built, so this is the first import of main.tsx.
z.config({ jitless: true });
