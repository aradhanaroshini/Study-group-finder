# Study Group Finder

A full-stack campus study-group app built with React, Vite, Express, MongoDB, and Socket.IO. Students can find and create study groups, request or join instantly, coordinate availability, share resources, and chat with group members in real time.

## Authors

- Aradhana Roshini X
- Sonika Kesavan

## Admin:
Email: admin-bbb01c67c433@example.com
Username: admin_bbb01c67c433
Password: fktGb3uvJ1jnMwD-cAdN4Izllxh-Uj_x

## Sample accounts use the password `password123`:

- `arjun@uni.ac.in`
- `priya@uni.ac.in`

## Requirements

- Git
- Node.js 18 or newer (npm is included with Node.js)
- MongoDB running locally, or a MongoDB Atlas connection string

## Clone the project

Replace `<repository-url>` with this project's Git URL:

```bash
git clone <repository-url>
cd study-group-finder
```

If you received the project as a ZIP or folder, open a terminal in the project folder and continue with the setup below.

## Dependencies

Install dependencies separately for the frontend and backend; each folder has its own `package.json` and lockfile.

**Backend:** Express, Mongoose, Socket.IO, JSON Web Token, bcryptjs, CORS, dotenv, and express-async-errors. Nodemon is used during development.

**Frontend:** React, React DOM, React Router, Socket.IO Client, and Vite with the React plugin.

## Configure and start MongoDB

Start your local MongoDB service before starting the API, or have a MongoDB Atlas connection string ready. The default local connection is:

```text
mongodb://127.0.0.1:27017/study_groups
```

## Configure and start the backend

In a terminal:

```bash
cd server
npm install
cp .env.example .env
```

Open `server/.env` and replace the `JWT_SECRET` placeholder with a cryptographically random secret of at least 32 characters. Generate one in a terminal with:

```bash
openssl rand -hex 32
```

The variable name must be exactly `JWT_SECRET` (not `JWT_KEY`). Copy the generated value after `JWT_SECRET=` in `server/.env`. Keep this value private and do not commit or share it: the root `.gitignore` excludes `.env` files. The value in `.env.example` is a placeholder and must be replaced before starting the server. Set `MONGO_URI` if your MongoDB connection string differs from the local default.

To deliver real verification and group update emails, configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` in `server/.env`. Without SMTP settings, mail is printed to the server terminal for development. Members can opt out of group update emails in their profile.

Then start the API:

```bash
npm run dev
```

The API and Socket.IO server start at **http://localhost:5001**. Check that it is running at [http://localhost:5001/api/health](http://localhost:5001/api/health).

For a production-style start, use `npm start` instead of `npm run dev`.

## Start the frontend

Keep the backend terminal running. Open a second terminal from the project root:

```bash
cd client
npm install
npm run dev
```

Open the Vite URL shown in the terminal, usually **http://localhost:5173**. The development proxy forwards API and Socket.IO traffic to the backend on port 5001.

## Create an admin login

Admin accounts are never created through public registration. First set `ADMIN_EMAIL`, `ADMIN_USERNAME`, and a private `ADMIN_PASSWORD` of at least 12 characters in `server/.env` (the admin email can use any valid domain). With MongoDB running, create or promote the administrator account:

```bash
cd server
npm run admin:create
```

Then sign in at **http://localhost:5173/admin/login**. The admin dashboard lists all study groups, currently live beacons, and the moderation audit history. Admin profiles show moderator details instead of student study information. Flagging hides a group or beacon from regular users while retaining it for review; removal is a soft removal, and the audit log records the admin, date/time, reason, topic, schedule, location, and a snapshot of the content. The seed script clears user accounts too, so run `npm run admin:create` again after seeding.

## Optional sample data

To add the sample accounts and group, run this from the `server` folder:

```bash
npm run seed
```

> **Warning:** The seed script clears the app's users, groups, messages, beacons, and reports before adding its sample data. Use it only with a development database that you are comfortable resetting.

Sample accounts use the password `password123`:

- `arjun@uni.ac.in`
- `priya@uni.ac.in`

## Email and WhatsApp integrations

- **Email and in-app notifications:** SMTP credentials enable verification emails and opted-in emails for group changes and host reminders. Host reminders are also saved in each member’s notification inbox and delivered live while they are online.
- **WhatsApp group creation:** The host can create a WhatsApp group from the group detail page once WhatsApp Groups API settings are configured. Meta requires an eligible Official Business Account and a public HTTPS webhook subscribed to `group_lifecycle_update`; the webhook stores the invite link in the app. WhatsApp Groups API groups have a maximum of 8 participants. See Meta’s [Groups API eligibility](https://developers.facebook.com/documentation/business-messaging/whatsapp/groups/) and [webhook setup](https://developers.facebook.com/documentation/business-messaging/whatsapp/groups/get-started).

Set these optional variables in `server/.env` to enable WhatsApp group creation and invite link delivery: `WHATSAPP_BUSINESS_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_API_VERSION`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`, and `WHATSAPP_APP_SECRET`. Configure Meta’s callback URL as `https://<your-public-domain>/api/webhooks/whatsapp`.

## Join codes and host reminders

Request-to-join groups receive a one-time code when created. The host can copy it or generate a replacement from the group page; students must enter the current code to submit a join request. Group hosts can send a reminder to all accepted members from the group page.

## Environment variables

| Variable | Purpose | Default |
| --- | --- | --- |
| `PORT` | API and Socket.IO port | `5001` |
| `MONGO_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/study_groups` |
| `JWT_SECRET` | Private random secret for signing login tokens; generate with `openssl rand -hex 32` | Required |
| `CLIENT_URL` | Allowed frontend origin for CORS | `http://localhost:5173` |
| `CAMPUS_EMAIL_DOMAINS` | Comma-separated allowed email suffixes | `.edu,.ac.in` |
| `ADMIN_EMAIL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD` | One-time admin account bootstrap values for `npm run admin:create` | Unset |
| `SMTP_*` | Optional SMTP server and credentials for email delivery | Unset (development emails print to terminal) |
| `WHATSAPP_*` | Optional Meta WhatsApp Groups API and signed webhook settings | Unset |

## Troubleshooting

- **MongoDB connection error:** Confirm MongoDB is running and `MONGO_URI` points to the correct database.
- **JWT secret error:** Set `JWT_SECRET` in `server/.env` to a random string of 32 or more characters.
- **Port already in use:** Change `PORT` in `server/.env` and update both proxy targets in `client/vite.config.js` to that same port, then restart both dev servers.
- **Email delivery:** If SMTP is not configured, verification codes and update notifications are printed in the backend terminal.
- **WhatsApp group creation unavailable:** Configure a Meta Official Business Account that meets Groups API eligibility and set the `WHATSAPP_*` variables. The webhook must be reachable over HTTPS.

## Project layout

```text
study-group-finder/
├── client/                 React + Vite frontend
│   └── src/
│       ├── context/         Authentication context
│       └── pages/           Login, registration, groups, profile, group details
└── server/                 Express + MongoDB + Socket.IO backend
    ├── config/              Environment configuration
    ├── middleware/          Authentication, admin access, and error handling
    ├── models/              Mongoose schemas and moderation audit log
    ├── routes/              REST, admin, and webhook routes
    ├── sockets/              Real-time group chat
    └── utils/                Campus rules, email, calendar, URL helpers
```
# Study-group-finder
# Study-group-finder
