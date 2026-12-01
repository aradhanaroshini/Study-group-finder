# Study Group Finder

A full-stack campus study-group app built with React, Vite, Express, MongoDB, and Socket.IO. Students can find and create study groups, request or join instantly, coordinate availability, share resources, and chat with group members in real time.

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

Open `server/.env` and set `JWT_SECRET` to a random value with at least 32 characters. Set `MONGO_URI` if your MongoDB connection string differs from the local default.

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

## Optional sample data

To add the sample accounts and group, run this from the `server` folder:

```bash
npm run seed
```

> **Warning:** The seed script clears the app's users, groups, messages, beacons, and reports before adding its sample data. Use it only with a development database that you are comfortable resetting.

Sample accounts use the password `password123`:

- `arjun@uni.ac.in`
- `priya@uni.ac.in`

## Environment variables

| Variable | Purpose | Default |
| --- | --- | --- |
| `PORT` | API and Socket.IO port | `5001` |
| `MONGO_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/study_groups` |
| `JWT_SECRET` | Secret used to sign login tokens; at least 32 characters | Required |
| `CLIENT_URL` | Allowed frontend origin for CORS | `http://localhost:5173` |
| `CAMPUS_EMAIL_DOMAINS` | Comma-separated allowed email suffixes | `.edu,.ac.in` |

## Troubleshooting

- **MongoDB connection error:** Confirm MongoDB is running and `MONGO_URI` points to the correct database.
- **JWT secret error:** Set `JWT_SECRET` in `server/.env` to a random string of 32 or more characters.
- **Port already in use:** Change `PORT` in `server/.env` and update both proxy targets in `client/vite.config.js` to that same port, then restart both dev servers.
- **Verification code:** In development, the code is printed in the backend terminal. Real email delivery needs an SMTP mailer configured in `server/utils/mail.js`.

## Project layout

```text
study-group-finder/
├── client/                 React + Vite frontend
│   └── src/
│       ├── context/         Authentication context
│       └── pages/           Login, registration, groups, profile, group details
└── server/                 Express + MongoDB + Socket.IO backend
    ├── config/              Environment configuration
    ├── middleware/          Authentication and error handling
    ├── models/              Mongoose schemas
    ├── routes/              REST API routes
    ├── sockets/              Real-time group chat
    └── utils/                Campus rules, email, calendar, URL helpers
```
# Study-group-finder
