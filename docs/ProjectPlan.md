# Project Plan

## Team

| Name | Role |
|---|---|
| Aman Jayesh | Team Lead + Full-Stack Developer |
| Pariza | Frontend Lead + Documentation |
| Navadeep | Backend Developer — QR & Auth |
| Saketh | Backend Developer — Integration & Data |
| Sara Bansal | Frontend Developer — Rewards & Subscriptions |

---

## Milestones

### Week 1 (Jan 16 – Jan 21)
Initial client engagement. Went through the SleepAlfa platform, identified gaps, and held the first client meeting to resolve queries. Researched similar affiliate and health apps to understand the competitive landscape. Produced a project synopsis.

### Week 2 (Jan 22 – Jan 28)
Defined the project scope formally. Produced the Software Design Document, requirements document, and project plan. Set up the Git repository. Held the second client meeting to align on deliverables and task allocation.

### Week 3 (Jan 29 – Feb 4)
First working build delivered. The doctor dashboard frontend, QR code engine, response feed, login screen, and admin dashboard with role-based access were all implemented and integrated with the database. System testing done on the integrated build.

### Week 4 (Feb 5 – Feb 13)
Iterative improvements to the Sprint 1 build. Login flow revamped, admin dashboard improved, and the doctor dashboard extended with reward logic and patient report drafting. Admin approval workflow for doctor registrations and QR codes built. Youform integration initiated.

### Week 5 (Feb 14 – Feb 20)
Sleep report generation introduced. Multiple QR codes and per-clinic dashboard filtering added, allowing doctors with multiple clinics to view stats per clinic. Youform integration completed with full database sync and duplicate entry prevention. Admin access controls refined.

### Week 6 (Feb 21 – Feb 27)
Client review meeting held. Feedback gathered for the next sprint.

### Week 7 (Feb 28 – Mar 6)
Test planning begun. QR-related bugs fixed. Hosting options (GoDaddy) evaluated.

### Week 8 (Mar 7 – Mar 13)
Major quality sprint. Full UI overhaul applied across all pages for visual consistency and SleepAlfa branding. Codebase modularised. GDPR consent flow added to the form. Notification system built for the doctor dashboard. Registration and email validation bugs fixed. Admin dashboard stability improved.

### Week 9 (Mar 14 – Mar 20)
Application deployed to sleepalfa.vercel.app. Sample reports generated and validated. Backend consistency issues resolved across all pages.

### Week 10 (Mar 21 – Mar 27)
Additional sleep report variants added per new client requirements gathered this week.

### Week 11 (Mar 28 – Apr 3)
Client meeting held to review the deployed build and collect the next set of requirements.

### Week 12 (Apr 4 – Apr 10)
Two major features added. A two-step doctor registration and profile completion flow was built into the admin approval pipeline. A booking system was implemented, allowing patients to book 30-minute sleep coach sessions with automatic coach assignment based on workload and Google Calendar availability, including Google Meet provisioning.

### Week 13 (Apr 11 – Apr 17)
Subscription tier management (None / Essential / Pro / Supreme) introduced for patients in the admin dashboard, with reward points automatically credited to the associated doctor on subscription. Reward logic updated to the booking-based model with an improved rewards UI. Report generation refactored. Two-step doctor verification flow refined based on client feedback.

---

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Google Calendar API failures during booking | Graceful error handling with user-facing messages; booking rolled back on calendar sync failure |
| Supabase QR storage failures on doctor approval | Upload failure treated as non-blocking; approval proceeds and is logged |
| External form provider API changes | Integration abstracted so the provider can be swapped without frontend changes |
| Scope creep from ongoing client requests | New features queued and planned per sprint rather than merged ad hoc |
| Deployment downtime affecting client demos | Deployment handled in a dedicated sprint week and tested before going live |

---

## Notes

- The admin dashboard evolved across the project from basic doctor approval to a full management panel covering doctor approvals, QR management, patient subscriptions, sleep coach management, and audit logs.
- The booking system (Week 12) and subscription system (Week 13) were added based on requirements that emerged mid-project from client meetings.
