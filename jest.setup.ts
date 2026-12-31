import '@testing-library/jest-dom';
import { TextEncoder, TextDecoder } from 'util';

// Simple polyfills for standard Web APIs in Node
if (typeof TextEncoder === 'undefined') {
  global.TextEncoder = TextEncoder as unknown as typeof globalThis.TextEncoder;
  global.TextDecoder = TextDecoder as unknown as typeof globalThis.TextDecoder;
}

// Next.js 15+ API testing basics
if (typeof Request === 'undefined') {
  global.Request = class {
    headers = new Map();
    constructor(input: string | URL | Request, init?: RequestInit) {
      if (init?.headers) {
        Object.entries(init.headers).forEach(([k, v]) => this.headers.set(k, v));
      }
    }
  } as any;
}

if (typeof Response === 'undefined') {
  global.Response = class {
    constructor(_body?: unknown, _init?: ResponseInit) {}
    static json(data: unknown, init?: ResponseInit) {
      return new Response(JSON.stringify(data), init);
    }
  } as any;
}

if (typeof ReadableStream === 'undefined') {
  global.ReadableStream = class {} as any;
}
