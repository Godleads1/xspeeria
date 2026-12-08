# ADR-117 — Xspeeria as the App of a Licensed Dealer Bank

| Attribute | Value |
|---|---|
| **Status** | **ACCEPTED (direction)** — 2026-12-08. Terms **not settled**: they depend on the lawyer and the partner bank. No code changes until they are. |
| **Decision ID** | DEC-130 |
| **Authority** | Owner, 2026-12-08: "Run Xspeeria as the app for a licensed dealer bank: customers deal with the bank, and Xspeeria is paid as its technology provider, not as a broker. This changes how fees and rates work is the plan." |
| **Trigger** | CBN circular TED/FEM/FPC/PUB/001/006 (2 Dec 2026), § 6: "Brokerage, aggregation and intermediation within the NFEM are prohibited. Customers shall transact directly with licensed Authorised Dealers." § 2: a payment service licence is not authorisation to deal in FX; non-bank dealers need ₦10–20 billion share capital. CBN TED/FEM/FPC/PUB/001/007 (remittance aggregators and sub-agents) does not permit FX dealing or brokerage either. |
| **Changes (once terms are set)** | The trade model (users match and pay each other through escrow), ADR-021 (1% fee per side charged by Xspeeria), ADR-098 (fee shown before taking), how rates are set, the partner-bank integration (escrow and payouts), KYC (BVN for Nigerian residents), limits, and reporting. |

## Decision

Xspeeria becomes the technology and app of a **CBN-licensed Authorised Dealer bank**. Customers
**deal with the bank**; the bank is the authorised dealer on every FX transaction. Xspeeria is paid
by the bank as its technology provider, **not** as a broker, and does not earn from the price of
the currency.

**Business model (owner, 2026-12-08: "We intend sell the infrastuture to banks"):** Xspeeria
sells its platform to banks. Each bank runs its FX service on it, for its own customers.
Xspeeria is a technology vendor, not a party to any trade. This answers term 3 in principle (the
banks pay Xspeeria) and points term 4 towards the bank's customers under the bank's brand.

### What selling to banks adds (to settle; nothing built yet)

- **One bank or many on one platform:** a separate deployment per bank, or one shared platform
  that keeps every bank's customers, money records and staff strictly apart (multi-tenancy).
  The code has no tenant concept today.
- **Where it runs:** hosted by Xspeeria (in Nigeria, DEC-096) or installed in the bank's own
  environment. Banks often require their own hosting, or must approve the vendor's.
- **Brand:** each bank's name, logo and colours in the app (white label), or co-branded with
  Xspeeria.
- **The bank's systems:** connections to its core banking, its KYC and BVN checks, its limits, and
  its CBN reporting (FX Blotter/FIFX, TRMS). These become integration points per bank.
- **Vendor checks banks will make:** CBN rules for banks' outsourcing and third-party risk,
  security certifications the bank asks for (for example ISO 27001 or a SOC 2 report),
  penetration tests, data protection (NDPA), service levels, and a way out for the bank
  (data export, escrow of source code).
- **Pricing:** licence or subscription per bank, per-transaction fee, or setup fee plus a
  monthly fee.

## What stays

The app, identity checks, escrow-style safety (money moves only through the bank), the security
and audit controls, the staff console, and the corridors as product scope.

## What must be settled before any change (owner, lawyer, bank)

1. **Who is on the other side of each trade?** The bank on both legs (it buys from one customer and
   sells to the other), or the bank quoting one price to everyone, with no matching between people?
2. **Who sets the rate?** The bank's quotes only, or customers propose and the bank accepts within
   its limits? The official-rate ceiling (ADR-020, DEC-026) still applies.
3. **How Xspeeria is paid:** per-trade technology fee from the bank, a share of the bank's
   revenue, or a fixed licence fee. What the customer sees and pays is the bank's price and fee.
4. **Whose customers and whose brand:** the bank's customers in a co-branded or white-label app?
   Does the bank's KYC replace or reuse Xspeeria's (Didit)?
5. **BVN, limits and reporting:** BVN identification for residents, the bank's per-person limits
   (e.g. USD 100,000 per resident per quarter for Category 2), real-time FX Blotter/FIFX and TRMS
   reporting, designated settlement accounts. Which parts the app does and which the bank does.
6. **Outside Nigeria:** which licensed partner handles the UK, US and Canada legs, and under which
   rules there.
7. **Timing:** non-bank approvals lapse on 28 February 2027 (circular 006 § 7). Launch with real
   money waits for the lawyer's written confirmation of this model.

## Until then

- No real-money launch in Nigeria.
- The test server (fake data, ADR-113) and design work continue.
- No change to fee, rate or trade code: the current model stays as built until the terms above are
  decided, so the change is made once, from settled requirements.

## Evidence

The two circulars (owner-supplied PDFs, 8 Dec 2026), reported publicly by Nairametrics, BrandSpur,
Legit.ng and AllAfrica on 3–4 Dec 2026.
