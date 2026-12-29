<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## StadiumOps — Management PIN standard

For existing protected tools when updating their access screens, and for any new management-protected tools, use a clearly labeled **Management PIN** screen with a masked input and native numeric keypad (`type="password"`, `inputMode="numeric"`). Use an explicit Unlock button, clear invalid-PIN feedback, and a mobile-friendly touch target. Match the established Warehouse Fulfillment and Maintenance Request experience.

For newly created PIN-protected tools, use a numeric PIN and enforce its configured length on both client and server. Keep credential verification server-side; use a secure hash, attempt throttling, and appropriately scoped session access. Never hard-code or display the PIN in the client or commit credentials. Preserve existing credentials and their server-side verification unless Matt explicitly requests a credential change; the shared legacy hub launch form keeps its existing password field name and accepted length for compatibility. Do not require a numeric PIN for tools that Matt explicitly requests to use a different authentication method.
