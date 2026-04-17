# Implementation Checklist — Integrated Multi-Clinic Management System

**Version:** 2.0  
**Status:** Draft  
**Last Updated:** 2025-02-08

This checklist is ordered by dependency where possible. Each item includes PRD/Data Model references, acceptance criteria, and priority. Use for sprint planning and QA.

**Legend**
- **P** = Priority (H/M/L)
- **PRD** = PRD section (e.g. A1, B2, G1)
- **DM** = Data model table(s)
- **AC** = Acceptance criteria

---

## 1. Identity and Search

| # | Task | P | PRD | DM | Acceptance Criteria |
|---|------|---|-----|-----|---------------------|
| 1.1 | Implement patient search by primary mobile (exact match) | H | A1.1 | Patient, PatientContactAlias | Search by mobile returns all patients with that number (current primary or active alias). Response &lt; 2 s for 95% of calls. |
| 1.2 | Implement patient search by Name + DOB with fuzzy name match | H | A1.2 | Patient | Search by name (fuzzy) + DOB returns matching patients. Sensitivity configurable. Index on (name, dob) used. |
| 1.3 | **Verification card** before opening chart | H | A1.3 | Patient, Visit | After search, user must see verification card (Name, Age, Gender, last visit date, address snippet, photo if present). Chart opens only after explicit confirm. |
| 1.4 | Scope search by clinic / network per consent | H | A1.4, F1.1, F1.2 | Patient, PatientConsent, Clinic | Default: only patients with visits at current clinic. If patient has network consent, include in search when querying from consented clinics. |
| 1.5 | Registration confirmation after submit | H | A2.4 | Patient | On submit of new registration, display success message and UHID immediately. |

| 1.6 | Phone number change workflow | H | A3.1, A3.2 | PatientContactAlias | Change primary: update record immediately and add old number to alias history (active=false, deactivated_at set). |

| 1.7 | Family number handling: list + verification cards | H | A4.1, A4.2 | PatientContactAlias | When mobile returns &gt; 1 patient, show list of verification cards; user selects one; no auto-open chart. |
| 1.8 | Duplicate patient detection at registration | M | A2.5 | Patient, PatientContactAlias | Before saving new patient, check by mobile and name/DOB; show potential duplicates with option to merge or "Create new anyway". |
| 1.9 | UHID generation and linkage to mobile | H | A2.3 | Patient | UHID generated on first save; stored and displayed; linked to patient primary_mobile in logic/docs. |

---

## 2. Consent and Access

| # | Task | P | PRD | DM | Acceptance Criteria |
|---|------|---|-----|-----|---------------------|
| 2.1 | Consent capture for network access | H | F1.2 | PatientConsent | UI to record consent_type (e.g. network_access), scope (network), effective_date. Status active. |
| 2.2 | Default clinic-only access enforcement | H | F1.1, G1.1 | PatientConsent, Clinic | When no network consent, patient data visible only at clinics where patient has visits. Enforced in APIs and UI. |
| 2.3 | Consent withdrawal workflow | M | — | PatientConsent | UI to revoke consent; set status=revoked, revoked_at=now(). Subsequent access follows clinic-only for that consent type. |
| 2.4 | Audit logging for chart access (read) | H | G2.1, G2.2 | AuditLog | Every open of patient chart logs: actor_id, action=read, entity_type=patient, entity_id, clinic_id, timestamp. |
| 2.5 | Role-based access matrix per module | H | G1.1 | — | Matrix implemented (e.g. Receptionist: A, C create; Doctor: B, C order, D prescribe; Pharmacist: D dispense, inventory). Unauthorized actions return 403. |

---

## 3. Offline Sync

| # | Task | P | PRD | DM | Acceptance Criteria |
|---|------|---|-----|-----|---------------------|
| 3.1 | Entity versioning for Visit and Prescription | H | F2.4 | Visit, Prescription | Both tables have `version` (incremented on update) and `updated_at`. Consultation and PrescriptionItem versioned or tied to parent. |
| 3.2 | Offline creation of Visit, Consultation, Prescription | H | F2.1 | Visit, Consultation, Prescription, PrescriptionItem | Create and edit allowed when offline; stored locally with sync_status=pending (or equivalent). No hard failure when network unavailable. |
| 3.3 | Conflict detection on sync | H | F2.2 | — | On sync, compare version (and/or updated_at) for same entity from server vs client; mark conflict when both changed. |
| 3.4 | Conflict resolution rules and UI | H | F2.3 | — | Defined rule (e.g. last-write-wins with version check). When conflict detected, Sync Queue UI shows item; user can choose server, client, or manual merge. Target resolution within 24 h. |
| 3.5 | Sync queue UI | M | — | — | List of pending/conflict items; filters; actions: sync now, resolve conflict, discard (with reason). |

---

## 4. Prescribing Safety

