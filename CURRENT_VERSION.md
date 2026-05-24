# SportLink - Current Version

## Project Structure

- `frontend/` — React UI (splash, auth, wizard inregistrare, home lobby-uri, profil)
- `backend/` — Spring Boot API
- `start-all.ps1` — porneste backend + frontend in doua ferestre PowerShell

## Backend Setup

- Java 17, Spring Boot 4.0.5, PostgreSQL
- Dependinte: `spring-boot-starter-mail`, `spring-boot-starter-security`, `jjwt` (JWT)
- Config local (gitignored): `application-local.properties` (SMTP + optional `app.jwt.secret`)

## Database

- PostgreSQL (`DB_URL`, `DB_USER`, `DB_PASSWORD`, `DDL_AUTO`)
- Tabele principale:
  - `users` — `email`, `email_verified`, `onboarding_complete`, parola BCrypt
  - `user_preferred_sports` — sporturi preferate
  - `email_verification_codes` — OTP (`purpose`, `pending_email` pentru schimbare email)
  - `lobbies` — `creator_id`, `host_id` (host curent, poate fi transferat)
  - `lobby_memberships` — participanti cu `joined_at` (ordine intrare)
  - `user_lobby` — legacy (migrat la `lobby_memberships` la startup)

## Authentication & Security

### Flux inregistrare / login

| Endpoint | Descriere |
|----------|-----------|
| `POST /api/auth/register/init` | Cont nou + cod email (necesita `acceptedTerms`) |
| `POST /api/auth/verify-email` | Valideaza cod 6 cifre |
| `POST /api/auth/resend-code` | Retrimite cod (cooldown 60s) |
| `POST /api/auth/onboarding/sports` | Sporturi preferate + **JWT** la final |
| `POST /api/auth/login` | Login; returneaza **JWT** (`rememberMe` optional) |
| `POST /api/auth/logout` | Invalideaza token (blacklist) |
| `GET /api/auth/username-available?username=` | Verificare username live |
| `POST /api/auth/forgot-password/init` | Trimite cod reset parola |
| `POST /api/auth/forgot-password/confirm` | Confirma reset cu cod + parola noua |

### JWT

- Header: `Authorization: Bearer <token>`
- Durata: **1h** implicit, **7 zile** cu remember-me
- Rute publice: auth register/login, sports, health
- Rute protejate: profil, lobby-uri (necesita token valid)
- CORS configurat in Spring Security pentru `http://localhost:5173`

### Rate limiting (auth)

- Login: 5 incercari / 15 min per IP
- Register / coduri email: limite per IP (429 Too Many Requests)

## User Profile (protejat JWT)

| Endpoint | Descriere |
|----------|-----------|
| `GET /api/users/{userId}/profile` | Profil (doar cont propriu) |
| `PUT /api/users/username` | Schimbare username |
| `POST /api/users/{userId}/password-change/init` | Cod pe email |
| `POST /api/users/password-change/confirm` | Confirmare schimbare parola |
| `POST /api/users/email-change/init` | Cod pe noul email |
| `POST /api/users/email-change/confirm` | Confirmare email nou |
| `DELETE /api/users/account` | Stergere cont (username + parola) |

## Lobby Management (protejat JWT)

| Endpoint | Descriere |
|----------|-----------|
| `GET /api/lobbies/active?sport=&search=&sort=` | Lista cu filtre (sport, locatie) si sortare (`date`, `spots`, `recommended`) |
| `GET /api/lobbies/{id}` | Detaliu lobby + lista participanti |
| `POST /api/lobbies` | Creare; creator = host + prim participant |
| `PUT /api/lobbies/{id}` | **Host**: editeaza locatie, data (doar inainte de start) |
| `DELETE /api/lobbies/{id}` | **Host**: inchide lobby pentru toti |
| `POST /api/lobbies/{id}/join` | Intra in lobby (ordine `joined_at`) |
| `POST /api/lobbies/{id}/leave` | Iesi; **204** daca lobby sters |
| `POST /api/lobbies/{id}/kick` | **Host**: scoate participant (inainte de start) |

### Reguli host

- Creatorul este **host** initial
- Daca **hostul** iese → urmatorul host = primul participant ramas (cel mai vechi `joined_at`)
- Daca **ultimul** participant iese → lobby **sters** din DB

Raspuns lobby: `hostId`, `hostUsername`, `participants[]` (userId, username, joinedAt, host), `recommended`.

## Frontend

- Rute: `/` (login/register), `/register`, `/forgot-password`, `/home`, `/profile`
- Splash la intrare; auth centrat (tabs Login / Inregistrare)
- Login: username sau email, remember-me, link parola uitata
- Register: 3 pasi + terms, putere parola, verificare username
- Home: filtre (sport, cautare, sortare), lobby-uri, panou **Detalii** cu participanti
- Host: editeaza / inchide lobby, kick participant (din panoul de detalii)
- Profil: username, email, parola, stergere cont
- Token JWT in `localStorage` (`sportlink_user.accessToken`)

## Email Configuration

Vezi [README.md](README.md) si `application-local.properties.example` pentru `MAIL_*` si optional `app.jwt.secret`.

## Testing

- Postman: `backend/postman/SportLink-Phase2.postman_collection.json`
- Teste: `mvn test` (H2 + mock mail)

## Run

```powershell
.\start-all.ps1
```

Backend: `http://localhost:8080` | Frontend: `http://localhost:5173`
