# CivicPulse — Master AI Context & Engineering Mandates

## 1. Project Overview & Multi-Week Vision

**CivicPulse** is a production-grade full-stack MERN application for reporting civic issues in Indian cities (potholes, garbage, streetlights, water supply, drainage, stray animals, trees) and following them until they are fixed. It began as Spidey Tracker; Sprint 7.0 rebranded it.
The frontend is civic. The backend architecture MUST remain domain-agnostic: its only domain-specific list is the incident categories in `incident.constants.ts`.

### The Backend Invariant

The backend core handles generalized tracking concepts:

- Entities (incidents, reports, signals, alerts)
- Geolocation (latitude, longitude, accuracy, radius)
- Timestamps, tags, metadata, and media attachments
- Verification states (unverified, verified, dismissed)
- Supporters ("me too"), and attachment kinds (report vs resolution evidence)
- Real-time subscriber streams and notification dispatchers

This ensures the backend core can be white-labeled into:

- **CivicPulse** (civic issue reporting, the current product)
- **SignalScout** (Generic signal monitoring)
- **Disaster Tracker** (Civil protection incident mapping)
- **Wildlife Tracker** (Ecological observation log)
- **Lost Pet Tracker** (Community recovery system)
- **Emergency Response Tracker** (First-responder dispatch feeds)

---

## 2. Core Architectural Principles

- **Clean Layered Architecture**: Strict unidirectional flow: `Route` -> `Controller` -> `Service` -> `Database/Gateway`.
- **SOLID Design**: Single responsibility per module, explicit interfaces for all service contracts.
- **Strict Type Safety**: End-to-end TypeScript 5.7 strict mode. Never use `any`. Use `unknown` with narrowing or generics.
- **Zero Technical Debt**: No temporary shortcuts, hacks, or tutorial patterns. Treat as high-scale production software.

---

## 3. Directory Topology

```
.ai/
├── AI_CONTEXT.md
├── frontend/
│   ├── FRONTEND_CONTEXT.md
│   ├── COMPONENT_RULES.md
│   └── UI_DESIGN_SYSTEM.md
├── backend/
│   ├── BACKEND_CONTEXT.md
│   ├── API_STANDARDS.md
│   ├── DATABASE_RULES.md
│   ├── SECURITY_GUIDELINES.md
│   └── SOCKET_EVENTS.md
├── prompts/
└── reviews/
    ├── code-review-checklist.md
    └── definition-of-done.md
```
