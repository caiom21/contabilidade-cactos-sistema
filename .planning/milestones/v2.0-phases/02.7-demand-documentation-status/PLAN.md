# PLAN-02.7: Demand Documentation & Status Lifecycle

## Overview
Operationalize the demand lifecycle by adding file attachment capabilities for Admins and status management for all participants.

## Wave 1: Infrastructure & Service Layer
- [ ] Create Supabase Bucket: `demand-attachments` (private).
- [ ] Update `src/lib/storage.ts`: Add `DEMAND_ATTACHMENTS_BUCKET` constant and helper for generating signed URLs for this bucket.
- [ ] Update `DemandService.ts`:
    - [ ] Add `addAttachment(demandId, fileData, userId)` method.
    - [ ] Add `getAttachments(demandId)` method.
    - [ ] Enhance `updateStatus` to better log history and handle completion notes.

## Wave 2: API Routes
- [ ] Create `POST /api/demands/[id]/attachments`: Handle file upload (Admin/Manager only).
- [ ] Create `GET /api/demands/[id]/attachments/[attachmentId]`: Generate presigned URL for download.
- [ ] Update `PATCH /api/demands/[id]`: Ensure status transitions are validated and logged.

## Wave 3: UI Components (Admin)
- [ ] Update `DemandDetail` or `DemandModal`:
    - [ ] Add File Upload zone (AdmIn only).
    - [ ] List current attachments with download links.
    - [ ] Status selector for Admins.

## Wave 4: UI Components (User/Collaborator)
- [ ] Update `/demandas` (UserDashboard):
    - [ ] Show attachment indicator in the list.
    - [ ] In the detail view, show attachments and download links.
    - [ ] Add "Start Working" (EM_ANDAMENTO) and "Finish" (FINALIZADA) buttons.
    - [ ] Add completion notes modal when finishing.

## Verification Plan
- [ ] **Automated**: Test API endpoints for status transition and attachment upload.
- [ ] **Manual**:
    - [ ] ADM uploads a file to a demand.
    - [ ] Collaborator logs in, sees the demand, downloads the file.
    - [ ] Collaborator marks as "EM_ANDAMENTO".
    - [ ] Collaborator marks as "FINALIZADA" with notes.
    - [ ] ADM verifies the status change and notes.
