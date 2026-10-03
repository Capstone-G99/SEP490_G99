# User Roles & Permissions — PMIMS

> Canonical sources: `README.md` §5, `doc_raw/Report-3_Software Requirement Specification.md` §4.1 (Actors) and §4.4 (Permission Matrix).

## 1. Actors

| # | Actor | Description |
|---|---|---|
| 1 | **User** (base) | General authenticated staff member with common account access, profile viewing and basic instrument search / viewing rights. Specialized roles inherit from this actor. |
| 2 | **Warehouse Staff** | Warehouse operational staff: physically receive shipments, perform initial goods inspection, run inventory stocktaking, report discrepancies / damages. |
| 3 | **Warehouse Manager** | Warehouse supervisor: inventory control, set thresholds, approve adjustments, assign repair tasks, monitor workflow, generate purchase recommendations. |
| 4 | **Repair Technician** | Technical staff: inspect damaged / returned instruments, diagnose faults, perform repairs, log parts / materials used, update maintenance statuses. |
| 5 | **Business Owner** | Executive stakeholder: high-level business analytics, overall inventory / repair performance, approve or reject inventory purchase proposals. |
| 6 | **Admin** | System administrator: user accounts, role assignments, password resets, system configuration, system-activity monitoring. |

> **Important.** Report-3 §4.1 lists "User" as the *base* actor from which the specialised staff roles inherit common capabilities. In the **Permission Matrix** (§4.4) only the five specialised roles appear as columns — there is **no separate "User" login** in v1 beyond these five. See `README.md` §5.

## 2. Staff profile ↔ base user relationship

```
USER  (base account)
   │   1 : 1
   ├──▶ WAREHOUSE_MANAGER
   ├──▶ WAREHOUSE_STAFF
   └──▶ REPAIR_TECHNICIAN
```

Rules:

- Each user account has **at most one** specialised staff profile.
- Every staff profile must link to an **active** user account.
- Employment status (`Active / Suspended / Terminated`) is tracked on the profile; suspending the profile does not deactivate the user account.

## 3. Role responsibilities (high level)

| Role | Main responsibilities |
|---|---|
| **Admin** | Manage user accounts, roles, permissions, authentication administration, system configuration, activity monitoring. |
| **Business Owner** | Review high-level business and inventory dashboards, reports, and purchase-proposal decisions. |
| **Warehouse Manager** | Control inventory, approve adjustments, configure thresholds, assign repair work, monitor operations, generate operational reports. |
| **Warehouse Staff** | Receive goods, inspect incoming items, conduct stocktaking, record discrepancies, perform warehouse operations. |
| **Repair Technician** | Diagnose instruments, execute repairs, record spare-part usage, update repair status, perform / record quality inspection. |

## 4. Permission matrix (canonical)

Legend: **Full** = unrestricted · **Restricted** = conditions apply (see footnotes) · **No** = denied.

| Entity | Action | Admin | Business Owner | Warehouse Manager | Warehouse Staff | Repair Technician |
|---|---|:---:|:---:|:---:|:---:|:---:|
| User account | Create / Update / Deactivate | Full | No | No | No | No |
| User account | Assign Role / Reset Password | Full | No | No | No | No |
| User account | View Own Profile / Change Password | Full | Full | Full | Full | Full |
| System | Configuration & Monitoring | Full | No | No | No | No |
| System | View User Audit Activity | Full | No | No | No | No |
| Instrument Catalog | Search & View List / Details | Full | Full | Full | Full | Full |
| Instrument Inbound | Receive & Inspect Goods | No | No | Full | Full | No |
| Stocktaking | Conduct Audit & Report Adjustment | No | No | Full | Full | No |
| Stock Discrepancy | Approve Stock Adjustment | No | No | Full | No | No |
| Stock Thresholds | Set Minimum & Reorder Points | No | No | Full | No | No |
| Repair Tasks | Assign & Monitor Workflow | No | No | Full | No | No |
| Repair Execution | Diagnose, Log Parts & Update Status | No | No | No | No | Full |
| Repair Completion | Approve Repair Sign-off | No | No | Full | No | No |
| Purchase Proposal | Generate Recommendation | No | No | Full | No | No |
| Purchase Proposal | Approve / Reject Proposal | No | Full | No | No | No |
| Reports | View Operational Reports | No | Full | Full | No | No |
| Reports | View Business Dashboards & Overview | No | Full | No | No | No |
| Reports | Export Reports | No | Full | Full | No | No |

## 5. Footnotes / clarifications

1. **"View Own Profile / Change Password"** applies to every authenticated account regardless of role — it is the minimum capability inherited from the base `User` actor.
2. **"Approve Stock Adjustment"** for Warehouse Manager is **Restricted** by the per-manager *approval limit* (Report-3 rule "Direct Stock Adjustment Approval Limit"): adjustments above the manager's limit escalate up to the Business Owner.
3. **"Receive & Inspect Goods"** is `Full` for both Warehouse Manager and Warehouse Staff — managers can perform the operation but typically delegate it to staff.
4. **"Approve Repair Sign-off"** is a Warehouse Manager action that finalises a `QUALITY_CHECK` result (Pass / Fail / Conditional).
5. **"Export Reports"** is available to Business Owner and Warehouse Manager. The Repair Technician role does not appear in the canonical matrix for report export; if a future iteration needs it, it must be added explicitly.

## 6. Authentication rules (Report-3 §1.2 Login System + Job JOB-01)

| Rule | Description |
|---|---|
| Account-required | A valid user account must exist and be authorised. |
| Password hashing | Passwords are **never** stored in plaintext; stored as a bcrypt-style hash. |
| Failed-login lockout | After **5** consecutive failed attempts, the account is locked for **30 minutes**. |
| Background unlock | Job `JOB-01` (Unlock Expired Locked Accounts) runs every **15 minutes** and resets the failed-login counter for accounts whose lockout window has expired. |
| Session expiry | Authenticated session expires after a configured period of inactivity. |
| Activity logging | Every login success / failure is written to the activity / audit log. |

## 7. Account lifecycle

```
User account:  Active  ──▶ Locked ──▶ Active        (auto by JOB-01)
                            │
                            └────▶ Inactive       (manual, by Admin)
Staff profile: Active  ──▶ Suspended ──▶ Active    (manual, by Admin)
                         └────▶ Terminated         (manual, by Admin)
```

## 8. Quick reference: who can do what?

| Capability | Admin | Business Owner | Warehouse Manager | Warehouse Staff | Repair Technician |
|---|:---:|:---:|:---:|:---:|:---:|
| Receive & inspect goods | | | ✔ | ✔ | |
| Conduct stocktake | | | ✔ | ✔ | |
| Approve stock adjustment | | | ✔ (within limit) | | |
| Set stock thresholds | | | ✔ | | |
| Assign repair tasks | | | ✔ | | |
| Diagnose / repair / log parts | | | | | ✔ |
| Approve repair completion | | | ✔ | | |
| Generate purchase recommendation | | | ✔ | | |
| Approve purchase proposal | | ✔ | | | |
| View operational reports | | ✔ | ✔ | | |
| View business dashboard | | ✔ | | | |
| Export reports | | ✔ | ✔ | | |
| Manage user accounts / roles | ✔ | | | | |
| System configuration & monitoring | ✔ | | | | |