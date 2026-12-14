# Product Requirements Document (PRD)

## 1. Vision & Purpose

**CivicPulse** lets residents of Indian cities report the everyday problems their municipal ward is responsible for (potholes, garbage that was not collected, broken streetlights, water supply, blocked drains, stray animals, fallen trees) and follow each report until it is fixed.

Two problems with how civic complaints usually work shape the product:

- **Reports disappear.** A resident files a complaint and never hears back. CivicPulse tells the reporter live when their report is verified, assigned, started and resolved.
- **"Fixed" is unverifiable.** Complaints get closed without the work being done. In CivicPulse an issue can only be marked resolved with a photo of the finished work, shown beside the original photo.

A third problem is duplicates: the same pothole is reported twenty times, which hides how many people it affects. Residents can back an existing report with **"Me too"**; the count is public and ranks the list.

### Key Tenet: White-Label Generic Core

The backend is domain-agnostic: generic incidents with locations, categories, severity, verification, assignment, photos and supporters. Only the category list and the frontend are civic, so the same core can power other reporting products (campus maintenance, housing society complaints, utility outage maps) without architectural changes.

---

## 2. Target Personas

1. **Resident (role `citizen`)**: Reports an issue in under a minute with a photo and a map pin; backs issues others reported; wants to know what happens next without chasing anyone.
2. **Field officer (role `responder`)**: Sees issues assigned to them, verifies or dismisses reports, sets severity, starts work and proves the fix with an "after" photo.
3. **Ward admin (role `admin`)**: Triages incoming reports, assigns field officers, watches workload and trends on the dashboard, manages users.

---

## 3. Core Requirements

| Area           | Requirement                                                                                                 |
| -------------- | ----------------------------------------------------------------------------------------------------------- |
| Reporting      | Title, description, civic category, map location (or "Use my location"), optional address, up to 5 photos   |
| Me too         | Any resident except the reporter can back an unresolved issue once; count shown everywhere; sort by support |
| Triage         | Staff verify or dismiss reports; assigned field officer and admins set severity and category                |
| Lifecycle      | Open → In progress (needs an assignee) → Resolved (needs a resolution photo) → Reopen (admins)              |
| Evidence       | Resolution photos are separate from report photos, limited separately, and cannot be removed while resolved |
| Transparency   | Every assignment, status, verification and edit is recorded in the issue's history                          |
| Live updates   | Lists, details and the dashboard refresh live; reporters and assignees get notices                          |
| Discovery      | List and clustered map, filters, "Issues near me" within 1, 5 or 25 km                                      |
| Administration | Dashboard (totals, reports per day, severity/category breakdowns, field officer workload), user management  |

---

## 4. Feature Roadmap

- **Sprints 1–6.4**: Foundation, authentication and roles, incident lifecycle, maps and clustering, real-time updates, production readiness, photos, verification, dashboard, end-to-end tests (built as Spidey Tracker).
- **Sprint 7.0**: CivicPulse: civic categories, light civic design, "me too" support, proof photo to resolve, map fitted to the bounds of every cluster.
- **Next**: AI-assisted triage (category and severity suggested from the description and photo), duplicate detection from location and text, reports in Hindi and Marathi, ward boundaries and a public status page per ward.
