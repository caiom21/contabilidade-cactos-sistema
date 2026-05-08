# SPEC-02.7: Demand Documentation & Status Lifecycle

## Goal
Implement a robust demand lifecycle management system that allows Administrators to attach fiscal documents and track progress through defined statuses.

## Functional Requirements
1. **Status Lifecycle**:
   - Statuses: `NOVA` (New), `EM_ANDAMENTO` (In Progress), `AGUARDANDO` (Waiting/Review), `FINALIZADA` (Completed).
   - Automated transitions: `ATRASADA` (Overdue) if deadline passes.
2. **Admin Attachments**:
   - Administrators can upload files directly to a demand.
   - Files are stored in a dedicated Supabase Storage bucket: `demand-attachments`.
   - Visibility: Strictly for ADM and delegated users.
3. **User Dashboard Updates**:
   - Collaborators can see and download attachments from Admins.
   - Collaborators can change status to "EM_ANDAMENTO" or "FINALIZADA".
   - Collaborators can add completion notes when finishing a demand.
4. **Audit History**:
   - Log all status changes and attachment additions in `DemandHistory`.

## Constraints & Security
- **Multi-tenancy**: Attachments must be validated against demand ownership.
- **Storage**: Presigned URLs (900s TTL) for all attachment downloads.
- **Roles**: Only ADMIN/MANAGER can upload attachments; COLLABORATOR/ADMIN/MANAGER can view.
