# Kagzat: Family Document Vault

A digital document vault for the whole family: Aadhaar, PAN, passports, property papers, insurance, vehicle
documents, electricity bills, warranties and certificates.

Use it **offline** on one phone, or connect the app to **your own server** and share with your family.

## Features

- 6-digit PIN, plus fingerprint or Face ID
- Documents encrypted with AES-256-GCM, on the phone and on the server
- Fixed deposits with estimated maturity amount, progress bars and auto-renewal
- Vehicles with insurance, pollution (PUC), registration, road tax, service and other dates
- Reminders 30, 7 and 1 day before expiry, and on the day
- Search by title, number, notes and the text inside scanned images
- On-device OCR (Apple Vision on iPhone, Tesseract on Android) that suggests the category and number, for images and the first pages of PDFs
- No analytics, no tracking, and server connections over HTTPS only
- PDFs open inside the app
- Encrypted, password-protected backup and restore for offline mode
- Admin account, family member accounts, and per-document or per-vehicle view/edit access

## Host your own server

You need [Docker](https://docs.docker.com/get-docker/) with Compose.

```bash
git clone https://github.com/n0v1d/Personal-Document-Management.git
```

```bash
cd Personal-Document-Management/server
```

```bash
cp .env.example .env
```

Put a key in `VAULT_MASTER_KEY` in `.env` (generate one with `openssl rand -hex 32`) and keep a copy somewhere safe.
Then start it and read the one-time setup code:

```bash
docker compose up -d
```

```bash
docker compose logs vault
```

### HTTPS is required

The app only connects over HTTPS, with a certificate your phone already trusts. Self-signed certificates do not work.
The server itself speaks plain HTTP, so **do not forward port 8080 to the internet**. Pick one:

**Tailscale** (nothing opened to the internet). Install [Tailscale](https://tailscale.com/) on the server and your phones,
turn on HTTPS certificates in its admin console, then run:

```bash
tailscale serve --bg 8080
```

It prints an address like `https://machine.your-tailnet.ts.net`.

**Your own domain.** Point the domain at your server, open ports 80 and 443, set `DOMAIN` and `TRUST_PROXY=true` in
`.env`, then start with the bundled Caddy proxy:

```bash
docker compose --profile https up -d
```

Any other HTTPS reverse proxy (nginx, Traefik) works too. Set `TRUST_PROXY=true` behind it so one person's wrong
passwords do not lock others out.

In the app choose **Connect to my own server**, enter the HTTPS address (leave the port empty unless yours uses one),
then the setup code to create the admin account. Add family members under **Settings → Family members**.

### Backups

Back up both the `vault-data` volume **and** the master key. Either one alone is useless. Stop the server first so the
database is copied consistently:

```bash
docker compose stop && docker compose cp vault:/data ./backup && docker compose start
```

## Build the app

Requires Node 24+. The app uses native modules, so Expo Go is not enough.

```bash
cd app && npm install
```

iPhone (needs macOS with Xcode):

```bash
npx expo run:ios
```

Android (needs Android Studio):

```bash
npx expo run:android --variant release
```

## Who can see what

| Who | Access |
| --- | --- |
| Owner of a document or vehicle | View, edit, delete, share |
| Admin | Everything, including other people's documents |
| Member it was shared with | View, or view and edit |
| Anyone who can see a vehicle | The documents attached to that vehicle |
| Everyone else | Nothing |

## Security: what is and is not protected

**On the phone.** A random key encrypts the index and every file. That key is wrapped using your PIN and stored in the
iOS Keychain / Android Keystore. Five wrong PINs start a growing delay. The app locks as soon as you leave it. Screenshots are blocked in release builds where the OS allows it.

**On the server.** Files and document details are encrypted at rest. The server holds the key, so this is **not**
end-to-end encryption: whoever controls the server can read the documents. If the key file sits in the same volume as
the data (the default when `VAULT_MASTER_KEY` is empty), a stolen disk exposes everything.

**Limits.**

- A forgotten PIN can only be reset with the answers to the 3 security questions chosen at setup. Without both, it cannot be recovered. Answers are easier to guess than a PIN: anyone who has the unlocked phone and knows all three can reset it. Wrong answers count towards the same delay as wrong PINs.
- The wrong-PIN delay follows the phone's clock, so someone holding your unlocked phone could skip it by changing the time.
- Offline mode is not backed up automatically. Create a backup under **Settings → Backup and restore**; a forgotten backup password cannot be recovered.
- Password-protected PDFs cannot be shown or searched in the app.
- "Open or share" gives another app an unencrypted copy. The app's temporary copy is removed at the next lock or launch.
- The camera and file pickers create short-lived temporary files, which the app deletes after importing.
- Server mode needs a connection; nothing is cached for offline viewing.
- The app has not had an independent security audit.

## Development

```bash
cd server && npm test
```

```bash
cd app && npm test && npm run typecheck
```

## Third-party components

Android text reading uses [Tesseract4Android](https://github.com/adaptech-cz/Tesseract4Android) and the English and Hindi
models from [tessdata_fast](https://github.com/tesseract-ocr/tessdata_fast), both under the Apache 2.0 licence.

## Licence

MIT
