# Design Model

## System Overview

SleepAI Dashboard is a React and Vite frontend connected to an Express and Prisma backend. The backend stores accounts, clinics, bookings, and sleep-form responses in PostgreSQL. Authentication uses JWT tokens and role-based access checks. External services support form intake, QR storage, PDF generation, and sleep-coach scheduling.

The codebase is written in JavaScript and does not rely on many ES classes. For the design section, the main route handlers and services are treated as logical classes because they group related responsibilities and expose a small public API to the rest of the system.

## Class Diagram

Use this PlantUML code in a renderer such as PlantText or any PlantUML tool:

```plantuml
@startuml
skinparam classAttributeIconSize 0
skinparam shadowing false
hide circle

package "Application Logic" {
  class AuthController <<controller>> {
    +checkUsername(username: string): JSON
    +login(username: string, password: string): JSON
  }

  class DoctorOnboardingService <<service>> {
    +registerDoctor(data): JSON
    +completeProfile(doctorId: string, data): JSON
  }

  class AdminWorkflowService <<service>> {
    +listPendingRequests(): JSON
    +approveRequest(doctorId: string, clinicId: string = null): JSON
    +addLog(action: string, details): void
  }

  class QRCodeService <<service>> {
    +requestQr(doctorId: string, doctorName: string): JSON
    +requestClinicQr(doctorId: string, clinicName: string, location: string): JSON
    +getStatus(doctorId: string): JSON
    +approveRequest(doctorId: string, clinicId: string = null): JSON
  }

  class ResponseIngestionService <<service>> {
    +ingestYouForm(payload): JSON
    +getResponses(): JSON
  }

  class BookingService <<service>> {
    +getAvailableSlots(date: string): JSON
    +bookCoachSlot(data): JSON
    +refreshCoachSchedule(coachId: string): JSON
  }

  class ReportGeneratorService <<service>> {
    +generateHTMLResponse(name: string, date: string, sbScore: int, isiScore: int): string
    +generatePDFResponse(name: string, date: string, sbScore: int, isiScore: int): Buffer
  }

  class FrontendRouterAndAccessControl <<boundary>> {
    +isAuthenticated(): boolean
    +getRole(): string
    +protectRoute(allowedRoles: string[]): ReactNode
  }
}

package "Domain Model" {
  class Admin {
    +id: String
    +username: String
    +email: String
    +createdAt: DateTime
    +updatedAt: DateTime
  }

  class Doctor {
    +id: String
    +firstName: String
    +lastName: String
    +email: String
    +phoneNumber: String
    +status: String
    +points: Int
    +totalScans: Int
    +subscription: SubscriptionTier
  }

  class Patient {
    +id: String
    +firstName: String
    +lastName: String
    +email: String
    +phoneNumber: String
    +consentGiven: Boolean
    +subscription: SubscriptionTier
  }

  class Clinic {
    +id: String
    +doctorId: String
    +clinicName: String
    +location: String
    +status: String
    +qrCode: String
    +totalScans: Int
  }

  class SleepCoach {
    +id: String
    +firstName: String
    +lastName: String
    +email: String
    +isActive: Boolean
    +totalBookings: Int
    +scheduleCache: Json
  }

  class CoachBooking {
    +id: String
    +coachId: String
    +patientName: String
    +startAt: DateTime
    +endAt: DateTime
    +status: String
    +calBookingUid: String
    +subscription: SubscriptionTier
  }

  class FormResponse {
    +id: String
    +patientId: String
    +doctorId: String
    +clinicId: String
    +formData: Json
    +submittedAt: DateTime
  }

  class AdminLog {
    +id: String
    +action: String
    +doctorId: String
    +clinicId: String
    +reason: String
    +timestamp: DateTime
  }

  enum SubscriptionTier {
    none
    Essential
    Pro
    Supreme
  }
}

AuthController ..> Admin
AuthController ..> Doctor
DoctorOnboardingService ..> Doctor
DoctorOnboardingService ..> Clinic
AdminWorkflowService ..> Doctor
AdminWorkflowService ..> Clinic
AdminWorkflowService ..> AdminLog
QRCodeService ..> Doctor
QRCodeService ..> Clinic
QRCodeService ..> AdminWorkflowService
ResponseIngestionService ..> Patient
ResponseIngestionService ..> Doctor
ResponseIngestionService ..> Clinic
ResponseIngestionService ..> FormResponse
BookingService ..> SleepCoach
BookingService ..> CoachBooking
BookingService ..> SubscriptionTier
ReportGeneratorService ..> FormResponse
FrontendRouterAndAccessControl ..> AuthController
FrontendRouterAndAccessControl ..> Admin
FrontendRouterAndAccessControl ..> Doctor

Doctor "1" o-- "0..*" Clinic
Doctor "1" o-- "0..*" FormResponse
Patient "1" o-- "0..*" FormResponse
Clinic "0..1" o-- "0..*" FormResponse
SleepCoach "1" o-- "0..*" CoachBooking

Doctor --> SubscriptionTier
Patient --> SubscriptionTier
CoachBooking --> SubscriptionTier

@enduml
```

