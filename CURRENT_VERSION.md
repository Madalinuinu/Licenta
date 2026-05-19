# SportLink - Current Version

## Project Structure

- `frontend/` — React UI cu wizard de inregistrare, login si lobby-uri
- `backend/` — Spring Boot API

## Backend Setup

- Java 17, Spring Boot 4.0.5, PostgreSQL
- Dependinte noi: `spring-boot-starter-mail`, `spring-security-crypto` (BCrypt)

## Database

- PostgreSQL (`DB_URL`, `DB_USER`, `DB_PASSWORD`, `DDL_AUTO`)
- Tabele noi/extinse:
  - `users` — `email`, `email_verified`, `onboarding_complete`
  - `user_preferred_sports` — sporturi preferate per user
  - `email_verification_codes` — coduri OTP pentru verificare email

## Authentication (flux nou)

| Endpoint | Descriere |
|----------|-----------|
| `POST /api/auth/register/init` | Creeaza cont pending + trimite cod email |
| `POST /api/auth/verify-email` | Valideaza codul de 6 cifre |
| `POST /api/auth/resend-code` | Retrimite cod (cooldown 60s) |
| `POST /api/auth/onboarding/sports` | Salveaza sporturi preferate |
| `POST /api/auth/login` | Login (necesita email verificat, BCrypt) |

Endpoint-ul vechi `POST /api/auth/register` a fost inlocuit.

## Sports & Profile

- `GET /api/sports` — lista sporturi disponibile
- `GET /api/users/{userId}/profile` — profil cu bio generat din preferinte

## Lobby Management

- `GET /api/lobbies/active?userId={id}` — sortare: lobby-uri cu sporturi preferate primele, apoi dupa data
- Create/join/leave — neschimbat

## Frontend

- React Router: `/`, `/register`, `/login`
- Wizard 3 pasi: date cont → verificare email → sporturi preferate
- Badge „Recomandat” pe lobby-uri care match-uiesc preferintele userului
- Dropdown sporturi la creare lobby

## Email Configuration

Vezi [README.md](README.md) pentru variabilele `MAIL_*`.

## Testing

- Postman: `backend/postman/SportLink-Phase2.postman_collection.json`
- Teste unitare: H2 in-memory + mock JavaMailSender
