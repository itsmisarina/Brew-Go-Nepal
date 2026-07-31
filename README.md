# BrewGo Nepal — Cash on Delivery Funnel

## Stack and order flow

This is a **Next.js 15 + TypeScript + Tailwind CSS** application. The customer selects quantity on the landing page, is sent to `/checkout`, and submits their delivery details to the server-only `POST /api/order` route. That route validates the order, creates an Order ID, appends it to Google Sheets, then sends the business and customer emails. The thank-you page is shown only after all three actions succeed.

No Google or SMTP credential is ever sent to the browser.

## Local setup

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env.local`.
3. Fill every Google Sheets and SMTP value listed below.
4. Start the app with `npm run dev`.
5. Open `http://localhost:3000`, submit a test order, and confirm the row plus both emails arrive.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Public deployed site URL |
| `BRAND_NAME` | Brand shown in emails (defaults to BrewGo Nepal) |
| `BUSINESS_EMAIL` | Inbox which receives new orders |
| `EMAIL_FROM` | Verified sender, e.g. `BrewGo Nepal <orders@yourdomain.com>` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | SMTP credentials; use a Gmail App Password if using Gmail |
| `GOOGLE_SHEET_ID` | The ID between `/d/` and `/edit` in the Google Sheet URL |
| `GOOGLE_SHEET_TAB_NAME` | Tab name; use `Sheet1` for your existing sheet |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | Service account email from Google Cloud |
| `GOOGLE_PRIVATE_KEY` | Service account private key; keep quoted if it contains `\\n` |
| `FRONTEND_URL` | Exact site origin, such as `https://your-domain.vercel.app` |

`EMAIL_SERVICE_API_KEY` is kept in `.env.example` for a future Resend/Brevo/SendGrid adapter but is not used by the included SMTP implementation.

## Google Sheets setup

1. Create or open your spreadsheet and use the `Sheet1` tab.
2. Add this exact header row in row 1:

   `Order ID | Date & Time | Customer Name | Phone Number | Email Address | Exact Location | Product Name | Quantity | Price Per Piece | Total Price | Payment Method | Order Status | Notes`

3. Select the header row and choose **Data → Create a filter**.
4. Select the cells in the **Order Status** column, choose **Data → Data validation → Dropdown**, and add: `New Order`, `Order Confirmed`, `Order Ongoing`, `Delivered`, and `Cancelled`.
5. In Google Cloud, enable the **Google Sheets API**, create a service account, create a JSON key, and copy its `client_email` and `private_key` into `.env.local`.
6. Share the spreadsheet with the service account email as **Editor**.
7. Copy the spreadsheet ID from its URL into `GOOGLE_SHEET_ID`.

## Gmail / SMTP setup

For Gmail, enable 2-Step Verification and create a Google **App Password**. Use `smtp.gmail.com`, port `587`, your Gmail address for `SMTP_USER`, and the generated 16-character app password for `SMTP_PASS`. The `EMAIL_FROM` address should be an address SMTP is permitted to send from.

## Test the order submission

Submit a real test with an inbox you can access. A successful request means:

1. A new row appears in Google Sheets.
2. `BUSINESS_EMAIL` receives a styled new-order notification.
3. The customer email receives a styled order-received message.
4. The browser reaches `/thank-you` with the Order ID and summary.

If any required service is not configured or fails, the API returns an error and the checkout remains open. The server logs the underlying error for diagnosis.

## Deploy to Vercel

1. Push this project to a Git repository and import it into Vercel.
2. Add every value from `.env.example` under **Project Settings → Environment Variables**.
3. Set both `NEXT_PUBLIC_SITE_URL` and `FRONTEND_URL` to the final HTTPS Vercel domain (without a trailing slash).
4. Deploy, then place a full live test order.

For production, use a verified custom-domain sender or a transactional provider's SMTP service for best deliverability.
