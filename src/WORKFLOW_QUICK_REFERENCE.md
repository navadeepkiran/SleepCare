# Admin Approval Workflow - Quick Reference

## Complete Workflow Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                     DOCTOR REGISTRATION FLOW                     │
└─────────────────────────────────────────────────────────────────┘

1. Doctor Registers
   POST /api/doctors/register
   ↓
   [Account Created: status = "pending"]
   ↓
   ❌ Cannot Login (403 Forbidden)


2. Admin Reviews
   GET /api/admin/pending-doctors
   ↓
   [Admin sees pending doctor list]
   ↓
   Admin Decision?
   ├─ APPROVE → POST /api/admin/approve-doctor
   │             [status = "approved", approvedAt = now()]
   │             ✅ Doctor can now login
   │
   └─ REJECT → POST /api/admin/reject-doctor
                [status = "rejected"]
                ❌ Doctor cannot login


┌─────────────────────────────────────────────────────────────────┐
│                     QR CODE REQUEST FLOW                         │
└─────────────────────────────────────────────────────────────────┘

3. Doctor Logs In (Approved Only)
   POST /api/auth/login
   ↓
   [Checks: status === "approved" ✓]
   ↓
   ✅ Login Success → Token Generated


4. Doctor Requests QR Code
   POST /api/qr/request
   ↓
   [Checks: status === "approved" ✓]
   ↓
   [QR Request Created: status = "pending"]
   ⏳ Waiting for Admin Approval


5. Admin Reviews QR Requests
   GET /api/admin/pending-requests
   ↓
   [Admin sees pending QR request list]
   ↓
   Admin Decision?
   ├─ APPROVE → POST /api/admin/approve-request
   │             ↓
   │             [Checks: doctor.status === "approved" ✓]
   │             ↓
   │             [Generate QR Code]
   │             ├─ Create QR image
   │             ├─ Upload to Supabase Storage
   │             ├─ Get public URL
   │             └─ Update Doctor record:
   │                 qrCode = "form URL"
   │                 qrCodeImageUrl = "public URL"
   │             ↓
   │             ✅ QR Code Ready (status = "generated")
   │
   └─ REJECT → POST /api/admin/reject-request
                [status = "rejected"]
                ❌ No QR code generated


┌─────────────────────────────────────────────────────────────────┐
│                     FORM SUBMISSION FLOW                         │
└─────────────────────────────────────────────────────────────────┘

6. Patient Scans QR Code
   [Redirects to form with doctorId]
   ↓
   Patient Fills Form
   ↓
   POST /api/form-response
   ↓
   Security Checks:
   ├─ Doctor exists? ✓
   ├─ Doctor approved? ✓
   └─ Doctor has QR code? ✓
   ↓
   ✅ Form Submitted Successfully
```

## Status Values

### Doctor Status
- `pending` - Registered, waiting for admin approval
- `approved` - Admin approved, can login and request QR
- `rejected` - Admin rejected, cannot login

### QR Request Status
- `no_request` - No QR code request submitted
- `pending` - QR requested, waiting for admin approval
- `approved` - Admin approved (transitional state)
- `generated` - QR code created and ready
- `rejected` - Admin rejected QR request
- `doctor_not_approved` - Doctor account not yet approved

## API Endpoints at a Glance

### Public Endpoints
- `POST /api/doctors/register` - Anyone can register
- `POST /api/auth/login` - Login (checks approval status)

### Doctor Endpoints (Requires Approved Status)
- `POST /api/qr/request` - Request QR code
- `GET /api/qr/status/:doctorId` - Check QR status

### Admin Endpoints
- `GET /api/admin/pending-doctors` - List pending doctors
- `POST /api/admin/approve-doctor` - Approve doctor
- `POST /api/admin/reject-doctor` - Reject doctor
- `GET /api/admin/pending-requests` - List pending QR requests
- `POST /api/admin/approve-request` - Approve & generate QR
- `POST /api/admin/reject-request` - Reject QR request

### Form Endpoints (Validates Doctor Approval + QR)
- `POST /api/form-response` - Submit form response

## Security Checkpoints

```
Registration → Pending Status
     ↓
Login Check → Must be Approved ✓
     ↓
QR Request → Must be Approved ✓
     ↓
QR Approval → Double-checks Approval ✓
     ↓
Form Submit → Validates Approval + QR ✓
```

## Quick Test Commands

```bash
# 1. Register a doctor
curl -X POST http://localhost:3001/api/doctors/register \
  -H "Content-Type: application/json" \
  -d '{"firstName":"John","lastName":"Doe","phoneNumber":"+1234567890","email":"john@example.com","age":35,"gender":"Male","hospitalLocation":"City Hospital","username":"johndoe","password":"test123"}'

# 2. Try login (should fail - pending)
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"johndoe","password":"test123","role":"doctor"}'

# 3. Get pending doctors
curl http://localhost:3001/api/admin/pending-doctors

# 4. Approve doctor
curl -X POST http://localhost:3001/api/admin/approve-doctor \
  -H "Content-Type: application/json" \
  -d '{"doctorId":"<DOCTOR_ID>"}'

# 5. Login again (should succeed)
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"johndoe","password":"test123","role":"doctor"}'

# 6. Request QR code
curl -X POST http://localhost:3001/api/qr/request \
  -H "Content-Type: application/json" \
  -d '{"doctorId":"<DOCTOR_ID>","doctorName":"Dr. John Doe"}'

# 7. Get pending QR requests
curl http://localhost:3001/api/admin/pending-requests

# 8. Approve QR request
curl -X POST http://localhost:3001/api/admin/approve-request \
  -H "Content-Type: application/json" \
  -d '{"doctorId":"<DOCTOR_ID>"}'

# 9. Check QR status
curl http://localhost:3001/api/qr/status/<DOCTOR_ID>
```

## Frontend Usage

Admin can access the dashboard at `/dashboard` after logging in as admin.

The dashboard shows two tabs:
1. **Pending QR Requests** - Approve/reject QR code requests
2. **Pending Doctors** - Approve/reject doctor registrations

Both have simple approve/reject buttons with real-time updates.
