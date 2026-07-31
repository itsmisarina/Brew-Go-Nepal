import { google } from "googleapis";
import nodemailer from "nodemailer";
import { z } from "zod";

export const orderSchema = z.object({ name: z.string().trim().min(2, "Please enter your full name."), phone: z.string().trim().min(7, "Please enter a valid phone number.").max(20), email: z.string().trim().email("Please enter a valid email address."), location: z.string().trim().min(5, "Please share your exact location."), productName: z.string().min(1), quantity: z.coerce.number().int().min(1).max(20), pricePerPiece: z.coerce.number().positive(), totalPrice: z.coerce.number().positive() });
export type OrderInput = z.infer<typeof orderSchema>;
export type StoredOrder = OrderInput & { orderId: string; dateTime: string; paymentMethod: "Cash On Delivery"; orderStatus: "New Order"; notes: string };

const sheetHeaders = ["Order ID", "Date & Time", "Customer Name", "Phone Number", "Email Address", "Exact Location", "Product Name", "Quantity", "Price Per Piece", "Total Price", "Payment Method", "Order Status", "Notes"];

async function prepareOrderSheet(sheets: ReturnType<typeof google.sheets>, spreadsheetId: string, tabName: string) {
  const spreadsheet = await sheets.spreadsheets.get({ spreadsheetId, fields: "sheets.properties" });
  const sheet = spreadsheet.data.sheets?.find((item) => item.properties?.title === tabName);
  const sheetId = sheet?.properties?.sheetId;
  if (sheetId === undefined || sheetId === null) throw new Error(`The spreadsheet tab \"${tabName}\" was not found.`);

  const firstRow = await sheets.spreadsheets.values.get({ spreadsheetId, range: `${tabName}!A1:M1` });
  if (!firstRow.data.values?.[0]?.some(Boolean)) await sheets.spreadsheets.values.update({ spreadsheetId, range: `${tabName}!A1:M1`, valueInputOption: "RAW", requestBody: { values: [sheetHeaders] } });

  await sheets.spreadsheets.batchUpdate({ spreadsheetId, requestBody: { requests: [
    { updateSheetProperties: { properties: { sheetId, gridProperties: { frozenRowCount: 1 } }, fields: "gridProperties.frozenRowCount" } },
    { repeatCell: { range: { sheetId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: 13 }, cell: { userEnteredFormat: { backgroundColor: { red: 0.435, green: 0.306, blue: 0.216 }, textFormat: { foregroundColor: { red: 1, green: 1, blue: 1 }, bold: true }, horizontalAlignment: "CENTER", verticalAlignment: "MIDDLE", wrapStrategy: "WRAP" } }, fields: "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment,wrapStrategy)" } },
    { updateDimensionProperties: { range: { sheetId, dimension: "ROWS", startIndex: 0, endIndex: 1 }, properties: { pixelSize: 42 }, fields: "pixelSize" } },
    { updateDimensionProperties: { range: { sheetId, dimension: "COLUMNS", startIndex: 0, endIndex: 13 }, properties: { pixelSize: 145 }, fields: "pixelSize" } },
    { setBasicFilter: { filter: { range: { sheetId, startRowIndex: 0, startColumnIndex: 0, endColumnIndex: 13 } } } },
    { setDataValidation: { range: { sheetId, startRowIndex: 1, startColumnIndex: 11, endColumnIndex: 12, endRowIndex: 1000 }, rule: { condition: { type: "ONE_OF_LIST", values: ["New Order", "Order Confirmed", "Order Ongoing", "Delivered", "Cancelled"].map((value) => ({ userEnteredValue: value })) }, showCustomUi: true, strict: true } } }
  ] } });
}

