# Report 2 - Project Management Plan

# CAPSTONE PROJECT REPORT

Report 2 – Project Management Plan

– Hanoi, Sep 2026 –

## Table of Contents

# Change Log

# I. Project Overview

# 1. Scope and Purpose

# 2. Assumptions & Constraints

# 3. Cost & Time Estimations

# 4. Capacity Planning

# 5. Project Objectives

# 6. Risks and Mitigations

# II. Management Approach

# 1. Project Process/Methodology

# 2. Quality Management

# 3. Project Training Plan

# 4. Responsibility Assignments

# 5. Project Communications

# 6. Configuration Management

## 6.1 Document Management

## 6.2 Source Code Management

## 6.3 Tools & Infrastructures

# Change Log

| Date | A* | In charge | Change Description |
| --- | --- | --- | --- |
| 22/09/2026 | A | Project Team | Initial version |

*A - Added M - Modified D - Deleted

# I. Project Overview

# 1. Scope and Purpose

The PianoBeauty Musical Instrument Inventory Management System (PMIMS) is an internal web-based warehouse management system developed for PianoBeauty. The project aims to centralize instrument and spare-part management, record warehouse receiving and issuing transactions, manage used-instrument refurbishment, track repair orders and spare-part consumption, support FIFO inventory rotation, monitor inventory aging, and provide operational reports and audit trails.

The project scope includes instrument receiving, instrument information and status management, used-instrument lifecycle management, inventory transactions, warehouse and storage-location management, repair-order management, spare-part inventory and consumption tracking, quality inspection, FIFO and inventory-aging management, dashboards, reports, inventory adjustments, audit trails, authentication and role-based access control.

The project does not include full sales and CRM management, comprehensive accounting and general ledger functions, a public e-commerce portal, automated piano diagnosis, AI-based repair estimation, multi-company architecture, direct supplier ERP integration, IoT/RFID automation, or robotic stock detection.

# 2. Assumptions & Constraints

[Describe the assumptions on which the project is based & the imposed constraints on the project such as: Schedule, Budget, Resources, Quality, Software to be reused, Existing software to be incorporated, and Technology to be used and external interface]

| No | Description | Note |
| --- | --- | --- |
| Assumptions |  |  |
| 1 | The approved requirements in Report 3 are used as the baseline for project planning. | Requirement changes must be recorded and reviewed. |
| 2 | The project is developed for one PianoBeauty business and one warehouse environment. | Multi-company support is excluded. |
| 3 | Warehouse staff, warehouse managers and repair technicians are available for requirement clarification and acceptance review. | Confirm availability with the supervisor. |
| 4 | Users mainly access the system through desktop or laptop web browsers. | Chrome, Microsoft Edge and some other browsers are supported. |
| 5 | Instrument and spare-part codes can be entered manually or through a standard barcode scanner. | RFID and robotic hardware are excluded. |
| Constraints |  |  |
| 1 | The project duration is limited to 14 weeks. | Schedule |
| 2 | The project is completed by five student members under supervisor review. | Lecturer is not counted in development capacity. |
| 3 | A 20% capacity buffer is reserved for meetings, reviews and unexpected work. | Used in Capacity Planning. |
| 4 | The system must support role-based access, audit trails and inventory traceability | Based on Report 3. |
| 5 | Standard page and transaction response time should be approximately 2 seconds. | Based on the Performance NFR. |

# 3. Cost & Time Estimations

[Create/Provide the list of project’s work packages (screens, functions, documents, etc.), relevant estimated efforts (in person-days or pds), and deadlines to complete them in the form of table below]

