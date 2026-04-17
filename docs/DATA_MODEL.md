# Data Model — Integrated Multi-Clinic Management System

**Version:** 2.0  
**Status:** Draft  
**Last Updated:** 2025-02-08

This document defines the core tables, relationships, constraints, indexes, and sync/versioning fields for implementation and search performance.

---

## 1. Conventions

- **Primary keys:** `*_id` (UUID or bigint, as noted).
- **Timestamps:** `created_at`, `updated_at` in UTC.
- **Soft delete:** Use `status` (e.g. `active`, `inactive`, `cancelled`) where applicable; avoid hard deletes for audit.
- **Sync:** Tables that participate in offline sync include `version` (monotonic) and `updated_at`; optional `sync_status`, `last_synced_at` where needed.

---

## 2. Reference / Master Data (Examples)

These support the core model; exact structure may depend on your reference data strategy.

| Table | Purpose |
|-------|--------|
| **Drug** | drug_id, name, generic_name, form, strength_unit, standard_dose_max (for AI lookup) |
| **TestMaster** | test_id, code, name, default_price, unit |
| **DiagnosisTemplate** | template_id, code, name, category |
| **NetworkGroup** | network_group_id, name (group of clinics that can share data when consented) |

---

## 3. Core Entity Relationship Overview

```
Patient ──┬── PatientContactAlias
          ├── PatientConsent
          └── Visit ──┬── Consultation
                      ├── Prescription ─── PrescriptionItem
                      └── LabOrder ─── LabResult

Clinic ───┬── ClinicDoctor (Doctor)
          ├── ClinicPharmacy (Pharmacy)
          └── Visit

Doctor ─── DoctorPharmacy (Pharmacy)

Pharmacy ─── InventoryBatch

(Global) AuditLog
```

---

## 4. Table Definitions

### 4.1 Patient

Stores demographic and identity data. UHID is the stable public identifier.

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| patient_id | UUID / BIGINT | N | — | PK |
| uhid | VARCHAR(32) | N | — | Unique Health ID (system-generated), unique |
| first_name | VARCHAR(100) | N | — | |
| last_name | VARCHAR(100) | Y | — | |
| dob | DATE | Y | — | Either dob or age_at_registration required |
| age_at_registration | INT | Y | — | Used when DOB unknown |
| gender | VARCHAR(20) | Y | — | e.g. M, F, O, Unknown |
| primary_mobile | VARCHAR(20) | N | — | E.164 recommended |
| address | TEXT | Y | — | |
| guardian_name | VARCHAR(200) | Y | — | |
| photo_url | VARCHAR(500) | Y | — | |
| status | VARCHAR(20) | N | active | active \| inactive \| merged |
| created_at | TIMESTAMPTZ | N | now() | |
| updated_at | TIMESTAMPTZ | N | now() | |
| version | INT | N | 1 | For optimistic locking / sync |

**Constraints:** UNIQUE(uhid), UNIQUE(primary_mobile) only if business rule is one patient per number; otherwise allow duplicates for family number and use PatientContactAlias.

**Indexes:**
- `idx_patient_primary_mobile` ON (primary_mobile)
- `idx_patient_uhid` ON (uhid)
- `idx_patient_name_dob` ON (LOWER(first_name), LOWER(last_name), dob) — for name+DOB search
- `idx_patient_updated_at` ON (updated_at) — for sync

---

### 4.2 PatientContactAlias

History of phone numbers for a patient (current and past). Used for search and OTP.

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| alias_id | UUID / BIGINT | N | — | PK |
| patient_id | UUID / BIGINT | N | — | FK → Patient |
| mobile | VARCHAR(20) | N | — | |
| is_primary | BOOLEAN | N | false | Only one true per patient at a time |
| active | BOOLEAN | N | true | false when superseded by number change |
| created_at | TIMESTAMPTZ | N | now() | |
| deactivated_at | TIMESTAMPTZ | Y | — | When number was replaced |

**Indexes:**
- `idx_patient_alias_mobile` ON (mobile) WHERE active = true — main search
- `idx_patient_alias_patient` ON (patient_id)

---

### 4.3 PatientConsent

