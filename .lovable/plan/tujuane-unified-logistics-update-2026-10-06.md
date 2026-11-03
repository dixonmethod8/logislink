# LogisLink unified logistics update

## Goal
Rename the product to **LogisLink** and turn the uploaded proposal into a coherent, working shipment experience. Keep the interface professional and focused rather than exposing every proposed capability at once.

## What I’ll build

### 1. Complete and stabilize the current shipment flow
- Add the missing scan screen so the app builds again.
- Connect the existing consignment label, two-party transport agreement, relay legs, handover scans, continuous timeline, and alerts bell to the shipment workspace.
- Keep one LogisLink tracking code across all transporters and transport legs.

### 2. Make route selection and pricing useful
- Repair pickup and destination suggestions and show clear errors when the maps service is unavailable.
- Add **Use my current location** with phone/browser permission, reverse address lookup, and location accuracy feedback.
- Replace the basic estimate with the detailed distance, weight, vehicle, urgency, long-distance, platform-fee, and transporter-payout breakdown already prepared.

### 3. Apply the proposal’s unified journey
- Expand shipment requests to distinguish domestic, regional road, sea, air, and obtaining-goods journeys.
- Collect the extra shipment facts needed by those journeys without pretending external authority approvals are live.
- Add a shipment workspace summary showing the next action and separate states for transport, documents, payment, and delivery.
- Add practical requirement guidance for supported cargo and visibly route controlled or uncertain cargo to review.

### 4. Documents, bills, and accountability
- Add a shipment-specific document checklist for booking records, ownership/invoice evidence, vehicle and driver evidence, permits, customs/release records, and delivery evidence.
- Clearly label uploaded/reviewed evidence versus official approvals.
- Present payment estimates, issued/confirmed payments, payee, and status separately from transport progress.
- Preserve the current private-file and role protections; external government and carrier connections remain labelled as pending partnership access.

### 5. Access, wording, and branding
- Rename all user-facing LogisLink branding, alerts, labels, contracts, SMS text, and page metadata to **LogisLink**.
- Add a working forgot-password request and password-update screen.
- Add English/Kiswahili wording for the key customer journey where practical in the current web app.
- Keep the existing restrained Tanzanian professional visual direction.

## Technical details
- Continue using one protected shipment record with transport legs, scans, tracking events, contracts, payments, and notifications.
- Add only the minimum database fields/tables needed for journey type, workflow states, requirements, documents, and external references, with row-level access rules and tests for critical permissions.
- Government verification, customs submission, transactional email, and live SMS remain adapter-ready but will not be represented as active until access agreements, a verified sender domain, and provider credentials exist.
- Update every content page’s title and social metadata for LogisLink, then verify sign-in, password reset, route picking, request creation, tracking, scanning, signing, payments display, and mobile/desktop layouts.
