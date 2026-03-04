# Sprint v2.4: Customer App v2 Foundation

Status: Implemented (Core)

## Delivered
- Customer account data model foundation (`CustomerAccount`, `CustomerOtpCode`).
- OTP API flow:
  - `POST /customer-account/request-otp`
  - `POST /customer-account/verify-otp`
- Customer dashboard API:
  - `GET /customer-account/dashboard`
  - includes multi-vehicle view, spend summary, reminders, packages, timeline.
- Customer v2 web test page for OTP + dashboard fetch.

## Notes
- OTP is dev-mode (`123456`) for local testing.
- Replace with real OTP provider adapter before production.