Consent for data access scope (e.g. clinic-only vs network).

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| consent_id | UUID / BIGINT | N | — | PK |
| patient_id | UUID / BIGINT | N | — | FK → Patient |
| consent_type | VARCHAR(50) | N | — | e.g. network_access, marketing |
| scope | VARCHAR(50) | Y | — | clinic \| network \| specific_clinics |
| status | VARCHAR(20) | N | active | active \| revoked |
| effective_date | DATE | N | — | |
| revoked_at | TIMESTAMPTZ | Y | — | |
| created_at | TIMESTAMPTZ | N | now() | |
| updated_at | TIMESTAMPTZ | N | now() | |

**Indexes:**
- `idx_consent_patient_type` ON (patient_id, consent_type) WHERE status = 'active'

---

### 4.4 Clinic

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| clinic_id | UUID / BIGINT | N | — | PK |
| name | VARCHAR(200) | N | — | |
| address | TEXT | Y | — | |
| network_group_id | UUID / BIGINT | Y | — | FK → NetworkGroup (for sync scope) |
| status | VARCHAR(20) | N | active | |

**Indexes:**
- `idx_clinic_network` ON (network_group_id)

---

### 4.5 Doctor

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| doctor_id | UUID / BIGINT | N | — | PK |
| name | VARCHAR(200) | N | — | |
| specialization | VARCHAR(100) | Y | — | |
| license_no | VARCHAR(50) | Y | — | |
| status | VARCHAR(20) | N | active | |

---

### 4.6 ClinicDoctor

Clinic–Doctor affiliation.

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| clinic_id | UUID / BIGINT | N | — | FK → Clinic |
| doctor_id | UUID / BIGINT | N | — | FK → Doctor |
| affiliation_type | VARCHAR(30) | Y | — | e.g. full_time, visiting |
| status | VARCHAR(20) | N | active | |
| created_at | TIMESTAMPTZ | N | now() | |

**PK:** (clinic_id, doctor_id)  
**Indexes:** `idx_clinic_doctor_clinic` ON (clinic_id), `idx_clinic_doctor_doctor` ON (doctor_id)

---

### 4.7 Pharmacy

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| pharmacy_id | UUID / BIGINT | N | — | PK |
| name | VARCHAR(200) | N | — | |
| address | TEXT | Y | — | |
| type | VARCHAR(30) | Y | — | in_house \| partner \| external |
| status | VARCHAR(20) | N | active | |

---

### 4.8 ClinicPharmacy

Clinic–Pharmacy relationship for routing and visibility.

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| clinic_id | UUID / BIGINT | N | — | FK → Clinic |
| pharmacy_id | UUID / BIGINT | N | — | FK → Pharmacy |
| relationship_type | VARCHAR(30) | N | — | in_house \| partner \| external |
| status | VARCHAR(20) | N | active | |
| created_at | TIMESTAMPTZ | N | now() | |

**PK:** (clinic_id, pharmacy_id)  
**Indexes:** `idx_clinic_pharmacy_clinic` ON (clinic_id), `idx_clinic_pharmacy_pharmacy` ON (pharmacy_id)

---

### 4.9 DoctorPharmacy

Doctor’s preferred pharmacy (optional) for auto-routing.

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| doctor_id | UUID / BIGINT | N | — | FK → Doctor |
| pharmacy_id | UUID / BIGINT | N | — | FK → Pharmacy |
| preferred | BOOLEAN | N | false | One preferred per doctor per clinic context if needed |
| status | VARCHAR(20) | N | active | |
| created_at | TIMESTAMPTZ | N | now() | |

**PK:** (doctor_id, pharmacy_id)  
**Indexes:** `idx_doctor_pharmacy_doctor` ON (doctor_id)

---

### 4.10 Visit

One encounter: patient at clinic with doctor.

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| visit_id | UUID / BIGINT | N | — | PK |
| patient_id | UUID / BIGINT | N | — | FK → Patient |
| clinic_id | UUID / BIGINT | N | — | FK → Clinic |
| doctor_id | UUID / BIGINT | N | — | FK → Doctor |
| visit_type | VARCHAR(20) | N | — | new \| follow_up |
| status | VARCHAR(20) | N | open | open \| completed \| cancelled \| no_show |
| created_at | TIMESTAMPTZ | N | now() | |
| updated_at | TIMESTAMPTZ | N | now() | |
| version | INT | N | 1 | For sync conflict detection |
| sync_status | VARCHAR(20) | Y | — | pending \| synced \| conflict (optional) |

