import '@testing-library/jest-dom';

// Simple polyfills for standard Web APIs in Node
if (typeof TextEncoder === 'undefined') {
  const { TextEncoder, TextDecoder } = require('util');
  global.TextEncoder = TextEncoder;
  global.TextDecoder = TextDecoder;
}

// Next.js 15+ API testing basics
if (typeof Request === 'undefined') {
  global.Request = class {
    headers = new Map();
    constructor(input: any, init: any) {
      if (init?.headers) {
        Object.entries(init.headers).forEach(([k, v]) => this.headers.set(k, v));
      }
    }
  } as any;
}

if (typeof Response === 'undefined') {
  global.Response = class {
    constructor(body: any, init: any) {}
    static json(data: any, init: any) {
      return new Response(JSON.stringify(data), init);
    }
  } as any;
}

if (typeof ReadableStream === 'undefined') {
  global.ReadableStream = class {} as any;
}