| # | Work Package | Effort(pds) | Due Date |
| --- | --- | --- | --- |
| 1 | Stage 1: Project Initiating (week 1) | 6 | Week 1 |
| 1.1 | Report 1 (Project Introduction) | 6 | Week 1 |
| 2. | Stage 2: Project Planning & Initial Requirements (weeks 2-3) | 28 | Week 3 |
| 2.1 | Report 3: SRS v0.9 (Overall Requirement) | 12 | Week 3 |
| 2.2 | Business workflow prototype | 8 | Week 3 |
| 2.3 | Report 2: Project Management Plan v1.0 | 8 | Week 3 |
| 3 | Stage 3: Software Design (weeks 4-5) | 32 | Week 5 |
| 3.1 | Technical Proof of Concept for the web application, database and main workflow | 10 | Week 5 |
| 3.2 | Report 4: Software Design Specification v1.0 | 10 | Week 5 |
| 3.3 | Report 5: Test Planning | 7 | Week 5 |
| 3.4 | Report 3: SRS v1.0 baseline | 5 | Week 5 |
| 4 | Stage 4: Incremental Implementation (Weeks 6-11) | 146 | Week 11 |
| 4.1 | Iteration 1: System Foundation (Weeks 6-7) | 45 | Week 7 |
| 4.1.1 | Detailed Design v1.1 for Iteration 1 | 7 | Week 7 |
| 4.1.2 | Code Package and Unit Testing for Iteration 1 | 20 | Week 7 |
| 4. 1.3 | Integration Test Cases for Iteration 1 | 5 | Week 7 |
| 4. 1.4 | Integration Test Report for Iteration 1 | 5 | Week 7 |
| 4.1.5 | Report 3: SRS v1.1 for Iteration 2 planning | 4 | Week 7 |
| 4.1.6 | Software Package Version 1 | 4 | Week 7 |
| 4.2 | Iteration 2: Repair and Spare-Part Management (Weeks 8-9) | 48 | Week 9 |
| 4.2.1 | Detailed Design v1.2 for Iteration 2 | 7 | Week 9 |
| 4.2.2 | Code Package and Unit Testing for Iteration 2 | 22 | Week 9 |
| 4. 2.3 | Integration Test Cases for Iteration 2 | 5 | Week 9 |
| 4. 2.4 | Integration Test Report for Iteration 2 | 5 | Week 9 |
| 4.2.5 | Report 3: SRS v1.2 for Iteration 3 planning | 5 | Week 9 |
| 4.2.6 | Software Package Version 2 | 4 | Week 9 |
| 4.3 | Iteration 3: FIFO, Aging and Reporting (Weeks 10-11) | 53 | Week 11 |
| 4.3.1 | Detailed Design v1.3 for Iteration 3 | 7 | Week 11 |
| 4.3.2 | Code Package and Unit Testing for Iteration 3 | 24 | Week 11 |
| 4.3.3 | Integration Test Cases for Iteration 3 | 6 | Week 11 |
| 4.3.4 | Integration Test Report for Iteration 3 | 6 | Week 11 |
| 4.3.5 | System Test Cases for the integrated product | 6 | Week 11 |
| 4.3.6 | Software Package Version 3 | 4 | Week 11 |
| 5 | Stage 5: Release Verification and Validation (Weeks 12-13) | 20 | Week 13 |
| 5.1 | Report 5: System Test Report | 8 | Week 13 |
| 5.2 | Report 5: Acceptance Test Support | 4 | Week 13 |
| 5.3 | Report 6: User Guides (Installation Guides, User Manuals) | 5 | Week 13 |
| 5.4 | Final Software Package (Documents, Source Codes, etc.) | 3 | Week 13 |
| 6 | Stage 6: Closing (week 14) | 8 | Week 14 |
| 6.1 | Report 7: Final Project Report | 6 | Week 14 |
| 6.2 | Presentation File | 2 | Week 14 |

# 4. Capacity Planning

| Item | Value |
| --- | --- |
| Hours per person per week | 20 hours (4 hours/day x 5 days) |
| Team total per week | 5 x 20 = 100 hours/week |
| Total duration | 14 weeks |
| Gross capacity | 1400 hours |
| Buffer (meetings, reviews, unplanned — 20%) | 280 hours |
| Effective working capacity (80%) | 1120 hours |

# 5. Project Objectives

[Provide the project committed objectives and then actual metrics at the end of the project, you can adjust add extra objectives for the project]