**Indexes:**
- `idx_visit_patient` ON (patient_id)
- `idx_visit_clinic_created` ON (clinic_id, created_at DESC) — last visit by clinic
- `idx_visit_updated_at` ON (updated_at) — sync

---

### 4.11 Consultation

Clinical content of a visit. One-to-one with Visit for current design.

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| consultation_id | UUID / BIGINT | N | — | PK (optional; can use visit_id as PK) |
| visit_id | UUID / BIGINT | N | — | FK → Visit, UNIQUE |
| diagnosis_code | VARCHAR(50) | Y | — | Or FK to diagnosis template |
| complaints | TEXT | Y | — | Presenting complaints |
| past_history | TEXT | Y | — | |
| examination | TEXT | Y | — | |
| discussion_notes | TEXT | Y | — | Private; doctor-only by policy |
| recommendations | TEXT | Y | — | |
| created_at | TIMESTAMPTZ | N | now() | |
| updated_at | TIMESTAMPTZ | N | now() | |
| version | INT | N | 1 | Sync |

**Indexes:** `idx_consultation_visit` ON (visit_id)

---

### 4.12 Prescription

Header for a prescription linked to a visit; routing and status.

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| rx_id | UUID / BIGINT | N | — | PK |
| visit_id | UUID / BIGINT | N | — | FK → Visit |
| status | VARCHAR(20) | N | draft | draft \| active \| dispensed \| cancelled |
| routed_pharmacy_id | UUID / BIGINT | Y | — | FK → Pharmacy (null = not routed) |
| created_at | TIMESTAMPTZ | N | now() | |
| updated_at | TIMESTAMPTZ | N | now() | |
| version | INT | N | 1 | Sync |
| sync_status | VARCHAR(20) | Y | — | optional |

**Indexes:**
- `idx_rx_visit` ON (visit_id)
- `idx_rx_pharmacy_status` ON (routed_pharmacy_id, status)
- `idx_rx_updated_at` ON (updated_at)

---

### 4.13 PrescriptionItem

Line items for a prescription.

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| rx_item_id | UUID / BIGINT | N | — | PK |
| rx_id | UUID / BIGINT | N | — | FK → Prescription |
| drug_id | UUID / BIGINT | N | — | FK → Drug |
| dose | VARCHAR(100) | Y | — | e.g. 5mg, 10ml |
| frequency | VARCHAR(50) | Y | — | OD, BD, TID, SOS, etc. |
| duration | VARCHAR(50) | Y | — | e.g. 5 days, 2 weeks |
| instructions | TEXT | Y | — | Free text |
| sort_order | INT | Y | 0 | Display order |

**Indexes:** `idx_rx_item_rx` ON (rx_id)

---

### 4.14 LabOrder

Single test order (or one row per test if multiple tests per order). Expand to LabOrderHeader + LabOrderItem if one order can have many tests.

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| lab_order_id | UUID / BIGINT | N | — | PK |
| visit_id | UUID / BIGINT | N | — | FK → Visit |
| test_id | UUID / BIGINT | N | — | FK → TestMaster |
| base_price | DECIMAL(12,2) | N | — | Standard price |
| concession_type | VARCHAR(20) | Y | — | full \| 50 \| 75 \| pro_bono \| custom |
| concession_reason | VARCHAR(200) | Y | — | Required when concession applied |
| concession_by_user_id | UUID / BIGINT | Y | — | FK → User |
| final_price | DECIMAL(12,2) | N | — | After concession |
| status | VARCHAR(20) | N | ordered | ordered \| sample_collected \| result_entered \| verified |
| created_at | TIMESTAMPTZ | N | now() | |

**Indexes:**
- `idx_lab_order_visit` ON (visit_id)
- `idx_lab_order_status` ON (status)

---

### 4.15 LabResult