| # | Task | P | PRD | DM | Acceptance Criteria |
|---|------|---|-----|-----|---------------------|
| 4.1 | Allergy alert with hard stop and override logging | H | D2.1 | Patient (allergies), PrescriptionItem, AuditLog | On adding drug that matches patient allergy: block save with alert. Override only with reason + user; log in AuditLog (action=override, entity=prescription). |
| 4.2 | AI Dosage Assistant restricted to curated table | H | D2.2 | Drug (or curated_dosage table) | Dosage suggestions come only from curated lookup (drug + indication/age); no free-form AI generation. |
| 4.3 | Logging for AI usage and overrides | H | D2.3 | AuditLog | Every AI suggestion shown and every override logged: actor_id, action, entity_type/entity_id, timestamp, optional payload. |
| 4.4 | Drug database and dosage shortcuts (OD, BD, TID, SOS/PRN) | H | D1.1, D1.2 | Drug, PrescriptionItem | Drug search by brand/generic; frequency stored in standard form (OD, BD, TID, etc.). |

---

## 5. Clinic–Pharmacy Linkage

| # | Task | P | PRD | DM | Acceptance Criteria |
|---|------|---|-----|-----|---------------------|
| 5.1 | Implement ClinicPharmacy and DoctorPharmacy mappings | H | E1.1–E1.3 | ClinicPharmacy, DoctorPharmacy | CRUD for clinic–pharmacy (relationship_type) and doctor–pharmacy (preferred flag). Used by routing logic. |
| 5.2 | Prescription routing rules (auto-route when preferred exists) | H | E2.1 | Prescription | When saving prescription: if doctor has preferred pharmacy linked to clinic, set routed_pharmacy_id automatically. |
| 5.3 | Manual override for pharmacy selection | H | E2.2 | Prescription | User can change routed pharmacy or set to "no routing"; patient can take script elsewhere. |
| 5.4 | Export/print for external dispensing | M | E2.3 | — | Option to export/print prescription when not routed to internal pharmacy. |

---

## 6. Billing and Concessions

| # | Task | P | PRD | DM | Acceptance Criteria |
|---|------|---|-----|-----|---------------------|
| 6.1 | Base price field and auto-populate from test/clinic config | H | C1.2, C2.1 | LabOrder, TestMaster | LabOrder has base_price; populated from TestMaster or clinic-specific price. |
| 6.2 | Concession reason and user capture | H | C2.3 | LabOrder | When concession applied: concession_type, concession_reason (required), concession_by_user_id stored. |
| 6.3 | Concession buttons (50%, 75%, Pro Bono) and final price | H | C2.2 | LabOrder | UI buttons apply discount; final_price calculated and stored. |
| 6.4 | Concession usage reporting | M | — | LabOrder | Report/dashboard: concessions by clinic, by user, by type; for audit. |

---

## 7. Inventory

| # | Task | P | PRD | DM | Acceptance Criteria |
|---|------|---|-----|-----|---------------------|
| 7.1 | FEFO enforcement for dispensing | H | D3.2 | InventoryBatch | Pick batches by expiry_date ASC where qty_on_hand &gt; 0 and expiry_date &gt; today. Override requires reason + user and logged. |
| 7.2 | Partial pack support | M | — | InventoryBatch, dispensing logic | Support dispensing less than full pack; reduce qty_on_hand by dispensed amount. |
| 7.3 | Expired stock handling | M | D3.4 | InventoryBatch | Batches with expiry_date &lt; today excluded from FEFO; separate list/workflow for write-off or adjustment. |
| 7.4 | Real-time stock update after billing/dispense | H | D3.3 | InventoryBatch | On dispense confirmation, decrement qty_on_hand for selected batch(es) immediately. |
| 7.5 | Returns and adjustments with reason | M | — | InventoryBatch, adjustment log | Returns and manual adjustments recorded with reason and user; qty_on_hand updated. |

---

## 8. Search Performance

| # | Task | P | PRD | DM | Acceptance Criteria |
|---|------|---|-----|-----|---------------------|
| 8.1 | Index on mobile, name, DOB, aliases | H | A1, NFR1 | Patient, PatientContactAlias | Indexes as in DATA_MODEL §6; explain plans show index use for search queries. |
| 8.2 | Cache recent searches (e.g. by clinic/session) | M | NFR1 | — | Recent patient search results cached; TTL and scope (e.g. clinic) defined; cache invalidated on patient update. |
| 8.3 | Scope fuzzy search by clinic (and consent) | H | A1.4, F1 | Patient, Visit, PatientConsent | Search results filtered by current clinic or network per consent; no cross-org leak. |
| 8.4 | Load test: P95 search latency &lt; 2 s | H | NFR1 | — | Under defined load, 95% of search requests complete in &lt; 2 s. |

---

## 9. Data Security

