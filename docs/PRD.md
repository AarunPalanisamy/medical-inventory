# Product Requirement Document (PRD)
## Integrated Multi-Clinic Management System

| Attribute | Value |
|-----------|--------|
| **Project Name** | Integrated Multi-Clinic Management System |
| **Version** | 2.0 |
| **Status** | Draft |
| **Owner** | Product |
| **Last Updated** | 2025-02-08 |

---

## 1. Executive Summary

A centralized platform to manage patient care, clinic operations, doctor consultations, lab investigations, and pharmacy dispensing across multiple clinic locations. The system prioritizes **patient identity safety**, **fast lookup without physical ID**, and **reliable offline-first workflows** with sync.

---

## 2. Goals

| ID | Goal | Rationale |
|----|------|------------|
| G1 | Centralize patient, clinic, doctor, lab, and pharmacy operations across multiple locations | Single source of truth; reduce duplicate data and manual coordination |
| G2 | Enable safe, fast patient lookup without physical ID cards | Primary key = mobile number; verification card before chart access |
| G3 | Support offline consultations and prescriptions with reliable sync | Clinics in low-connectivity areas; no blocked workflows |
| G4 | Ensure zero critical patient-identity mixups | Verification card, audit logging, consent-scoped access |
| G5 | Drive prescription fulfillment through linked pharmacy when available | Better tracking and inventory alignment |

---

## 3. Non-Goals (Out of Scope for Phase 1)

| ID | Item | Notes |
|----|------|--------|
| NG1 | Insurance claims processing | Deferred to later phase |
| NG2 | Home-delivery logistics | Deferred to later phase |
| NG3 | Telemedicine / video consultations | Not in scope unless explicitly added |
| NG4 | Patient-facing mobile app (self-service) | Phase 1 is staff-facing only |
| NG5 | Multi-tenant SaaS with separate legal entities | Single organization / network assumed |

---

## 4. Success Metrics

| Metric | Target | Measurement |
|--------|--------|-------------|
| Patient search latency | &lt; 2 seconds for 95% of queries | P95 response time on search API |
| Patient identity safety | 0 critical mixups in live usage | Incidents + audit review |
| Prescription fulfillment | &gt; 90% dispensed via linked pharmacy when available | Fulfillment report by pharmacy link |
| Sync conflict resolution | Resolved within 24 hours | Time from conflict detection to resolution |
| System availability | 99.5% uptime | Monthly uptime % |
| Data retention | Minimum 7 years | Policy + backup verification |

---

## 5. User Roles & Permissions

| Role | Description | Primary Modules | Key Permissions |
|------|-------------|----------------|-----------------|
| **Receptionist** | Front desk, registration, queue, billing | A (Front Desk), C (Lab billing) | Patient CRUD, visit check-in, queue, lab order creation, view (not edit) prescriptions |
| **Doctor** | Consultations, prescriptions, lab orders | B, C (order), D (prescribe) | Full consultation, prescription write, lab order, view patient summary, private notes |
| **Pharmacist** | Dispensing, inventory | D (Pharmacy) | View routed prescriptions, dispense, inventory CRUD, FEFO override with reason |
| **Lab Technician** | Lab orders, results | C | Order status, result upload, result verification |
| **Administrator** | Configuration, users, reporting | All (read) + Config, Users, Reports | User/role management, clinic–doctor–pharmacy linkage, reports, audit log access |

---

## 6. Core Entities (Summary)

- **Patient** – Demographics, UHID, mobile, consent, contact history  
- **Clinic** – Location, network group  
- **Doctor** – Profile, specialization, license  
- **Pharmacy** – In-house / partner / external  
- **Visit** – Encounter at clinic with doctor  
- **Consultation** – Clinical content of visit (diagnosis, notes, etc.)  
- **Prescription** – Rx header + line items, routing  
- **LabOrder** – Test orders linked to visit  
- **LabResult** – Result attachment and verification  
- **InventoryBatch** – Pharmacy stock with expiry  
- **Consent** – Patient consent for network access  
- **AuditLog** – Access and change history  

---

## 7. Module Specifications

### Module A: Front Desk & Patient Registration

#### A1. Patient Identification & Search

| Req ID | Requirement | Details |
|--------|-------------|---------|
| A1.1 | Primary search by mobile number | Exact match on current primary/alias; return list if family number |
| A1.2 | Secondary search by Name + DOB | Fuzzy match on name; exact DOB; configurable sensitivity |
| A1.3 | Verification card before opening chart | **Mandatory step**: display Name, Age, Gender, last visit date, address snippet, photo (if present). User must confirm before proceeding |
| A1.4 | Search scope | Default: current clinic only. If patient has network consent: search across consented clinics |
| A1.5 | Performance | Search results returned in &lt; 2 s for 95% of queries (indexed + optional cache) |

**User story:** As a receptionist, I can search by mobile or name+DOB and see a verification card so that I never open the wrong chart.

---

#### A2. New Patient Registration