Result attachment and verification.

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| lab_result_id | UUID / BIGINT | N | — | PK |
| lab_order_id | UUID / BIGINT | N | — | FK → LabOrder |
| result_file_url | VARCHAR(500) | Y | — | PDF/image storage path or URL |
| result_value | VARCHAR(200) | Y | — | Optional structured value |
| verified_by | UUID / BIGINT | Y | — | FK → User |
| verified_at | TIMESTAMPTZ | Y | — | |
| created_at | TIMESTAMPTZ | N | now() | |

**Indexes:** `idx_lab_result_order` ON (lab_order_id)

---

### 4.16 InventoryBatch

Pharmacy stock by batch (FEFO).

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| batch_id | UUID / BIGINT | N | — | PK |
| pharmacy_id | UUID / BIGINT | N | — | FK → Pharmacy |
| drug_id | UUID / BIGINT | N | — | FK → Drug |
| batch_number | VARCHAR(50) | Y | — | |
| expiry_date | DATE | N | — | |
| qty_on_hand | DECIMAL(12,3) | N | 0 | |
| cost_price | DECIMAL(12,2) | Y | — | |
| selling_price | DECIMAL(12,2) | Y | — | |
| created_at | TIMESTAMPTZ | N | now() | |
| updated_at | TIMESTAMPTZ | N | now() | |

**Indexes:**
- `idx_inv_pharmacy_drug` ON (pharmacy_id, drug_id)
- `idx_inv_expiry` ON (pharmacy_id, expiry_date) — FEFO ordering
- `idx_inv_expiry_positive` ON (pharmacy_id, expiry_date) WHERE qty_on_hand > 0

---

### 4.17 AuditLog

Immutable log for access and changes.

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| audit_id | BIGINT / UUID | N | — | PK |
| actor_id | UUID / BIGINT | Y | — | User/system |
| actor_role | VARCHAR(50) | Y | — | |
| action | VARCHAR(50) | N | — | read \| create \| update \| delete \| override |
| entity_type | VARCHAR(50) | N | — | patient, visit, prescription, etc. |
| entity_id | VARCHAR(100) | N | — | |
| clinic_id | UUID / BIGINT | Y | — | |
| payload_snapshot | JSONB / TEXT | Y | — | Optional diff or key fields |
| timestamp | TIMESTAMPTZ | N | now() | |

**Indexes:**
- `idx_audit_entity` ON (entity_type, entity_id)
- `idx_audit_actor_time` ON (actor_id, timestamp DESC)
- `idx_audit_clinic_time` ON (clinic_id, timestamp DESC)
- `idx_audit_timestamp` ON (timestamp) — retention/archival

---

## 5. Sync and Versioning (Summary)

- **Version field:** Use on Patient, Visit, Consultation, Prescription (and optionally PrescriptionItem if edited independently). Increment on every update; compare on sync to detect conflicts.
- **updated_at:** Use for “last change” and sync window queries.
- **sync_status:** Optional on Visit/Prescription: `pending`, `synced`, `conflict`. When conflict, surface in Sync Queue UI for resolution.
- **Conflict resolution:** Prefer “last write wins” with version check; if versions diverge, require manual resolution (show both versions, let user choose or merge).

---

## 6. Search Performance (Index Summary)

| Use case | Table(s) | Index |
|----------|----------|--------|
| Search by mobile | Patient, PatientContactAlias | primary_mobile; alias (mobile) WHERE active |
| Search by name + DOB | Patient | (LOWER(first_name), LOWER(last_name), dob) |
| Last visit by patient | Visit | (patient_id, created_at DESC) or (clinic_id, created_at DESC) |
| Prescriptions for pharmacy | Prescription | (routed_pharmacy_id, status) |
| FEFO batch pick | InventoryBatch | (pharmacy_id, expiry_date) WHERE qty_on_hand > 0 |
| Audit by entity | AuditLog | (entity_type, entity_id), (actor_id, timestamp) |

Consider caching recent patient search results (e.g. by clinic/session) to reduce DB load for repeat lookups.

---

## 7. Document History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | — | Baseline tables |
| 2.0 | 2025-02-08 | Full schema, types, indexes, sync fields, search index summary |
