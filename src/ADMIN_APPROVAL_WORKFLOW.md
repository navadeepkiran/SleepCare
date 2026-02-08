# Admin Approval Workflow Implementation

## Overview
This document describes the admin approval workflow implemented for doctor registrations and QR code requests in the SleepAlfa application.

## Workflow Components

### 1. Doctor Registration Approval

#### Registration Flow
1. **Doctor Registration** (`POST /api/doctors/register`)
   - New doctors register with their details
   - Account is created with `status: 'pending'`
   - Registration message confirms pending approval status
   - Doctor cannot login until approved

2. **Login Restriction** (`POST /api/auth/login`)
   - Doctors with `status !== 'approved'` cannot login
   - Returns 403 error: "Your account is pending admin approval"
   - Only approved doctors can access the system

3. **Admin Views Pending Doctors** (`GET /api/admin/pending-doctors`)
   - Admin can view all doctors with `status: 'pending'`
   - Shows doctor details: name, email, hospital, registration date

4. **Admin Approves/Rejects** 
   - **Approve**: `POST /api/admin/approve-doctor` with `{ doctorId }`
     - Sets `status: 'approved'`
     - Sets `approvedAt` timestamp
     - Doctor can now login
   - **Reject**: `POST /api/admin/reject-doctor` with `{ doctorId, reason }`
     - Sets `status: 'rejected'`
     - Doctor cannot login

### 2. QR Code Request Approval

#### QR Code Request Flow
1. **Doctor Requests QR Code** (`POST /api/qr/request`)
   - Only works if doctor `status === 'approved'`
   - Returns 403 if doctor not approved
   - Creates pending QR request (does NOT generate QR yet)
   - Request stored in-memory with `status: 'pending'`

2. **QR Status Check** (`GET /api/qr/status/:doctorId`)
   - Checks if doctor is approved first
   - Returns appropriate status:
     - `doctor_not_approved`: Doctor not yet approved
     - `no_request`: No QR request submitted
     - `pending`: Request submitted, awaiting admin approval
     - `generated`: QR code approved and generated

3. **Admin Views Pending QR Requests** (`GET /api/admin/pending-requests`)
   - Admin can view all pending QR code requests
   - Shows doctor ID, name, request timestamp

4. **Admin Approves QR Request** (`POST /api/admin/approve-request`)
   - Verifies doctor `status === 'approved'` (double-check)
   - Generates QR code with doctor's form URL
   - Uploads QR image to Supabase storage
   - Updates database with:
     - `qrCode`: The form URL
     - `qrCodeImageUrl`: Public URL to QR image
   - Updates request status to `'generated'`

5. **Admin Rejects QR Request** (`POST /api/admin/reject-request`)
   - Updates request status to `'rejected'`
   - Stores rejection reason

### 3. Form Submission Security

**Enhanced Form Response Validation** (`POST /api/form-response`)
- Verifies doctor exists
- **Checks doctor is approved** (`status === 'approved'`)
- **Checks doctor has valid QR code** (has `qrCode` and `qrCodeImageUrl`)
- Returns 403 if doctor not approved or lacks QR code
- Only then accepts form submission

## API Endpoints Summary

### Doctor Management
- `POST /api/doctors/register` - Register new doctor (auto-pending)
- `POST /api/auth/login` - Login (requires approved status)
- `GET /api/admin/pending-doctors` - List pending doctors
- `POST /api/admin/approve-doctor` - Approve doctor registration
- `POST /api/admin/reject-doctor` - Reject doctor registration

### QR Code Management
- `POST /api/qr/request` - Request QR code (requires approved doctor)
- `GET /api/qr/status/:doctorId` - Check QR request status
- `GET /api/admin/pending-requests` - List pending QR requests
- `POST /api/admin/approve-request` - Approve and generate QR code
- `POST /api/admin/reject-request` - Reject QR code request

### Form Submission
- `POST /api/form-response` - Submit form (requires approved doctor with QR)

## Complete User Journey

### New Doctor Journey
1. Doctor registers → Status: `pending`
2. Doctor tries to login → **BLOCKED** (403 error)
3. Admin reviews in dashboard → Approves doctor
4. Doctor can now login → Status: `approved`
5. Doctor requests QR code → Request: `pending`
6. Admin approves QR request → QR generated, Status: `generated`
7. Doctor receives QR code
8. Patients can scan QR and submit forms

### Security Checkpoints
✅ Registration creates pending status  
✅ Login blocked for non-approved doctors  
✅ QR request blocked for non-approved doctors  
✅ QR approval double-checks doctor approval  
✅ Form submission validates doctor approval and QR existence  

## Database Schema

### Doctor Model
```prisma
model Doctor {
  // ... other fields ...
  status           String   @default("pending")  // pending | approved | rejected
  approvedAt       DateTime?
  approvedBy       String?
  qrCode           String?
  qrCodeImageUrl   String?
  // ... other fields ...
}
```

## Frontend Integration

The Admin Dashboard (`AdminDashboard.jsx`) includes:
- Tab for "Pending Doctors"
- Tab for "Pending QR Requests"
- Approve/Reject buttons for both
- Real-time refresh functionality
- Visual feedback for actions

## Implementation Files Modified

1. **`/routes/qr.js`**
   - Updated `POST /api/qr/request` to check doctor approval
   - Updated `GET /api/qr/status/:doctorId` to return doctor approval status
   - Removed auto-generation from request endpoint

2. **`/routes/admin.js`**
   - Enhanced `POST /api/admin/approve-request` to verify doctor approval
   - Existing doctor approval endpoints working correctly

3. **`/server.js`**
   - Updated `POST /api/doctors/register` to explicitly set pending status
   - Enhanced `POST /api/form-response` to validate doctor approval and QR

4. **`/prisma/schema.prisma`**
   - Already has `status` field with default "pending"
   - Includes QR code fields and approval timestamps

## Testing Checklist

- [ ] New doctor registration creates pending status
- [ ] Pending doctor cannot login
- [ ] Admin can view pending doctors
- [ ] Admin can approve doctor
- [ ] Approved doctor can login
- [ ] Approved doctor can request QR code
- [ ] Non-approved doctor cannot request QR code
- [ ] Admin can view pending QR requests
- [ ] Admin can approve QR request (generates QR)
- [ ] Form submission validates doctor approval
- [ ] Form submission validates QR existence

## Security Notes

⚠️ **Important**: This implementation uses plain-text passwords. In production:
- Implement proper password hashing (bcrypt/argon2)
- Add JWT token validation middleware
- Implement rate limiting
- Add CSRF protection
- Use environment variables for secrets