## Class Table

| Class | Information Maintained | Functionality Provided |
|---|---|---|
| AuthController | JWT user identity, username/password credentials, role and doctor-status data | Checks whether a username exists, authenticates admin and doctor logins, creates tokens, and blocks access for unapproved doctor accounts |
| DoctorOnboardingService | Doctor account details, approval status, and step-2 profile data | Registers doctors, validates uniqueness, hashes passwords, completes the profile step, creates a clinic record, and advances the approval pipeline |
| AdminWorkflowService | Pending doctor and clinic requests, approval decisions, and admin audit logs | Lists pending requests, approves requests, records actions in the audit log, and updates status flags |
| QRCodeService | QR code values, generated image URLs, and QR request state | Requests QR generation, creates QR images, stores them in Supabase, returns QR status, and handles clinic QR approval |
| ResponseIngestionService | YouForm payloads, mapped response JSON, patient/doctor/clinic references, submission timestamp | Normalizes webhook data, maps form questions into local fields, stores form responses, and serves response data for doctor/admin views |
| BookingService | Sleep coach credentials, cached schedules, booking records, and booking time ranges | Fetches availability from cal.com, computes slot availability, creates bookings, and refreshes cached schedules |
| ReportGeneratorService | Screening results and generated HTML/PDF output | Builds STOP-Bang and ISI summaries and produces printable HTML and PDF reports |
| FrontendRouterAndAccessControl | Current route, auth token state, role state, and doctor status in local storage | Routes users to the correct dashboard, blocks unauthorized pages, and redirects approved doctors to profile completion when needed |
| Admin | Admin credentials and timestamps | Represents administrator accounts used for login and access control |
| Doctor | Doctor profile data, approval status, reward points, scan totals, subscription tier, and QR data | Stores doctor onboarding and approval information and is the central owner of clinics and responses |
| Patient | Patient profile data, consent state, and subscription tier | Stores patient registration details and consent metadata |
| Clinic | Clinic name, location, QR data, approval status, and scan totals | Represents a doctor-owned clinic that can receive QR generation and form responses |
| SleepCoach | Coach identity, cal.com credentials, cached schedule, and workload counters | Stores scheduling data used to offer and manage coach bookings |
| CoachBooking | Booking owner, patient details, start and end times, booking status, and cal.com booking UID | Stores coach appointment records and supports booking synchronization with cal.com |
| FormResponse | Submitted form payload, patient/doctor/clinic references, and submission time | Stores YouForm submissions and links them to the relevant doctor, patient, and optional clinic |
| AdminLog | Admin action, linked doctor or clinic, reason, and timestamp | Keeps an audit trail of approval and QR-related actions |

## Key Relationships

- One Doctor can own many Clinic records.
- One Doctor can receive many FormResponse records.
- One Patient can submit many FormResponse records.
- One Clinic can be linked to many FormResponse records.
- One SleepCoach can have many CoachBooking records.
- SubscriptionTier is reused by Doctor, Patient, and CoachBooking.

## Design Notes

- The diagram shows only public methods and public state, as required by the assignment prompt.
- The service classes are logical groupings of route handlers and utility functions from the codebase.
- The data model comes directly from the Prisma schema, so the class diagram stays consistent with the actual implementation.