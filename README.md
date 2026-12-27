# CineBook — Cinema Management & Ticket Booking Platform

**Developer:** Dev Kumar  
**GitHub Repository:** [devverma4572/Cinebook_Mern](https://github.com/devverma4572/Cinebook_Mern)

CineBook is a full-stack web application for cinema operations and ticket booking. It brings theatre administration and the customer booking journey into one application, using a shared REST API and MongoDB database.

The central workflow connects the theatre operator's saved auditorium layout and published screening to a customer's confirmed seat reservation, and then to the matching booking record in the theatre dashboard.

---

## 1. Project Overview

Local cinema teams need to coordinate auditorium layouts, seat prices, movie information, screening schedules and ticket reservations. If these records are managed separately, customers may see outdated seat availability or pricing, screenings may overlap, and the same seat may be allocated more than once.

CineBook addresses this by keeping scheduling and reservation validation on the server. A published screening stores a snapshot of its seating layout and prices. Customers book against that screening, while authorized theatre staff can retrieve the resulting reservation from the management dashboard.

### Application users

| User | Responsibilities |
|---|---|
| Platform reviewer | Reviews theatre applications and approves or rejects them. |
| Theatre owner | Registers a theatre, manages its profile and accesses its workspace after approval. |
| Theatre staff | Manages auditoriums, seating, movies, shows, bookings, entry verification and reports, subject to theatre membership permissions. |
| Customer | Browses cinemas and screenings, selects seats, confirms a booking, views tickets and cancels eligible bookings. |

## 2. Features and Functionality

The following features are documented from the project's implementation inventory.

### Authentication and access control
- User registration and login.
- Password hashing with bcrypt.
- HTTP-only JWT cookie sessions.
- Session expiry and per-session logout revocation.
- Theatre membership and role-based authorization.
- Theatre-scoped access checks for operational endpoints.

### Theatre onboarding and management
- Theatre registration and owner membership creation.
- Separate platform review and theatre approval/rejection.
- Theatre profile and activation management.
- Venue-specific access for authorized staff.

### Auditorium and seat-layout management
- Create, edit, activate/deactivate and delete eligible auditoriums.
- Protect auditoriums that are still referenced by other records.
- Radial seat-map editor with sections, rows and aisles.
- Seat categories, category colours and ticket prices.
- Per-seat price overrides and blocked seats.
- Reusable seat-layout templates.
- Layout revision checks when saving changes.

### Movie catalogue
- Search and import movie information through the TMDB integration.
- Store movie records and theatre-specific movie availability.
- Maintain language, format and availability details for a theatre.

> TMDB integration code is implemented. Live provider access depends on valid TMDB credentials and network availability.

### Show scheduling
- Create, edit, publish and cancel screenings.
- Calculate screening end time using the movie runtime.
- Check theatre opening hours and scheduling conflicts.
- Enforce a 20-minute turnaround between screenings in the same auditorium.
- Store schedule, layout and pricing snapshots for a published show.

### Customer discovery and booking
- Browse approved, active theatres and their future published screenings.
- Select a cinema, movie, showtime and available seats.
- Display the screening's saved seat layout and prices.
- Validate seats and prices on the server during booking confirmation.
- Generate a unique booking reference.
- Prevent conflicting confirmed reservations for the same show and seat.
- Provide upcoming, past and cancelled booking views.
- Allow eligible future bookings to be cancelled.

### Theatre booking operations
- Search and filter theatre bookings.
- View booking details and cancel eligible reservations.
- Export the currently visible booking results.
- Retrieve a customer's booking from the theatre workspace.

### QR ticket entry
- Render a QR code for a ticket.
- Decode a QR value in the browser workflow.
- Verify a ticket through the server.
- Reject invalid, cancelled, foreign or previously used tickets.
- Record staff identity and verification time.

### Dashboard and reports
- Booking counts and confirmed booking value.
- Cancellation information and trends.
- Movie/show groupings and upcoming screenings.
- Auditorium occupancy reporting.
- Blocked seats are excluded from seat capacity.

> **Scope clarification:** CineBook records confirmed reservations; it does not collect payments or process refunds. It does not currently provide temporary checkout seat holds, live seat broadcasts, offline reservations, customer notification delivery, or a separate native/installable customer app. The customer experience is a responsive browser-based flow.

---

## 3. Technologies Used

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, React Router, Vite, Tailwind CSS |
| 3D interface | Three.js, React Three Fiber |
| Charts and visualizations | Recharts |
| QR functionality | `qrcode.react`, `jsQR` |
| Backend | Node.js, Express.js, TypeScript |
| Validation and security | Zod, bcrypt, JWT cookies, server-side sessions |
| Database | MongoDB, MongoDB Atlas, Mongoose |
| External movie data | TMDB API |
| Testing | Vitest, Supertest, disposable MongoDB instances, Playwright-driven Chrome |
| Version control | Git and GitHub |

---

## 4. Application Architecture

CineBook uses a client-server architecture. The operator workspace and customer booking experience are two route groups within one React client. Both communicate with the same Express REST API and MongoDB database.

```text
                  CINEBOOK WEB APPLICATION
                             |
                 React + TypeScript Client
                    /                 \
          Theatre Workspace       Customer Experience
                    \                 /
                     HTTP REST requests
                             |
                     Express.js API
                       /api/v1
                             |
                 Routes / Middleware
                             |
                    Application Services
                             |
                         Mongoose
                             |
                       MongoDB Atlas

             Express movie integration → TMDB API
```

### Frontend
The React client provides the theatre-management and customer-facing browser experiences. It uses React Router for navigation and communicates with the backend through HTTP requests.

### Backend
The Node.js and Express API handles authentication, authorization, request validation, theatre operations, scheduling, booking rules and reporting.

### Database
MongoDB stores users, sessions, theatres, memberships, auditoriums, seat layouts, movies, shows and bookings. Mongoose provides schema-based data access.

### Booking consistency
A show stores a snapshot of its seating layout and pricing. At confirmation, the server validates the customer, show, seats and prices. Database transactions, a unique constraint for confirmed show-seat combinations and request retry protection help prevent duplicate allocations. The customer's ticket and the theatre's booking list read the same booking record through different permission checks.

---

## 5. Repository Structure

The repository's top-level structure includes:

```text
Cinebook_Mern/
├── client/       # React + TypeScript web client
├── server/       # Node.js + Express API
├── docs/         # Project documentation and screenshots
├── supabase/     # Earlier migration/reference material
├── .gitignore
└── README.md
```

The `supabase/` directory is retained as legacy migration reference material. The current application data layer described in this README is MongoDB with Mongoose.

---

## 6. Setup and Installation

### Prerequisites

- Node.js 20.19.6 (the repository's existing setup notes use this version).
- npm 11.1.0 (the repository's existing setup notes use this version).
- A MongoDB deployment that supports transactions: MongoDB Atlas or a local replica set.
- Git.

### 6.1 Clone the repository

```bash
git clone https://github.com/devverma4572/Cinebook_Mern.git
cd Cinebook_Mern
```

### 6.2 Install and configure the backend

In PowerShell:

```powershell
Set-Location server
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Edit `server/.env` and configure the MongoDB connection string and a strong JWT secret. The existing repository setup notes specify these local defaults:

```env
PORT=5000
NODE_ENV=development
FRONTEND_ORIGIN=http://localhost:5173
JWT_EXPIRES_IN=1h
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_unique_random_secret_at_least_32_characters
```

Use a dedicated development database. MongoDB transactions require a replica set or sharded deployment. For MongoDB Atlas, configure the cluster's network access to allow the development machine's current IP address and use a database user with appropriately restricted permissions.

Do not commit `.env` files, database credentials, JWT secrets or privileged API keys.

### 6.3 Start the backend

From the `server` directory:

```powershell
npm.cmd run dev
```

The API starts after MongoDB is connected and the required indexes are ready. The health endpoint documented by the project is:

```text
http://localhost:5000/api/v1/health
```

### 6.4 Install and start the frontend

Open a second PowerShell terminal from the repository root:

```powershell
Set-Location client
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd run dev
```

The local frontend URL is:

```text
http://localhost:5173
```

The Vite development server proxies `/api` requests to the backend on port `5000`. The documented frontend API base is `VITE_API_BASE_URL=/api/v1`.

Use `localhost` consistently in the browser because write requests validate the request Origin.

### 6.5 First-time use

1. Open `http://localhost:5173/register` and create the required accounts.
2. Theatre registration is reviewed separately by a platform reviewer.
3. Approve the theatre application from the reviewer account.
4. Sign in as the approved theatre owner/staff member and open the theatre workspace.
5. A customer can sign in separately and use the customer booking flow.

For the complete reviewer provisioning procedure and additional environment notes, see the repository's existing documentation and setup instructions.

---

## 7. Screenshots and Demonstration

The screenshots below were extracted from the screen recording supplied for this README. They show the application interface as captured in that recording; they are not screenshots of a deployed production environment.

### Theatre showcase

<img src="https://drive.google.com/uc?export=view&id=1ABC123XYZ" width="700" alt="CineBook Theatre Showcase">

### Cinema Lounge

<img src="https://drive.google.com/uc?export=view&id=1DVGDe7qOtCcRkYOn92PtMQj_NNybbPSE" width="700" alt="Cinema Lounge">

### Auditorium seat-layout editor

<img src="https://drive.google.com/uc?export=view&id=1ciLJF7wqdNLkUnhWtmnsG6u_G92EyWFS" width="700" alt="Auditorium Seat Layout Editor">

### Show scheduling

<img src="https://drive.google.com/uc?export=view&id=1Zwjy0Fiic3BoJRz47anQJp5p_l6xoNCz" width="700" alt="Show Scheduling">

### Movie management

<img src="https://drive.google.com/uc?export=view&id=1FyQwuOpZNFbojbqU9STWVRbvk07BMYVW" width="700" alt="Movie Management">

### Booking management

<img src="https://drive.google.com/uc?export=view&id=1t9X9pMMQixoRB71m0wONP7xt4cbW3iC4" width="700" alt="Booking Management">

### Reports dashboard

<img src="https://drive.google.com/uc?export=view&id=1U-Z1H1HxyGCBrpmIMSUTmRdbWxhfMHOA" width="700" alt="Reports Dashboard">

**Project demonstration video:**

<a href="https://drive.google.com/file/d/1kx_nn7zoD5n1wtBCzQIuE1IfLEfq4sIi/view?usp=drive_link" target="_blank">
  <img src="https://img.shields.io/badge/Watch-CineBook%20Demo-red?style=for-the-badge&logo=google-drive" alt="Watch CineBook Demo Video">
</a>

## 8. AI-Assisted Development Experience — Code0

Code0 was used as an AI development assistant during development and debugging of CineBook. It helped investigate implementation issues and suggest changes. The suggestions were applied selectively, and the resulting behaviour was checked in the running application.

The following are three specific Code0 activities performed during development.

### Activity 1 — MongoDB initialization debugging

- **Problem:** The MongoDB initialization/connection setup was not working as expected.
- **File investigated:** `server/src/config/database.ts`.
- **How Code0 was used:** Code0 was used to investigate the database initialization logic and help identify a correction.
- **Verification:** The suggested fix was applied and the MongoDB initialization issue was resolved.

### Activity 2 — Auditorium deletion and dependent MongoDB records

- **Problem:** When an auditorium was deleted, MongoDB retained data associated with that auditorium. This left related records behind instead of completing the intended deletion behaviour.
- **How Code0 was used:** Code0 helped investigate the relationship between the auditorium and its dependent data and identify the required deletion handling.
- **Fix:** The deletion logic was corrected so that the intended associated auditorium data was handled when an eligible auditorium was deleted.
- **Verification:** The fix worked: deleting the auditorium produced the expected result.

### Activity 3 — MongoDB Atlas IP access issue after Batch 5

- **Problem:** After Batch 5, MongoDB stopped responding to application API calls.
- **How Code0 was used:** Code0 helped investigate the database connectivity problem.
- **Root cause:** The issue was the IP address/network access configuration in MongoDB Atlas.
- **Fix and verification:** After correcting the IP access configuration in Atlas, MongoDB connectivity was restored and the application APIs started responding again.

### What I learned from AI-assisted development

These activities demonstrated that AI assistance is useful for narrowing down debugging causes, understanding database behaviour and exploring fixes. I still needed to apply the changes, run the application and verify the actual result rather than treating an AI suggestion as proof that an issue was fixed.

---

## 9. Testing and Verification

The implementation handoff records a previous regression run with **53 passing tests**, a production-startup check and a Chrome workflow using disposable MongoDB data.

These are historical verification results from the development handoff, not a claim that the tests were rerun at the time this README was written. Live MongoDB Atlas connectivity and live TMDB provider access depend on the developer's environment and credentials.

For API details and further verification information, consult the project documentation in `docs/`.

---

## 10. Known Scope and Limitations

The following capabilities are not implemented in the current documented version:

- Payment collection, payment receipts and refunds.
- Temporary seat holds during checkout.
- Live seat-availability broadcasts.
- Offline reservations.
- A separate native or installable customer application.
- Automatic show completion.
- Email verification and password reset.
- Customer notification delivery.

The customer booking flow is browser-based and responsive. QR ticket verification has been exercised through the browser test workflow, but physical camera performance is not claimed as verified.

---

## 11. Developer

**Dev Kumar**  
**Project:** CineBook  
**GitHub:** [@devverma4572](https://github.com/devverma4572)  
**Repository:** [https://github.com/devverma4572/Cinebook_Mern](https://github.com/devverma4572/Cinebook_Mern)

---

*CineBook was developed as a full-stack software engineering project to explore web application architecture, database-backed cinema operations, API design, booking consistency and AI-assisted debugging.*
