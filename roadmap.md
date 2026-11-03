# Tujuane roadmap

- [x] Apply supplied fleet/shipment UI direction, references, repeat bookings, record downloads and local route-cost simulations
- [x] Add tracking-aware customer AI shipment issue recommendations (English/Kiswahili)
- [x] Add Account password change with reauthentication and validation
- [x] Verify customer AI guidance, references, PDF record download, repeat form, password rejection and desktop/phone layout; 8 focused tests passed
- [ ] Add accountable shipment document review, correction reasons and downloadable review outcomes; verify with a signed-in account
- [ ] Complete live-map and transporter-account checks (blocked: localhost not authorized by Maps; no transporter session selected)
- [ ] Verify successful password update with a disposable email/password account (blocked: no disposable confirmed test account)
- [ ] Authorized carrier, government, insurance, device tracking and live settlement integrations (blocked: approved partners and credentials)
- [ ] Remaining advanced document features not implemented in this pass: delegated professionals, malware/OCR pipeline, controlled returns/refunds, intermodal capacity reservations and accounting reconciliation

- [x] Alerts: in-app notifications on quote accepted, payment confirmed, pickup, in transit, delivered
- [x] Alert delivery: SMS queue + dispatcher endpoint (needs SMS provider credentials)
- [x] Distance + weight pricing engine (rate card per vehicle class, long-haul taper, urgency, waiting time)
- [x] Notifications page + bell in app shell
- [x] Transport agreement with e-signature by customer and transporter
- [x] Show price breakdown in shipment request
- [x] Multi-transporter relay: legs, handover with master tracking code + barcode/QR scan, unified normalized timeline
- [x] Current-location pickup, place suggestions and road routing
- [x] Password recovery and password update screen
- [x] Unified shipment requirements, private evidence uploads and bill centre
- [ ] Email alerts (blocked: needs a verified sender domain)
- [ ] SMS sending live (blocked: needs SMS provider credentials)
- [x] Simulation mode: mobile-money PIN approval, simulated SMS log, simulated LATRA/TRA/NIDA format checks (clearly labelled)
- [x] Downloads: signed agreement, tracking label, receipts, shipment & verification documents
- [x] Data retention: old alerts and abandoned payments auto-removed
