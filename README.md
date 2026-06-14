# SportLink

SportLink is a sports social platform that helps people find teammates, organize game lobbies, join communities, and connect with friends. The application is built as a full-stack monorepo with a **React** frontend and a **Spring Boot** backend backed by **PostgreSQL**.

This README covers the project structure, features, where each feature lives in the codebase, and how to run the application locally.

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [Architecture Overview](#architecture-overview)
- [Prerequisites](#prerequisites)
- [Getting Started](#getting-started)
- [Configuration](#configuration)
- [Running the Application](#running-the-application)
- [Features & Code Map](#features--code-map)
- [API Endpoints](#api-endpoints)
- [Project Structure](#project-structure)
- [Testing](#testing)
- [Notes & Limitations](#notes--limitations)

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 19, Vite, React Router, Leaflet / React-Leaflet |
| Backend | Spring Boot 4, Spring Security, Spring Data JPA |
| Database | PostgreSQL |
| Auth | JWT (stateless), BCrypt password hashing |
| Email | Spring Mail (SMTP) for verification codes |
| OAuth | Google Sign-In (optional) |

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│  Frontend (React + Vite)          http://localhost:5173     │
│  - Pages, dashboard panels, routing                         │
│  - API client: sportlinkApi.js                              │
│  - Some social features stored in browser localStorage      │
└──────────────────────────┬──────────────────────────────────┘
                           │ REST + JWT Bearer token
┌──────────────────────────▼──────────────────────────────────┐
│  Backend (Spring Boot)            http://localhost:8080       │
│  - Controllers → Services → Repositories → PostgreSQL         │
│  - JWT filter, email verification, lobby management           │
└─────────────────────────────────────────────────────────────┘
```

**Backend-persisted data:** users, lobbies, lobby memberships, sports preferences, profile pictures, email verification codes.

**Client-side data (localStorage):** friends, friend requests, communities, lobby invites, lobby chat, friend chat, online presence. These features work in the browser and are not synced to the server yet.

---

## Prerequisites

Install the following before running the project:

- **Java 17+**
- **Node.js 18+** and **npm**
- **PostgreSQL** (running locally)
- **Git** (optional, for cloning)

Optional (for full functionality):

- A Gmail account with an **App Password** for sending verification emails
- A **Google Cloud OAuth Client ID** for Google Sign-In

---

## Getting Started

### 1. Clone the repository

```bash
git clone <repository-url>
cd "Sportlink licenta"
```

### 2. Create the PostgreSQL database

```sql
CREATE DATABASE sportlink;
```

Default connection settings (can be overridden via environment variables):

| Setting | Default |
|---------|---------|
| Host | `localhost` |
| Port | `5432` |
| Database | `sportlink` |
| Username | `postgres` |
| Password | `postgres` |

### 3. Install frontend dependencies

```bash
cd frontend
npm install
cd ..
```

The backend uses the Maven Wrapper (`backend/mvnw.cmd` on Windows), so a global Maven install is not required.

### 4. Configure local backend secrets (recommended)

Copy the example local config and fill in your values:

```bash
cp backend/src/main/resources/application-local.properties.example backend/src/main/resources/application-local.properties
```

Edit `application-local.properties` and set at minimum:

- `spring.mail.username` — your SMTP email
- `spring.mail.password` — Gmail App Password (not your regular password)
- `app.verification.from` — sender address for verification emails

Optionally:

- `app.google.client-id` — Google OAuth Client ID
- `app.jwt.secret` — a long random string (min. 32 characters) for production

> `application-local.properties` is gitignored and should never be committed.

---

## Configuration

### Backend (`backend/src/main/resources/application.properties`)

| Variable | Default | Description |
|----------|---------|-------------|
| `DB_URL` | `jdbc:postgresql://localhost:5432/sportlink` | Database URL |
| `DB_USER` | `postgres` | Database user |
| `DB_PASSWORD` | `postgres` | Database password |
| `DDL_AUTO` | `update` | Hibernate schema mode |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | CORS allowed origin |
| `JWT_SECRET` | dev secret | JWT signing key |
| `JWT_EXPIRATION_SECONDS` | `3600` | Access token lifetime |
| `GOOGLE_CLIENT_ID` | empty | Google Sign-In client ID |
| `MAIL_HOST` | `smtp.gmail.com` | SMTP host |
| `MAIL_PORT` | `587` | SMTP port |

### Frontend

| Variable | Default | Description |
|----------|---------|-------------|
| `VITE_API_BASE_URL` | `http://localhost:8080` | Backend API base URL |

Create a `frontend/.env` file if you need to override the API URL:

```env
VITE_API_BASE_URL=http://localhost:8080
```

---

## Running the Application

You need **two terminals**: one for the backend and one for the frontend.

### Option A — PowerShell scripts (Windows)

From the project root:

```powershell
# Terminal 1 — Backend (port 8080)
.\start-backend.ps1

# Terminal 2 — Frontend (port 5173)
.\start-frontend.ps1
```

### Option B — Manual commands

**Backend:**

```bash
cd backend
./mvnw spring-boot:run        # Linux / macOS
.\mvnw.cmd spring-boot:run    # Windows
```

**Frontend:**

```bash
cd frontend
npm run dev
```

### Verify it works

| URL | Expected |
|-----|----------|
| http://localhost:5173 | Welcome / landing page |
| http://localhost:8080/health | `{"status":"UP"}` |
| http://localhost:8080/api/sports | List of available sports |

On first backend startup, Hibernate creates/updates database tables automatically (`ddl-auto=update`).

---

## Features & Code Map

### Authentication & Registration

| Feature | Frontend | Backend |
|---------|----------|---------|
| Sign in (email + password) | `frontend/src/pages/SignInPage.jsx` | `AuthController` → `AuthService.login()` |
| Registration wizard (account → verify email → sports) | `frontend/src/pages/RegisterWizard.jsx`, `RegisterStepAccount.jsx`, `RegisterStepVerify.jsx`, `RegisterStepSports.jsx` | `AuthController` (`/register/init`, `/verify-email`, `/onboarding/sports`) |
| Google Sign-In | `SignInPage.jsx`, `GoogleMark.jsx` | `AuthController` → `AuthService` + `GoogleTokenVerifier` |
| Forgot password | `frontend/src/pages/ForgotPasswordPage.jsx` | `AuthController` (`/forgot-password/*`) |
| JWT session & logout | `frontend/src/context/AuthContext.jsx`, `frontend/src/utils/tokenUtils.js` | `JwtAuthenticationFilter`, `JwtService`, `TokenBlacklistService` |
| Username availability check | `frontend/src/utils/usernameValidation.js` | `AuthController` (`/username-available`) |
| Rate limiting on auth | — | `AuthRateLimitService` |

**API client:** all auth calls are in `frontend/src/sportlinkApi.js`.

---

### User Profile & Account Settings

| Feature | Frontend | Backend |
|---------|----------|---------|
| View own / other user profile | `frontend/src/components/dashboard/ProfilePanel.jsx`, `UserProfileCard.jsx`, `UserQuickProfileModal.jsx` | `UserController` (`GET /{userId}/profile`, `GET /{userId}/summary`) |
| Profile picture upload & crop | `ProfileAvatar.jsx`, `AvatarCropModal.jsx` | `UserController` (`PUT /profile-picture`), `UserProfileService` |
| Change username | `ProfilePanel.jsx` | `UserController` (`PUT /username`) |
| Change password (email code) | `ProfilePanel.jsx` | `UserController` (`POST /password-change/*`) |
| Change email (verification code) | `ProfilePanel.jsx` | `UserController` (`POST /email-change/*`) |
| Delete account | `ProfilePanel.jsx` | `UserController` (`DELETE /account`) |
| Profile picture cache | `frontend/src/utils/profilePictureCache.js` | — |

**Domain model:** `backend/.../domain/UserAccount.java`

---

### Lobbies (Core Feature)

| Feature | Frontend | Backend |
|---------|----------|---------|
| Browse active lobbies (filter, search, sort) | `frontend/src/components/dashboard/LobbiesPanel.jsx` | `LobbyController` (`GET /active`), `LobbyService` |
| Create lobby | `LobbiesPanel.jsx`, `HomePage.jsx` | `LobbyController` (`POST /`), `LobbyService.createLobby()` |
| Join / leave lobby | `LobbiesPanel.jsx`, `LobbyDetailPanel.jsx` | `LobbyController` (`POST /join`, `/leave`) |
| Lobby detail (participants, host actions) | `frontend/src/components/LobbyDetailPanel.jsx` | `LobbyController` (`GET /{id}`, `PUT /{id}`, `DELETE /{id}`) |
| Kick participant | `LobbyDetailPanel.jsx` | `LobbyController` (`POST /kick`) |
| Community-only lobbies | `LobbiesPanel.jsx`, `CommunitiesPanel.jsx` | `Lobby` entity (`visibilityScope`, `communityId`) |
| Location picker with map | `frontend/src/components/dashboard/LocationMapPicker.jsx` | Stored as `location`, `locationLat`, `locationLon` on `Lobby` |
| Curated Brașov venues & pricing | `LocationMapPicker.jsx`, `frontend/src/utils/venuePricing.js` | — |

**Domain models:** `Lobby.java`, `LobbyMembership.java`

**Dashboard orchestration:** `frontend/src/pages/HomePage.jsx`

---

### Sports Catalog

| Feature | Frontend | Backend |
|---------|----------|---------|
| List available sports | `DiscoverSportsPanel.jsx`, registration & lobby forms | `SportController` (`GET /api/sports`), `SportCatalogService` |
| Sport labels & icons | `frontend/src/utils/sportLabels.js` | `Sport` enum in `domain/Sport.java` |

Supported sports: Football, Basketball, Tennis, Volleyball, Running, Swimming, Workout, Gym, Climbing.

---

### Friends (Client-Side)

| Feature | Frontend | Backend |
|---------|----------|---------|
| Send / accept / decline friend requests | `FriendsPanel.jsx`, `ProfilePanel.jsx` | — (localStorage) |
| Friends list | `FriendsPanel.jsx` | — |
| Block / unblock users | `ProfilePanel.jsx` | — |
| Friend direct messaging | `DashboardSocialPanel.jsx`, `frontend/src/utils/friendChatStorage.js` | — |
| Online presence | `frontend/src/utils/presenceStorage.js`, `AuthContext.jsx` | — |

**Storage:** `frontend/src/utils/friendRequestsStorage.js`

---

### Communities (Client-Side)

| Feature | Frontend | Backend |
|---------|----------|---------|
| Create & manage communities | `frontend/src/components/dashboard/CommunitiesPanel.jsx` | — (localStorage) |
| Roles & permissions (owner, admin, moderator, member) | `communitiesStorage.js` | — |
| Community invites | `CommunitiesPanel.jsx` | — |
| Join requests (approve / decline) | `CommunityJoinRequestPopup.jsx`, `NotificationsPanel.jsx` | — |
| Community polls | `CommunitiesPanel.jsx` | — |
| Community avatar | `CommunityAvatar.jsx` | — |

**Storage:** `frontend/src/utils/communitiesStorage.js`

---

### Notifications & Invites (Client-Side)

| Feature | Frontend | Backend |
|---------|----------|---------|
| Lobby invites | `LobbyInvitePopup.jsx`, `NotificationsPanel.jsx` | — |
| Community invites & join requests | `NotificationsPanel.jsx`, `CommunityJoinRequestPopup.jsx` | — |
| Notification badge count | `DashboardSidebar.jsx`, `HomePage.jsx` | — |

**Storage:** `frontend/src/utils/lobbyInvitesStorage.js`, `communitiesStorage.js`

---

### Lobby Chat (Client-Side)

| Feature | Frontend | Backend |
|---------|----------|---------|
| In-lobby messaging | `DashboardSocialPanel.jsx`, `LobbyDetailPanel.jsx` | — |
| Message history (per lobby) | `frontend/src/utils/lobbyChatStorage.js` | — |

---

### Dashboard & Navigation

| Feature | Location |
|---------|----------|
| Main dashboard layout | `frontend/src/pages/HomePage.jsx` |
| Sidebar navigation | `frontend/src/components/dashboard/DashboardSidebar.jsx` |
| Right social panel (chats, lobbies, profile shortcut) | `frontend/src/components/dashboard/DashboardSocialPanel.jsx` |
| Route definitions & auth guards | `frontend/src/App.jsx` |
| Welcome / landing page | `frontend/src/pages/WelcomePage.jsx` |
| About page | `frontend/src/pages/AboutPage.jsx` |

Dashboard sections (URL: `/home?section=<name>`):

| Section | Component |
|---------|-----------|
| `lobbies` (default) | `LobbiesPanel.jsx` |
| `friends` | `FriendsPanel.jsx` |
| `communities` | `CommunitiesPanel.jsx` |
| `notifications` | `NotificationsPanel.jsx` |
| `discover-sports` | `DiscoverSportsPanel.jsx` |
| `profile` | `ProfilePanel.jsx` |

---

## API Endpoints

All authenticated endpoints require `Authorization: Bearer <token>`.

### Public (`/api/auth`, `/api/sports`)

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/register/init` | Start registration |
| POST | `/api/auth/verify-email` | Confirm email with code |
| POST | `/api/auth/resend-code` | Resend verification code |
| POST | `/api/auth/onboarding/sports` | Complete sports onboarding |
| POST | `/api/auth/login` | Sign in |
| POST | `/api/auth/google` | Google Sign-In |
| POST | `/api/auth/logout` | Invalidate token |
| GET | `/api/auth/username-available` | Check username |
| POST | `/api/auth/forgot-password/init` | Request password reset code |
| POST | `/api/auth/forgot-password/confirm` | Confirm password reset |
| GET | `/api/sports` | List sports |

### Users (`/api/users`) — authenticated

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/users/{userId}/profile` | Full user profile |
| GET | `/api/users/{userId}/summary` | Public summary (username, avatar) |
| PUT | `/api/users/profile-picture` | Update profile picture |
| PUT | `/api/users/username` | Change username |
| POST | `/api/users/{userId}/password-change/init` | Send password change code |
| POST | `/api/users/password-change/confirm` | Confirm password change |
| POST | `/api/users/email-change/init` | Send email change code |
| POST | `/api/users/email-change/confirm` | Confirm email change |
| DELETE | `/api/users/account` | Delete account |

### Lobbies (`/api/lobbies`) — authenticated

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/lobbies` | Create lobby |
| GET | `/api/lobbies/active` | List active lobbies (supports `sport`, `search`, `sort`, `communityId` query params) |
| GET | `/api/lobbies/{lobbyId}` | Get lobby details |
| PUT | `/api/lobbies/{lobbyId}` | Update lobby |
| DELETE | `/api/lobbies/{lobbyId}` | Close / delete lobby |
| POST | `/api/lobbies/{lobbyId}/join` | Join lobby |
| POST | `/api/lobbies/{lobbyId}/leave` | Leave lobby |
| POST | `/api/lobbies/{lobbyId}/kick` | Kick participant (host only) |

### Health

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Server health check |

---

## Project Structure

```
Sportlink licenta/
├── README.md
├── start-backend.ps1          # Windows script to start backend
├── start-frontend.ps1         # Windows script to start frontend
│
├── backend/
│   ├── pom.xml
│   ├── mvnw / mvnw.cmd
│   └── src/
│       ├── main/
│       │   ├── java/com/licenta/sport_link/
│       │   │   ├── SportLinkApplication.java    # Entry point
│       │   │   ├── config/                        # Security, CORS, migrations
│       │   │   ├── controller/                    # REST API controllers
│       │   │   ├── domain/                        # JPA entities
│       │   │   ├── dto/                           # Request/response objects
│       │   │   ├── exception/                     # Global error handling
│       │   │   ├── repository/                    # Spring Data repositories
│       │   │   ├── security/                      # JWT filter & services
│       │   │   ├── service/                       # Business logic
│       │   │   └── util/                          # Validators, matchers
│       │   └── resources/
│       │       ├── application.properties
│       │       └── application-local.properties.example
│       └── test/
│           └── java/                              # Integration tests
│
└── frontend/
    ├── package.json
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── App.jsx                 # Routes & auth guards
        ├── App.css                 # Global styles
        ├── sportlinkApi.js         # Backend API client
        ├── context/
        │   └── AuthContext.jsx     # Auth state provider
        ├── pages/                  # Top-level route pages
        ├── layouts/                # Sign-in & welcome layouts
        ├── components/
        │   ├── dashboard/          # Dashboard panels & map picker
        │   └── ...                 # Shared UI components
        └── utils/                  # Client-side storage & helpers
```

### Key backend files

| File | Role |
|------|------|
| `config/SecurityConfig.java` | JWT security, CORS, public routes |
| `security/JwtAuthenticationFilter.java` | Token validation on each request |
| `service/AuthService.java` | Registration, login, Google auth |
| `service/EmailVerificationService.java` | Email codes for register / password / email change |
| `service/LobbyService.java` | Lobby CRUD, join/leave/kick logic |
| `service/UserProfileService.java` | Profile, username, picture, account deletion |
| `exception/GlobalExceptionHandler.java` | Standardized API error responses |

---

## Testing

### Backend

```bash
cd backend
./mvnw test          # Linux / macOS
.\mvnw.cmd test      # Windows
```

Tests use an in-memory H2 database (`backend/src/test/resources/application.properties`).

Notable test: `ProfilePictureIntegrationTest.java` — profile picture upload flow.

### Frontend

```bash
cd frontend
npm run lint
npm run build    # Production build to frontend/dist/
```

---

## Notes & Limitations

1. **Client-side social features** — Friends, communities, lobby chat, and invites are stored in `localStorage`. They are visible only in the same browser and are not shared between users or devices. The backend does not persist this data yet.

2. **Email is required for registration** — Without SMTP configuration in `application-local.properties`, email verification codes will not be sent and registration cannot be completed.

3. **Google Sign-In is optional** — Set `app.google.client-id` in local config. Without it, only email/password auth is available.

4. **Database schema** — Hibernate `ddl-auto=update` manages schema changes automatically in development. For production, use explicit migrations.

5. **Location map** — The map picker includes curated sports venues around Brașov, Romania, with free/paid classification (`venuePricing.js`).

6. **JWT expiration** — When a token expires, the frontend clears the session and redirects to sign-in (`AuthContext.jsx`, `tokenUtils.js`).

---

## Quick Troubleshooting

| Problem | Solution |
|---------|----------|
| `Could not reach the server` in the UI | Start the backend on port 8080 |
| CORS errors | Ensure `FRONTEND_ORIGIN` matches the Vite dev URL (`http://localhost:5173`) |
| Database connection refused | Start PostgreSQL and verify `DB_URL`, `DB_USER`, `DB_PASSWORD` |
| Verification email not received | Check SMTP credentials in `application-local.properties`; use a Gmail App Password |
| Google Sign-In fails | Set `app.google.client-id` and configure authorized origins in Google Cloud Console |

---

## License

This project was developed as part of a university thesis (licență). See the repository for license details if applicable.