| Req ID | Requirement | Details |
|--------|-------------|---------|
| A2.1 | Mandatory fields | Name (first, last), DOB **or** Age, Gender, Mobile Number |
| A2.2 | Optional fields | Address, Guardian Name, Photo |
| A2.3 | UHID | System-generated unique ID; linked to primary mobile |
| A2.4 | Registration confirmation | Display success message and generated UHID upon saving |

| A2.5 | Duplicate detection | Before save: check existing by mobile + name/DOB; show potential duplicates for merge or “create new” |

**User story:** As a receptionist, I can register a new patient with mandatory fields and OTP so that we have a verified, unique identity.

---

#### A3. Phone Number Changes

| Req ID | Requirement | Details |
|--------|-------------|---------|
| A3.1 | Update number | Apply change immediately; log action for audit |

| A3.2 | History of previous numbers | Retain in `PatientContactAlias` with `active = false` and timestamp; do not delete for audit |

**User story:** As a receptionist, I can update a patient’s mobile after OTP to the new number so that we keep contact data correct and auditable.

---

#### A4. Family Number Handling

| Req ID | Requirement | Details |
|--------|-------------|---------|
| A4.1 | Multiple patients, one number | When search by mobile returns &gt; 1 patient, show list of verification cards (name, age, last visit, etc.) |
| A4.2 | Selection | User selects correct patient; no auto-open of chart without explicit selection |

---

#### A5. Visit Management

| Req ID | Requirement | Details |
|--------|-------------|---------|
| A5.1 | Check-in | Add patient to queue for a clinic/doctor with “Check-in” |
| A5.2 | Visit type | New | Follow-up (required for reporting and templates) |
| A5.3 | Queue view | Per clinic/doctor; show waiting patients; support ordering (e.g. priority) |

---

### Module B: Doctor Consultation Suite

#### B1. Patient Summary

| Req ID | Requirement | Details |
|--------|-------------|---------|
| B1.1 | Display | Allergies, Active medications, Previous visits (summary), Chronic conditions |
| B1.2 | Source | Allergies and active meds from structured data; visits from Visit + Consultation |

---

#### B2. Consultation Workflow

Structured steps (order can be configurable per clinic):

1. **Diagnosis** (primary/secondary)
2. **Presenting complaints**
3. **Past history**
4. **Examination**
5. **Discussion** (private notes – doctor-only by default)
6. **Recommendation**
7. **Investigations** (link to lab orders)

All steps optional except at least one of diagnosis or complaints for a valid consultation.

---

#### B3. Templates

| Req ID | Requirement | Details |
|--------|-------------|---------|
| B3.1 | Diagnosis templates | Predefined common diagnoses for quick selection |
| B3.2 | Usage | Selection applies to current consultation; editable after apply |

---

### Module C: Lab & Investigation

#### C1. Ordering

| Req ID | Requirement | Details |
|--------|-------------|---------|
| C1.1 | Test search | Search and select tests from master test list |
| C1.2 | Pricing | Auto-populate standard price per test (from test master or clinic-specific) |
| C1.3 | Link to visit | Lab order linked to `visit_id` and patient via visit |

---

#### C2. Dynamic Billing & Concessions

| Req ID | Requirement | Details |
|--------|-------------|---------|
| C2.1 | Standard pricing | Default price from test/clinic config |
| C2.2 | Concession options | Buttons: 50%, 75%, Pro Bono (or custom %) |
| C2.3 | Concession reason | Mandatory reason + user ID stored with order; reported for audit |

---

#### C3. Results

| Req ID | Requirement | Details |
|--------|-------------|---------|
| C3.1 | Attach results | PDF/image upload per order or per test |
| C3.2 | Verification | Mark as “verified” by lab (user + timestamp); visible in doctor view |

---

### Module D: E-Prescription & Pharmacy

#### D1. Prescription Writing

| Req ID | Requirement | Details |
|--------|-------------|---------|
| D1.1 | Drug database | Search by brand/generic; link to master drug list |
| D1.2 | Dosage shortcuts | OD, BD, TID, QID, SOS/PRN, etc.; stored in standard form |
| D1.3 | Multi-language labels | Support for printed labels in configured languages |

---

#### D2. Safety

| Req ID | Requirement | Details |
|--------|-------------|---------|
| D2.1 | Allergy alert | If prescribed drug matches patient allergy: **hard stop** with confirmation (override only with reason + log) |
| D2.2 | AI Dosage Assistant | Limited to **curated lookup table** only; no free-form AI generation |
| D2.3 | AI usage logging | All AI suggestions and overrides logged (user, time, action) |

---

#### D3. Inventory Management

| Req ID | Requirement | Details |
|--------|-------------|---------|
| D3.1 | Batch tracking | Batch ID, expiry date, quantity, cost/selling price |
| D3.2 | FEFO | First-Expiry-First-Out enforced for dispensing; override requires reason + user |
| D3.3 | Real-time stock | After billing/dispense, update quantity on hand immediately |
| D3.4 | Expired stock | Mark and exclude from FEFO; separate handling workflow (write-off/adjustment) |