| # | Task | P | PRD | DM | Acceptance Criteria |
|---|------|---|-----|-----|---------------------|
| 9.1 | Encryption for PHI at rest | H | G3.1 | All PHI tables | DB and backups encrypted; evidence (config/certs) documented. |
| 9.2 | TLS for all APIs and sync | H | G3.2 | — | All client–server and sync channels use TLS. |
| 9.3 | Key rotation plan and procedure | M | NFR6 | — | Documented procedure for key rotation without data loss; tested in non-prod. |
| 9.4 | Backup and restore tests | H | NFR5 | — | Daily incremental and weekly full backup; restore tested at least quarterly; success criteria defined. |

---

## 10. Reporting

| # | Task | P | PRD | DM | Acceptance Criteria |
|---|------|---|-----|-----|---------------------|
| 10.1 | Clinic performance dashboard | M | — | Visit, Prescription, LabOrder | Metrics e.g. visits per day/week, prescriptions per clinic, lab orders; by clinic and optional by doctor. |
| 10.2 | Concession usage dashboard | M | 6.4 | LabOrder | Concessions by clinic, user, type; time range filter. |
| 10.3 | Prescription fulfillment tracking | H | Success metric | Prescription | Report: % of prescriptions dispensed via routed_pharmacy_id when routed; by clinic/pharmacy. |

---

## 11. Visit and Front Desk (Explicit)

| # | Task | P | PRD | DM | Acceptance Criteria |
|---|------|---|-----|-----|---------------------|
| 11.1 | Check-in and queue: add to queue, visit type New/Follow-up | H | A5.1, A5.2 | Visit | Check-in creates Visit (open) and adds to queue; visit_type = new \| follow_up. |
| 11.2 | Queue view per clinic/doctor | H | A5.3 | Visit | List waiting visits by clinic and optionally doctor; support reorder/priority if required. |
| 11.3 | Mandatory and optional registration fields | H | A2.1, A2.2 | Patient | Validation: name, DOB or age, gender, mobile required; address, guardian, photo optional. |

---

## 12. Doctor Notes and Audit

| # | Task | P | PRD | DM | Acceptance Criteria |
|---|------|---|-----|-----|---------------------|
| 12.1 | Doctor discussion notes private by default | H | G1.2 | Consultation | discussion_notes visible only to prescribing doctor and admins; enforced in API and UI. |
| 12.2 | Audit log for writes (create/update/delete) on patient data | H | G2.1 | AuditLog | Log create/update/delete for patient, visit, prescription, lab order, consent with actor, entity, clinic, timestamp. |

---

## Dependency Overview (Suggested Order)

1. **Foundation:** Data model (tables, indexes), roles and RBAC (2.5), audit logging (2.4, 12.2).
2. **Patient and identity:** Registration (1.5, 1.9, 11.3), search (1.1–1.4, 8.1, 8.3), verification card (1.3), family number (1.7), phone change (1.6), duplicate detection (1.8).
3. **Consent and scope:** Consent capture and withdrawal (2.1, 2.3), clinic-only default (2.2).
4. **Visit and consultation:** Visit/queue (11.1, 11.2), consultation workflow and templates (B1–B3), doctor notes (12.1).
5. **Lab:** Ordering and pricing (6.1–6.3), results (C3), concessions report (6.4).
6. **Pharmacy linkage:** ClinicPharmacy/DoctorPharmacy (5.1), routing (5.2, 5.3), export (5.4).
7. **Prescription and safety:** Drug DB and shortcuts (4.4), allergy alert (4.1), AI dosage (4.2, 4.3).
8. **Inventory:** Batch model, FEFO (7.1), stock update (7.4), partial pack (7.2), expired (7.3), returns (7.5).
9. **Sync:** Versioning (3.1), offline create (3.2), conflict detection (3.3), resolution and UI (3.4, 3.5).
10. **Security and ops:** Encryption (9.1, 9.2), key rotation (9.3), backup/restore (9.4).
11. **Reporting:** Dashboards and fulfillment (10.1–10.3).
12. **Performance:** Cache (8.2), load test (8.4).

---

## Traceability: Checklist → PRD

| PRD Section | Checklist Items |
|-------------|------------------|
| A1 (Identification) | 1.1–1.4, 1.7, 8.1, 8.3 |
| A2 (Registration) | 1.5, 1.8, 1.9, 11.3 |
| A3 (Phone change) | 1.6 |
| A4 (Family number) | 1.7 |
| A5 (Visit) | 11.1, 11.2 |
| B1–B3 (Consultation) | 11.x, 12.1 |
| C1–C3 (Lab) | 6.1–6.4 |
| D1–D3 (Prescription & pharmacy) | 4.1–4.4, 5.x, 7.x |
| E1–E2 (Linkage & routing) | 5.1–5.4 |
| F1–F2 (Sync) | 2.1–2.2, 3.1–3.5 |
| G1–G3 (Security) | 2.4, 2.5, 9.1–9.4, 12.1–12.2 |
| NFRs | 8.4, 9.1–9.4, 10.x |

---

## Document History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | — | Baseline checklist |
| 2.0 | 2025-02-08 | Detailed AC, PRD/DM refs, priority, dependency order, traceability |