| # | Metric | Unit | Planned | Actual | Notes / References |
| --- | --- | --- | --- | --- | --- |
| 1 | Effort Usage | Person-day | <=240 |  | Compared with the approved project estimate. |
| 2 | Review Defects | No of defects | 0 critical defects open at each baseline |  | Review records and change log. |
| 3 | Unit Test Defects | No of defects | 0 critical defects open at iteration exit |  | Unit test reports. |
| 4 | Integration Test Defects | No of defects | 0 critical defects open at iteration exit |  | Integration test reports. |
| 5 | System Test Defects | No of defects | 0 critical defects open at release |  | System test report. |
| 6 | Acceptance Test Defects | No of defects | 0 critical defects open at final acceptance |  | Acceptance test evidence. |
| 7 | Timeliness | % | >= 90% on-time deliverables |  | On-time deliverables / total deliverables. |
| 8 | Requirement Completeness | % | 100% of approved requirements traced and tested |  | Requirement traceability matrix. |
| 9 | Critical NFR Coverage | % | 100% of critical performance and security NFRs verified |  | NFR and system test evidence. |

# 6. Risks and Mitigations

[List out the details on project risks in the table below, 5 risks at maximum]

| # | Risk | Prob | Impact | Mitigation |
| --- | --- | --- | --- | --- |
| R01 | Scope inconsistencies remain between Report 1 and Report 3. | Medium | High | Use Report 3 as the requirements baseline, maintain a change log and create a requirement traceability matrix. |
| R02 | The team falls behind because implementation and document work overlap. | Medium | High | Track progress weekly, prioritize the next increment and retain a 20% capacity buffer. |
| R03 | Warehouse and repair domain information is incomplete or changes late. | Medium | High | Use receiving, repair and inventory scenarios during reviews and obtain supervisor or stakeholder feedback before baselines. |
| R04 | Inventory, repair and spare-part data become inconsistent across transactions. | Medium | High | Use database transactions, business rules, integration tests and reconciliation reports. |
| R05 | Security, permission or performance requirements are not satisfied. | Medium | High | Review the permission matrix, test protected functions, measure response time and perform release verification before acceptance. |

# II. Management Approach

# 1. Project Process/Methodology

[Draw and describe the software development process model that the team would apply into the project implementation]

PMIMS follows an Iterative and Incremental Development Model. The project is organized into six stages and three implementation iterations. Each iteration selects and clarifies a set of requirements, updates the relevant design, implements the planned functions, performs unit and integration testing, demonstrates the increment and records feedback for the next iteration.

# 2. Quality Management

[Provide the approach you would apply to improve the project quality, reach the project quality objectives. Some of the quality approach can include Defect Prevension, Reviewing, Unit Testing,…]

Quality is managed through prevention, verification and validation. Requirements are reviewed for completeness, consistency and traceability before a baseline is approved. Design reviews cover the data model, system architecture, workflow and permission matrix. Developers follow agreed coding conventions, use source-code review and perform unit testing. Integration tests verify inventory, repair and spare-part transaction consistency. System and acceptance tests verify the complete integrated product.

# 3. Project Training Plan

[You need to plan the training activities in case any of your team member lack of knowledge/skills to handle the project works]

| Training Area | Participants | When, Duration |
| --- | --- | --- |
| PMIMS business flow and project scope | All team members | Week 1, 2 hours |
| Iterative planning, backlog and project tracking | Project Leader and Business Analyst | Week 2, 2 hours |
| Git repository, branching and pull requests | All team members | Week 2, 2 hours |
| Architecture, database and API conventions | Frontend and Backend/Database members | Week 3, 3 hours |
| Test case design and defect management | QA/Documentation member and developers | Week 4, 2 hours |
| Security, role permission and audit rules | Backend, QA and Project Leader | Week 4, 2 hours |
| Report templates and version management | All team members | Week 2, 1 hour |
| Acceptance workflow and user-guide walkthrough | All team members and stakeholder representatives | Weeks 12-13, 2 hours |

# 4. Responsibility Assignments

[Provide the project organization structure and describe the main responsibilities for the work packages as listed in the section “1.1 Scope & Estimation” above]