---

### Module E: Clinic–Doctor–Pharmacy Linkage

#### E1. Link Rules

| Req ID | Requirement | Details |
|--------|-------------|---------|
| E1.1 | Clinic ↔ Doctor | Affiliation (e.g. visiting, full-time); which doctors work at which clinics |
| E1.2 | Clinic ↔ Pharmacy | Relationship: In-house | Partner | External |
| E1.3 | Doctor ↔ Pharmacy | Preferred pharmacy (optional) per doctor for routing |

---

#### E2. Prescription Routing

| Req ID | Requirement | Details |
|--------|-------------|---------|
| E2.1 | Auto-route | If doctor has preferred pharmacy and it is linked to clinic, auto-set `routed_pharmacy_id` |
| E2.2 | Manual override | User can select different pharmacy or “no routing” (patient takes script elsewhere) |
| E2.3 | Export | Allow export/print for external dispensing when not routed |

---

### Module F: Multi-Clinic Sync

#### F1. Access Scope

| Req ID | Requirement | Details |
|--------|-------------|---------|
| F1.1 | Default scope | Clinic-only: patient and visit data visible only at creating clinic unless consent given |
| F1.2 | Network scope | If patient has consented to “network” access, other clinics in same network can see (per consent type) |

---

#### F2. Sync

| Req ID | Requirement | Details |
|--------|-------------|---------|
| F2.1 | Offline creation | Visits, consultations, prescriptions can be created offline; stored in local queue |
| F2.2 | Conflict detection | On sync, detect version/update conflicts (e.g. same entity updated in two places) |
| F2.3 | Conflict resolution | Defined rules + manual resolution UI; target resolution within 24 hours |
| F2.4 | Entity versioning | Visits and Prescriptions (and related entities) have version/updated_at for conflict detection |

---

### Module G: Security & Compliance

#### G1. Access Control

| Req ID | Requirement | Details |
|--------|-------------|---------|
| G1.1 | Role-based access | Per module; matrix of role × feature (e.g. Receptionist cannot edit doctor notes) |
| G1.2 | Doctor notes | Discussion/private notes visible only to prescribing doctor (and admins for audit) |

---

#### G2. Audit Logging

| Req ID | Requirement | Details |
|--------|-------------|---------|
| G2.1 | Log reads and writes | For patient data (chart open, patient update, prescription write, etc.) |
| G2.2 | Fields | Actor, action, entity type, entity id, clinic_id, timestamp; optional payload hash |

---

#### G3. Encryption

| Req ID | Requirement | Details |
|--------|-------------|---------|
| G3.1 | Data at rest | PHI encrypted at rest (DB and backups) |
| G3.2 | Data in transit | TLS for all APIs and sync |

---

## 8. Non-Functional Requirements

| ID | NFR | Target / Rule |
|----|-----|----------------|
| NFR1 | Search performance | &lt; 2 s for 95% of patient search queries |
| NFR2 | Offline mode | Core workflows (consultation, prescription) available offline with sync when online |
| NFR3 | Uptime | 99.5% |
| NFR4 | Data retention | Minimum 7 years for patient and clinical data |
| NFR5 | Backup | Daily incremental, weekly full; restore tested periodically |
| NFR6 | Key rotation | Plan and procedure for encryption key rotation without data loss |

---

## 9. Open Issues & Assumptions

### Open Issues

- **Legal compliance target:** Which standard (e.g. HIPAA, GDPR, local health data law) is the primary target? To be confirmed.
- **Lab partner integrations:** Scope of LIS integration (full vs manual upload only) to be defined.
- **Pharmacy billing ownership:** Who bills the patient when pharmacy is partner vs in-house (clinic vs pharmacy) to be defined.

### Assumptions

- Single organization or legally bound network; no multi-tenant SaaS in Phase 1.
- Staff use shared devices or assigned devices with role-based login; no patient self-service app in Phase 1.
- OTP delivery via SMS gateway; fallback (e.g. no SMS) to be defined.
- “Curated” drug and dosage table is maintained by organization and updated via admin process.

---

## 10. Dependencies Between Modules

```
A (Front Desk) ──────────────────────────────────────────┐
   │                                                      │
   ├──► B (Consultation) depends on A (Visit, Patient)   │
   │         │                                            │
   │         ├──► C (Lab) depends on B/Visit              │
   │         └──► D (Prescription) depends on B, E        │
   │                   │                                  │
   │                   └──► D3 (Inventory) at pharmacy   │
   │                                                      │
   E (Linkage) ─── used by D (routing)                   │
   F (Sync) ───── applies to A, B, C, D (offline + sync) │
   G (Security) ─ applies to all                         │
```

---

## 11. Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.2 | — | — | Baseline |
| 2.0 | 2025-02-08 | — | Detailed PRD: roles, module specs, NFRs, dependencies, open issues |
