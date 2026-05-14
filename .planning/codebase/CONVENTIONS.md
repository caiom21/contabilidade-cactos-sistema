# Coding Conventions

## Language & Formatting
- **Language**: English for code (variables, functions, comments), Portuguese for UI labels and GSD documentation.
- **Formatting**: Prettier + ESLint (Standard Next.js rules).

## Best Practices
- **SOLID**: Strict adherence to SOLID principles, especially in the `tax-engine` and `capture` modules.
- **Zod Schemas**: Every API input and form must be validated with Zod.
- **Clean Code**: Meaningful names, small functions, and clear separation of concerns.

## Multi-tenant & RBAC
- **Always filter by Tenant**: Queries must include `tenantId`.
- **Use `withAuth`**: All API routes must use the `withAuth` wrapper.
- **Permission checks**: Use `hasPermission` or `usePermissions` hook instead of hardcoding roles where possible.

## Error Handling
- **Toast Notifications**: Use `sonner` for UI feedback.
- **Audit Logs**: Critical actions (Login, Create, Delete, Manifest) must be logged via `createAuditLog`.