The project is supervised by Nguyen Thanh Tam. Nguyen Sy Hung acts as Project Leader and coordinates the five student members. The following working-role assignment is proposed for planning purposes and may be adjusted by the Project Leader according to the team's actual skills.

RACI Chart: R - Responsible, A - Accountable, C - Consulted, I - Informed

| Work Package | Nguyen Sy Hung HE181645 | Do Duy HoangHE181893 | Tran Cong DinhHE180683 | Dang Van Thai AnhHE186053 | Nguyen Van NghiaHE181411 |
| --- | --- | --- | --- | --- | --- |
| Scope, WBS and Project Management Plan | A | R | R | R | R |
| SRS, use cases and requirement traceability | A | R | R | R | R |
| Business workflow prototype and UI review | A | R | C | C | R |
| SDS, POC and technical decisions | A | C | R | R | C |
| Incremental implementation | A | R | R | R | R |
| Test planning and test cases | A | R | R | R | R |
| Test execution and defect resolution | A | R | R | R | R |
| Release package, user guide and final documents | A | R | R | R | R |

# 5. Project Communications

| Communication Item | Who/ Target | Purpose | When, Frequency | Type, Tool, Method(s) |
| --- | --- | --- | --- | --- |
| Daily progress update | All team members | Report progress, blockers and next tasks. | Every work session | Team chat and project tracker, Jira |
| Weekly project meeting | All members; supervisor when required | Review schedule, risks, decisions and action items. | Weekly | Meeting and minutes |
| Requirement and design review | Leader, BA, developers, QA and supervisor | Review and approve baselines and changes. | Before each baseline and iteration | Document comments and review meeting |
| Iteration demonstration | Team and supervisor | Demonstrate the completed increment and collect feedback. | End of Weeks 7, 9 and 11 | Live demo and review notes |
| Defect triage | Developers and QA | Prioritize, assign and track defects. | During testing | Defect tracker |
| Risk review | Project Leader and team | Review risk probability, impact and mitigation status. | Weekly | Risk register |
| Release and hand-off notification | All team members and supervisor | Identify the released package, documents and changes. | End of each increment and Week 13 | Release note and repository tag |

# 6. Configuration Management

# 6.1 Document Management

[Describe how you would manage project documents & their changes/versions]

All project documents are stored in the shared project document repository and managed with version numbers and a change log. Draft versions use the 0.x format. Approved baseline versions use the 1.0 format. Iteration updates use versions such as 1.1 and 1.2. Approved baselines are not overwritten; changes are reviewed, recorded and released as a new version.

# 6.2 Source Code Management

[Describe how you would manage project source codes & their changes/versions]

The PMIMS source code is managed in a shared Git repository using a branch-based workflow. The main branch contains stable, reviewed and release-ready versions of the system. The develop branch is the integration branch for the current development cycle and is used to combine completed features before they are released.

Each developer creates a feature branch from the develop branch using the following naming convention:

feature/<requirement-id>-<short-name>

For example:

# feature/FE-01-instrument-receiving

After implementation and local testing, the developer creates a pull request from the feature branch to the develop branch. The change must be reviewed by another team member and the relevant tests must pass before it is merged. Direct commits to the main and develop branches are not allowed.

At the end of each iteration, the tested increment is reviewed. If the increment is accepted, the stable code is merged from develop into main and tagged with a version number such as v1.0.0, v1.1.0 or v2.0.0. If an urgent defect is found in the main branch, a hotfix branch may be created and merged back into both main and develop.

Commit messages should clearly describe the implemented change or fixed defect. Passwords, API keys, environment secrets and other sensitive information must not be committed to the repository.

# 6.3 Tools & Infrastructures

| Category | Tools / Infrastructure |
| --- | --- |
| Technology | React (Frontend), ASP .NET (Backend) |
| Database | MySQL |
| IDEs/Editors | Visual Studio Code, Visual Studio |
| Diagramming | Draw IO |
| Documentation | Ms Office, Google Docs/Sheets/Slides |
| Version Control | GitHub (Source Codes), Google Drive (Documents) |
| Deployment server |  |
| Project management | Jira, Project Tracking Report, Project Weekly Report |