export async function saveToSheet(order: StoredOrder) {
  const required = ["GOOGLE_SHEET_ID", "GOOGLE_SERVICE_ACCOUNT_EMAIL", "GOOGLE_PRIVATE_KEY"].filter((key) => !process.env[key]);
  if (required.length) throw new Error(`Spreadsheet is not configured. Missing: ${required.join(", ")}`);
  const auth = new google.auth.JWT({ email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL, key: process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n"), scopes: ["https://www.googleapis.com/auth/spreadsheets"] });
  const sheets = google.sheets({ version: "v4", auth });
  const spreadsheetId = process.env.GOOGLE_SHEET_ID;
  if (!spreadsheetId) throw new Error("Spreadsheet is not configured.");
  const tabName = process.env.GOOGLE_SHEET_TAB_NAME || "Sheet1";
  await prepareOrderSheet(sheets, spreadsheetId, tabName);
  await sheets.spreadsheets.values.append({ spreadsheetId, range: `${tabName}!A:M`, valueInputOption: "USER_ENTERED", requestBody: { values: [[order.orderId, order.dateTime, order.name, order.phone, order.email, order.location, order.productName, order.quantity, order.pricePerPiece, order.totalPrice, order.paymentMethod, order.orderStatus, order.notes]] } });
}

const money = (amount: number) => `रु ${new Intl.NumberFormat("en-IN").format(amount)}`;
const escapeHtml = (value: string | number) => String(value).replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[character]!));
function emailShell(title: string, body: string) { const brand = escapeHtml(process.env.BRAND_NAME || "BrewGo Nepal"); return `<!doctype html><html><body style="margin:0;background:#f8f5f2;font-family:Arial,sans-serif;color:#2e2e2e"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td style="padding:28px 14px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;margin:auto;background:#fff;border-radius:18px;overflow:hidden"><tr><td style="background:#6F4E37;padding:28px 32px;color:#fff"><div style="font-family:Georgia,serif;font-size:25px;font-weight:bold">${brand}</div><div style="margin-top:5px;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#e8c768">Portable espresso, anywhere</div></td></tr><tr><td style="padding:32px"><h1 style="font-family:Georgia,serif;margin:0 0 16px;font-size:27px;color:#2e2e2e">${title}</h1>${body}</td></tr><tr><td style="padding:20px 32px;background:#f8f5f2;color:#705f57;font-size:12px">© ${new Date().getFullYear()} ${brand} · Need help? Reply to this email.</td></tr></table></td></tr></table></body></html>`; }
function row(label: string, value: string | number) { return `<tr><td style="padding:10px 0;color:#76665f;font-size:13px">${label}</td><td style="padding:10px 0;text-align:right;font-weight:bold;font-size:14px">${escapeHtml(value)}</td></tr>`; }
export async function sendEmails(order: StoredOrder) {
  const required = ["BUSINESS_EMAIL", "EMAIL_FROM", "SMTP_HOST", "SMTP_USER", "SMTP_PASS"].filter((key) => !process.env[key]);
  if (required.length) throw new Error(`Email is not configured. Missing: ${required.join(", ")}`);
  const transporter = nodemailer.createTransport({ host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587), secure: Number(process.env.SMTP_PORT) === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS?.replace(/\s/g, "") } });
  const details = `<table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;border-top:1px solid #eadfd8">${row("Order ID", order.orderId)}${row("Date & time", order.dateTime)}${row("Customer", order.name)}${row("Phone", order.phone)}${row("Email", order.email)}${row("Location", order.location)}${row("Product", order.productName)}${row("Quantity", order.quantity)}${row("Price per piece", money(order.pricePerPiece))}${row("Total", money(order.totalPrice))}${row("Payment", order.paymentMethod)}${row("Status", order.orderStatus)}</table>`;
  const businessHtml = emailShell("New order received", `<p style="line-height:1.6">A new Cash on Delivery order is ready for follow-up.</p>${details}<div style="margin-top:22px;padding:15px 16px;background:#fff5dc;border-radius:10px;color:#6F4E37;font-weight:bold">Please call the customer soon to confirm this order.</div>`);
  const customerHtml = emailShell(`Thank you, ${escapeHtml(order.name)}!`, `<p style="line-height:1.6">We have received your order successfully. Here are the details:</p>${details}<div style="margin-top:22px;padding:15px 16px;background:#f8f5f2;border-radius:10px;line-height:1.6">Our sales representative will call you soon to confirm your order.</div><p style="line-height:1.6">Thank you,<br><b>${escapeHtml(process.env.BRAND_NAME || "BrewGo Nepal")}</b></p>`);
  await transporter.sendMail({ from: process.env.EMAIL_FROM, to: process.env.BUSINESS_EMAIL, replyTo: process.env.EMAIL_FROM, subject: `New Product Order Received - ${order.orderId}`, html: businessHtml });
  await transporter.sendMail({ from: process.env.EMAIL_FROM, to: order.email, replyTo: process.env.EMAIL_FROM, subject: `Your Order Has Been Received - ${process.env.BRAND_NAME || "BrewGo Nepal"}`, html: customerHtml });
}
